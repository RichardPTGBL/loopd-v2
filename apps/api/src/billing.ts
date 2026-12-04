import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  addAgencyAnnualPeriodEnd,
  agencyBundleDowngradeRefundPenceInclusive,
  agencyBundles,
  agencyBundleUnitAmountPenceInclusive,
  agencyBundleUpgradeAmountPenceInclusive,
  isAgencyBillingInterval,
  isAgencyBundleSize,
  eventActiveDays,
  isLaterUtcDate,
  isPaidPlan,
  planPrices,
  planRank,
  planUpgradeAmountPenceInclusive,
  storageAddon,
  storageAddonUnitAmountPenceInclusive,
  timeAddonFor,
  timeAddonUnitAmountPenceInclusive,
  utcMidnight,
  type AgencyBillingInterval,
  type AgencyBundle,
  type AgencyBundleSize,
  type PaidPlanName,
} from "@loopd/domain";
import { z } from "zod";
import { clearAgencyBillingDelinquency } from "./agency-billing-lifecycle";
import type { LoopdAuth } from "./auth/create-auth";
import type { Pool } from "./db";
import { hasSessionCookie, resolveAccountId } from "./session";
import type { AgencyBundleMap } from "./storage-limits";

export type CheckoutSessionResult = {
  id: string;
  url: string | null;
  customerId?: string | null;
  subscriptionId?: string | null;
};

export type StripeBilling = {
  ensureCustomer(input: {
    accountId: string;
    email?: string | null;
    name?: string | null;
    existingCustomerId?: string | null;
  }): Promise<{ id: string }>;
  createCheckoutSession(input: {
    amountPence: number;
    productLabel: string;
    productDescription?: string;
    successUrl: string;
    cancelUrl: string;
    idempotencyKey: string;
    metadata: Record<string, string>;
    clientReferenceId?: string;
    mode?: "payment" | "subscription";
    recurringInterval?: "month" | "year";
    customerId?: string;
    customerEmail?: string;
  }): Promise<CheckoutSessionResult>;
  createBillingPortalSession(input: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }>;
  updateSubscriptionPrice(input: {
    subscriptionId: string;
    amountPence: number;
    recurringInterval: "month" | "year";
    productLabel: string;
    metadata?: Record<string, string>;
  }): Promise<{ subscriptionId: string; priceId: string }>;
  refundSubscriptionCredit(input: {
    subscriptionId: string;
    amountPence: number;
    idempotencyKey: string;
  }): Promise<{ refundId: string }>;
  cancelSubscription(subscriptionId: string): Promise<void>;
  cancelSubscriptionAtPeriodEnd(subscriptionId: string): Promise<void>;
  constructWebhookEvent(rawBody: Buffer | string, signature: string): {
    id: string;
    type: string;
    data: { object: Record<string, unknown> };
  };
};

type BillingOptions = {
  pool: Pool;
  sessionSecret: string;
  auth?: LoopdAuth;
  webUrl: string;
  stripe?: StripeBilling | null;
  agencyBundles?: AgencyBundleMap;
};

const checkoutBody = z.object({
  plan: z.enum(["plus", "pro"]),
  start: z.union([z.literal("now"), z.iso.date()]).default("now"),
});

const agencyCheckoutBody = z.object({
  bundle_size: z.union([z.literal(5), z.literal(10), z.literal(20)]),
  billing_interval: z.enum(["monthly", "annual"]).default("monthly"),
});

type Member = { id: string; suspended: boolean; kind: string; parent_account_id: string | null };

export function registerBilling(app: FastifyInstance, options: BillingOptions) {
  app.post("/events/:event_id/checkout", async (request, reply) => {
    const stripe = options.stripe;
    if (!stripe) {
      return reply.code(503).send({ error: "billing_unavailable" });
    }
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const eventId = z.string().length(8).safeParse((request.params as { event_id?: string }).event_id);
    if (!eventId.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const body = checkoutBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const event = await options.pool.query<{
      event_uuid: string;
      event_id: string;
      event_level: string;
      owner_uuid: string;
      event_status: string;
      event_closed_at: Date | null;
    }>(
      `select event_uuid, event_id, event_level, owner_uuid, event_status, event_closed_at
       from event where event_id = $1`,
      [eventId.data],
    );
    const row = event.rows[0];
    if (!row) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (row.owner_uuid !== member.id) {
      return reply.code(403).send({ error: "forbidden" });
    }
    if (row.event_status === "cancelled" || row.event_closed_at) {
      return reply.code(409).send({ error: "event_cancelled" });
    }
    const target = body.data.plan;
    if (planRank(target) <= planRank(row.event_level)) {
      return reply.code(400).send({ error: "plan_not_upgrade", current: row.event_level });
    }

    const amountPence = planUpgradeAmountPenceInclusive(row.event_level, target);
    if (amountPence === null || amountPence <= 0) {
      return reply.code(400).send({ error: "plan_not_upgrade", current: row.event_level });
    }
    const startAt = checkoutStartAt(body.data.start);
    if (startAt === "invalid") {
      return reply.code(400).send({ error: "start_not_later" });
    }
    const checkoutId = crypto.randomUUID();
    const successUrl = `${options.webUrl}/events/${row.event_id}/upgrade?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${options.webUrl}/events/${row.event_id}/upgrade?checkout=cancel`;
    const isDeltaUpgrade = isPaidPlan(row.event_level);

    const session = await stripe.createCheckoutSession({
      amountPence,
      productLabel: isDeltaUpgrade
        ? `${planPrices[target].label} upgrade`
        : planPrices[target].label,
      productDescription: isDeltaUpgrade
        ? `Upgrade from ${row.event_level} to ${target} (difference only, includes 20% VAT)`
        : "Event plan upgrade (includes 20% VAT)",
      successUrl,
      cancelUrl,
      idempotencyKey: `event-plan/${row.event_uuid}/${target}/${checkoutId}`,
      clientReferenceId: row.event_uuid,
      metadata: {
        product_kind: "event_plan",
        event_uuid: row.event_uuid,
        event_id: row.event_id,
        account_id: member.id,
        target_level: target,
        from_level: row.event_level,
      },
    });
    if (!session.url) {
      return reply.code(502).send({ error: "checkout_url_missing" });
    }

    await options.pool.query(
      `insert into event_plan_checkout (
         id, event_uuid, account_id, target_level, stripe_session_id, amount_pence, currency, status,
         event_start_at
       ) values ($1, $2, $3, $4, $5, $6, 'gbp', 'open', $7)`,
      [
        checkoutId,
        row.event_uuid,
        member.id,
        target,
        session.id,
        amountPence,
        startAt === "now" ? null : startAt.toISOString(),
      ],
    );

    return { checkout_url: session.url, session_id: session.id, plan: target, amount_pence: amountPence };
  });

  app.post("/events/:event_id/addon/checkout", async (request, reply) => {
    const stripe = options.stripe;
    if (!stripe) {
      return reply.code(503).send({ error: "billing_unavailable" });
    }
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const eventId = z.string().length(8).safeParse((request.params as { event_id?: string }).event_id);
    if (!eventId.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const event = await options.pool.query<{
      event_uuid: string;
      event_id: string;
      event_level: string;
      owner_uuid: string;
    }>(
      `select event_uuid, event_id, event_level, owner_uuid
       from event where event_id = $1`,
      [eventId.data],
    );
    const row = event.rows[0];
    if (!row) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (row.owner_uuid !== member.id) {
      return reply.code(403).send({ error: "forbidden" });
    }
    if (row.event_level !== "free" && row.event_level !== "plus") {
      return reply.code(400).send({ error: "addon_not_available", current: row.event_level });
    }

    const amountPence = storageAddonUnitAmountPenceInclusive();
    const checkoutId = crypto.randomUUID();
    const successUrl = `${options.webUrl}/events/${row.event_id}/upgrade?checkout=success&addon=1&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${options.webUrl}/events/${row.event_id}/upgrade?checkout=cancel`;

    const session = await stripe.createCheckoutSession({
      amountPence,
      productLabel: storageAddon.label,
      productDescription: "10 GB storage for 3 months (includes 20% VAT)",
      successUrl,
      cancelUrl,
      idempotencyKey: `event-addon/${row.event_uuid}/${checkoutId}`,
      clientReferenceId: row.event_uuid,
      metadata: {
        product_kind: "storage_addon",
        event_uuid: row.event_uuid,
        event_id: row.event_id,
        account_id: member.id,
        bytes: String(storageAddon.bytes),
      },
    });
    if (!session.url) {
      return reply.code(502).send({ error: "checkout_url_missing" });
    }

    await options.pool.query(
      `insert into event_addon_checkout (
         id, event_uuid, account_id, stripe_session_id, amount_pence, status, bytes
       ) values ($1, $2, $3, $4, $5, 'open', $6)`,
      [checkoutId, row.event_uuid, member.id, session.id, amountPence, storageAddon.bytes],
    );

    return {
      checkout_url: session.url,
      session_id: session.id,
      amount_pence: amountPence,
      bytes: storageAddon.bytes,
    };
  });

  app.post("/events/:event_id/time-addon/checkout", async (request, reply) => {
    const stripe = options.stripe;
    if (!stripe) {
      return reply.code(503).send({ error: "billing_unavailable" });
    }
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const eventId = z.string().length(8).safeParse((request.params as { event_id?: string }).event_id);
    if (!eventId.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const event = await options.pool.query<{
      event_uuid: string;
      event_id: string;
      event_level: string;
      owner_uuid: string;
      event_status: string;
      event_closed_at: Date | null;
    }>(
      `select event_uuid, event_id, event_level, owner_uuid, event_status, event_closed_at
       from event where event_id = $1`,
      [eventId.data],
    );
    const row = event.rows[0];
    if (!row) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (row.owner_uuid !== member.id) {
      return reply.code(403).send({ error: "forbidden" });
    }
    if (row.event_status === "cancelled" || row.event_closed_at) {
      return reply.code(409).send({ error: "event_cancelled" });
    }
    const addon = timeAddonFor(row.event_level);
    const amountPence = timeAddonUnitAmountPenceInclusive(row.event_level);
    if (!addon || amountPence === null) {
      return reply.code(400).send({ error: "addon_not_available", current: row.event_level });
    }

    const checkoutId = crypto.randomUUID();
    const successUrl = `${options.webUrl}/events/${row.event_id}/upgrade?checkout=success&time=1&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${options.webUrl}/events/${row.event_id}/upgrade?checkout=cancel`;
    const session = await stripe.createCheckoutSession({
      amountPence,
      productLabel: addon.label,
      productDescription: `${addon.days} extra days (includes 20% VAT)`,
      successUrl,
      cancelUrl,
      idempotencyKey: `event-time/${row.event_uuid}/${checkoutId}`,
      clientReferenceId: row.event_uuid,
      metadata: {
        product_kind: "time_addon",
        event_uuid: row.event_uuid,
        event_id: row.event_id,
        account_id: member.id,
        days: String(addon.days),
      },
    });
    if (!session.url) {
      return reply.code(502).send({ error: "checkout_url_missing" });
    }

    await options.pool.query(
      `insert into event_time_addon_checkout (
         id, event_uuid, account_id, stripe_session_id, amount_pence, days, status
       ) values ($1, $2, $3, $4, $5, $6, 'open')`,
      [checkoutId, row.event_uuid, member.id, session.id, amountPence, addon.days],
    );

    return {
      checkout_url: session.url,
      session_id: session.id,
      amount_pence: amountPence,
      days: addon.days,
    };
  });

  app.post("/agency/checkout", async (request, reply) => {
    const stripe = options.stripe;
    if (!stripe) {
      return reply.code(503).send({ error: "billing_unavailable" });
    }
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    if (member.parent_account_id) {
      return reply.code(403).send({ error: "forbidden" });
    }
    const body = agencyCheckoutBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const bundleSize = body.data.bundle_size;
    const billingInterval = body.data.billing_interval;

    const account = await options.pool.query<{
      bundle_size: number | null;
      bundle_interval: string | null;
      bundle_period_start: Date | null;
      bundle_period_end: Date | null;
      stripe_subscription_id: string | null;
      stripe_customer_id: string | null;
      email: string | null;
      account_name: string;
    }>(
      `select bundle_size, bundle_interval, bundle_period_start, bundle_period_end,
              stripe_subscription_id, stripe_customer_id, email, account_name
       from account where id = $1`,
      [member.id],
    );
    const current = account.rows[0];
    if (!current) {
      return reply.code(403).send({ error: "forbidden" });
    }

    const rawBundleSize = current.bundle_size;
    const currentSize: AgencyBundleSize | null =
      rawBundleSize !== null && isAgencyBundleSize(rawBundleSize) ? rawBundleSize : null;
    let checkoutKind: "purchase" | "upgrade" | "downgrade" = "purchase";
    let amountPence = agencyBundleUnitAmountPenceInclusive(bundleSize, billingInterval);
    let previousBundleSize: AgencyBundleSize | null = null;

    if (currentSize !== null) {
      if (bundleSize < currentSize) {
        if (current.bundle_interval !== billingInterval) {
          return reply.code(400).send({ error: "interval_change_not_supported" });
        }
        return applyAgencyDowngrade(options, reply, {
          stripe,
          accountId: member.id,
          fromSize: currentSize,
          toSize: bundleSize,
          billingInterval,
          periodStart: current.bundle_period_start,
          periodEnd: current.bundle_period_end,
          subscriptionId: current.stripe_subscription_id,
        });
      }
      if (bundleSize === currentSize && current.bundle_interval === billingInterval) {
        return reply.code(400).send({ error: "plan_unchanged" });
      }
      if (bundleSize > currentSize) {
        checkoutKind = "upgrade";
        previousBundleSize = currentSize;
        if (
          billingInterval === "annual" &&
          current.bundle_interval === "annual" &&
          current.bundle_period_start &&
          current.bundle_period_end
        ) {
          const upgradeAmount = agencyBundleUpgradeAmountPenceInclusive({
            fromSize: currentSize,
            toSize: bundleSize,
            periodStart: current.bundle_period_start,
            periodEnd: current.bundle_period_end,
          });
          if (upgradeAmount === null) {
            return reply.code(400).send({ error: "invalid_request" });
          }
          amountPence = upgradeAmount;
        } else if (billingInterval === "monthly" && current.bundle_interval === "monthly") {
          // Monthly upgrade: charge the inclusive delta for one month (partial month = full).
          amountPence =
            agencyBundleUnitAmountPenceInclusive(bundleSize, "monthly") -
            agencyBundleUnitAmountPenceInclusive(currentSize, "monthly");
        } else if (billingInterval === "annual" && current.bundle_interval === "monthly") {
          // Switch monthly → annual: full annual purchase (new term).
          checkoutKind = "purchase";
          previousBundleSize = currentSize;
          amountPence = agencyBundleUnitAmountPenceInclusive(bundleSize, "annual");
        } else {
          return reply.code(400).send({ error: "interval_change_not_supported" });
        }
      } else if (billingInterval === "annual" && current.bundle_interval === "monthly") {
        checkoutKind = "purchase";
        previousBundleSize = currentSize;
        amountPence = agencyBundleUnitAmountPenceInclusive(bundleSize, "annual");
      } else {
        return reply.code(400).send({ error: "interval_change_not_supported" });
      }
    }

    if (amountPence < 0) {
      return reply.code(400).send({ error: "invalid_amount" });
    }
    if (amountPence === 0) {
      return reply.code(400).send({ error: "period_ended" });
    }

    const customer = await stripe.ensureCustomer({
      accountId: member.id,
      email: current.email,
      name: current.account_name,
      existingCustomerId: current.stripe_customer_id,
    });
    if (!current.stripe_customer_id) {
      await options.pool.query(`update account set stripe_customer_id = $2 where id = $1`, [
        member.id,
        customer.id,
      ]);
    }

    const checkoutId = crypto.randomUUID();
    const successUrl = `${options.webUrl}/agency?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${options.webUrl}/agency?checkout=cancel`;
    const label =
      checkoutKind === "upgrade"
        ? `Loopd Agency upgrade (${previousBundleSize} → ${bundleSize}, ${billingInterval})`
        : `Loopd Agency Bundle (${bundleSize}, ${billingInterval})`;
    const description =
      billingInterval === "annual"
        ? checkoutKind === "upgrade"
          ? "Pro-rata annual upgrade (current partial month counts as full; includes 20% VAT)"
          : "Annual agency bundle: 12 months for the price of 10 (includes 20% VAT)"
        : checkoutKind === "upgrade"
          ? "Monthly agency upgrade delta (includes 20% VAT)"
          : "Agency bundle subscription (includes 20% VAT)";

    const hasSubscription = Boolean(current.stripe_subscription_id);
    const useSubscriptionCheckout = checkoutKind === "purchase" || !hasSubscription;
    const recurringInterval = billingInterval === "annual" ? "year" : "month";

    if (checkoutKind === "upgrade" && hasSubscription && current.stripe_subscription_id) {
      // Charge upgrade delta via one-time Checkout; webhook updates seats and subscription price.
      const session = await stripe.createCheckoutSession({
        mode: "payment",
        amountPence,
        productLabel: label,
        productDescription: description,
        successUrl,
        cancelUrl,
        idempotencyKey: `agency-bundle/${member.id}/${billingInterval}/${bundleSize}/${checkoutId}`,
        clientReferenceId: member.id,
        customerId: customer.id,
        metadata: {
          product_kind: "agency_bundle",
          account_id: member.id,
          bundle_size: String(bundleSize),
          billing_interval: billingInterval,
          checkout_kind: checkoutKind,
        },
      });
      if (!session.url) {
        return reply.code(502).send({ error: "checkout_url_missing" });
      }
      await options.pool.query(
        `insert into agency_bundle_checkout (
           id, account_id, bundle_size, stripe_session_id, amount_pence, status,
           billing_interval, checkout_kind, previous_bundle_size
         ) values ($1, $2, $3, $4, $5, 'open', $6, $7, $8)`,
        [
          checkoutId,
          member.id,
          bundleSize,
          session.id,
          amountPence,
          billingInterval,
          checkoutKind,
          previousBundleSize,
        ],
      );
      return {
        checkout_url: session.url,
        session_id: session.id,
        bundle_size: bundleSize,
        billing_interval: billingInterval,
        checkout_kind: checkoutKind,
        amount_pence: amountPence,
      };
    }

    const session = await stripe.createCheckoutSession({
      mode: useSubscriptionCheckout ? "subscription" : "payment",
      amountPence: useSubscriptionCheckout
        ? agencyBundleUnitAmountPenceInclusive(bundleSize, billingInterval)
        : amountPence,
      productLabel: label,
      productDescription: description,
      successUrl,
      cancelUrl,
      idempotencyKey: `agency-bundle/${member.id}/${billingInterval}/${bundleSize}/${checkoutId}`,
      clientReferenceId: member.id,
      customerId: customer.id,
      recurringInterval,
      metadata: {
        product_kind: "agency_bundle",
        account_id: member.id,
        bundle_size: String(bundleSize),
        billing_interval: billingInterval,
        checkout_kind: checkoutKind,
      },
    });
    if (!session.url) {
      return reply.code(502).send({ error: "checkout_url_missing" });
    }

    await options.pool.query(
      `insert into agency_bundle_checkout (
         id, account_id, bundle_size, stripe_session_id, amount_pence, status,
         billing_interval, checkout_kind, previous_bundle_size
       ) values ($1, $2, $3, $4, $5, 'open', $6, $7, $8)`,
      [
        checkoutId,
        member.id,
        bundleSize,
        session.id,
        useSubscriptionCheckout
          ? agencyBundleUnitAmountPenceInclusive(bundleSize, billingInterval)
          : amountPence,
        billingInterval,
        checkoutKind,
        previousBundleSize,
      ],
    );

    return {
      checkout_url: session.url,
      session_id: session.id,
      bundle_size: bundleSize,
      billing_interval: billingInterval,
      checkout_kind: checkoutKind,
      amount_pence: useSubscriptionCheckout
        ? agencyBundleUnitAmountPenceInclusive(bundleSize, billingInterval)
        : amountPence,
    };
  });

  app.post("/agency/billing/reactivate", async (request, reply) => {
    const stripe = options.stripe;
    if (!stripe) {
      return reply.code(503).send({ error: "billing_unavailable" });
    }
    const member = await requireMember(options, request, reply, { allowBillingSuspended: true });
    if (!member) {
      return;
    }
    if (member.parent_account_id) {
      return reply.code(403).send({ error: "forbidden" });
    }
    const account = await options.pool.query<{
      stripe_customer_id: string | null;
      suspension_reason: string | null;
      suspended: boolean;
    }>(
      `select stripe_customer_id, suspension_reason, suspended from account where id = $1`,
      [member.id],
    );
    const row = account.rows[0];
    if (!row?.stripe_customer_id) {
      return reply.code(400).send({ error: "billing_customer_missing" });
    }
    if (!row.suspended || row.suspension_reason !== "billing") {
      return reply.code(400).send({ error: "not_billing_suspended" });
    }
    const portal = await stripe.createBillingPortalSession({
      customerId: row.stripe_customer_id,
      returnUrl: `${options.webUrl}/agency/billing?reactivated=1`,
    });
    return { portal_url: portal.url };
  });

  app.post("/webhooks/stripe", async (request, reply) => {
    const stripe = options.stripe;
    if (!stripe) {
      return reply.code(503).send({ error: "billing_unavailable" });
    }
    const signature = request.headers["stripe-signature"];
    if (typeof signature !== "string" || !signature) {
      return reply.code(400).send({ error: "missing_signature" });
    }
    const rawBody = request.rawBody;
    if (rawBody === undefined) {
      return reply.code(400).send({ error: "raw_body_required" });
    }
    let event: ReturnType<StripeBilling["constructWebhookEvent"]>;
    try {
      event = stripe.constructWebhookEvent(rawBody, signature);
    } catch {
      return reply.code(400).send({ error: "invalid_signature" });
    }

    if (event.type === "checkout.session.completed") {
      await applyCheckoutCompleted(options.pool, event.data.object, stripe);
    } else if (event.type === "checkout.session.expired") {
      await markCheckoutExpired(options.pool, event.data.object);
    } else if (event.type === "invoice.paid") {
      await applyInvoicePaid(options.pool, event.data.object);
    } else if (event.type === "invoice.payment_failed") {
      await applyInvoicePaymentFailed(options.pool, event.data.object);
    } else if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted"
    ) {
      await applySubscriptionChanged(options.pool, event.data.object, event.type);
    }

    return { received: true };
  });
}

export async function applyCheckoutCompleted(
  pool: Pool,
  session: Record<string, unknown>,
  stripe?: StripeBilling | null,
): Promise<"applied" | "ignored" | "missing"> {
  const sessionId = typeof session.id === "string" ? session.id : null;
  const paymentStatus = typeof session.payment_status === "string" ? session.payment_status : "";
  if (!sessionId) {
    return "missing";
  }
  // Subscription Checkout may report payment_status paid after first invoice.
  if (paymentStatus !== "paid" && session.mode !== "subscription") {
    return "ignored";
  }
  if (session.mode === "subscription" && paymentStatus !== "paid" && paymentStatus !== "no_payment_required") {
    return "ignored";
  }

  const metadata = (session.metadata ?? {}) as Record<string, unknown>;
  const productKind = typeof metadata.product_kind === "string" ? metadata.product_kind : "";

  if (productKind === "storage_addon") {
    return applyStorageAddonCheckout(pool, sessionId);
  }
  if (productKind === "time_addon") {
    return applyTimeAddonCheckout(pool, sessionId);
  }
  if (productKind === "agency_bundle") {
    return applyAgencyBundleCheckout(pool, sessionId, metadata, session, stripe);
  }

  // Event plan upgrade when target_level is present (product_kind event_plan or legacy).
  const targetRaw = typeof metadata.target_level === "string" ? metadata.target_level : "";
  if (!isPaidPlan(targetRaw)) {
    return "ignored";
  }
  return applyEventPlanCheckout(pool, sessionId, targetRaw);
}

export async function applyInvoicePaid(
  pool: Pool,
  invoice: Record<string, unknown>,
): Promise<"applied" | "ignored"> {
  const subscriptionId =
    typeof invoice.subscription === "string"
      ? invoice.subscription
      : invoice.subscription &&
          typeof invoice.subscription === "object" &&
          invoice.subscription !== null &&
          "id" in invoice.subscription
        ? String((invoice.subscription as { id: string }).id)
        : null;
  if (!subscriptionId) {
    return "ignored";
  }
  const account = await pool.query<{
    id: string;
    bundle_interval: string | null;
    bundle_period_end: Date | null;
  }>(
    `select id, bundle_interval, bundle_period_end
     from account
     where stripe_subscription_id = $1 and parent_account_id is null`,
    [subscriptionId],
  );
  const row = account.rows[0];
  if (!row) {
    return "ignored";
  }

  const now = new Date();
  let periodStart = now;
  let periodEnd: Date;
  if (row.bundle_interval === "annual") {
    periodEnd = addAgencyAnnualPeriodEnd(now);
  } else {
    periodEnd = new Date(now.getTime());
    periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
  }

  // Billing reason subscription_cycle extends period; subscription_create may already set via checkout.
  const billingReason = typeof invoice.billing_reason === "string" ? invoice.billing_reason : "";
  if (billingReason === "subscription_cycle" || !row.bundle_period_end) {
    await pool.query(
      `update account
       set bundle_period_start = $2,
           bundle_period_end = $3,
           updated_at = now()
       where id = $1`,
      [row.id, periodStart, periodEnd],
    );
  }

  await clearAgencyBillingDelinquency(pool, row.id);
  return "applied";
}

export async function applyInvoicePaymentFailed(
  pool: Pool,
  invoice: Record<string, unknown>,
): Promise<"applied" | "ignored"> {
  const subscriptionId =
    typeof invoice.subscription === "string"
      ? invoice.subscription
      : invoice.subscription &&
          typeof invoice.subscription === "object" &&
          invoice.subscription !== null &&
          "id" in invoice.subscription
        ? String((invoice.subscription as { id: string }).id)
        : null;
  if (!subscriptionId) {
    return "ignored";
  }
  const result = await pool.query(
    `update account
     set billing_past_due_at = coalesce(billing_past_due_at, now()),
         updated_at = now()
     where stripe_subscription_id = $1
       and parent_account_id is null
       and closed_at is null`,
    [subscriptionId],
  );
  return (result.rowCount ?? 0) > 0 ? "applied" : "ignored";
}

export async function applySubscriptionChanged(
  pool: Pool,
  subscription: Record<string, unknown>,
  eventType: string,
): Promise<"applied" | "ignored"> {
  const subscriptionId = typeof subscription.id === "string" ? subscription.id : null;
  if (!subscriptionId) {
    return "ignored";
  }
  if (eventType === "customer.subscription.deleted") {
    await pool.query(
      `update account
       set stripe_subscription_id = null,
           updated_at = now()
       where stripe_subscription_id = $1`,
      [subscriptionId],
    );
    return "applied";
  }
  const status = typeof subscription.status === "string" ? subscription.status : "";
  if (status === "past_due" || status === "unpaid") {
    await pool.query(
      `update account
       set billing_past_due_at = coalesce(billing_past_due_at, now()),
           updated_at = now()
       where stripe_subscription_id = $1 and parent_account_id is null`,
      [subscriptionId],
    );
    return "applied";
  }
  if (status === "active" || status === "trialing") {
    const account = await pool.query<{ id: string }>(
      `select id from account where stripe_subscription_id = $1 and parent_account_id is null`,
      [subscriptionId],
    );
    if (account.rows[0]) {
      await clearAgencyBillingDelinquency(pool, account.rows[0].id);
      return "applied";
    }
  }
  return "ignored";
}

async function applyEventPlanCheckout(
  pool: Pool,
  sessionId: string,
  target: PaidPlanName,
): Promise<"applied" | "ignored" | "missing"> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const checkout = await client.query<{
      id: string;
      event_uuid: string;
      target_level: string;
      status: string;
      event_start_at: Date | null;
    }>(
      `select id, event_uuid, target_level, status, event_start_at
       from event_plan_checkout
       where stripe_session_id = $1
       for update`,
      [sessionId],
    );
    const row = checkout.rows[0];
    if (!row) {
      await client.query("rollback");
      return "missing";
    }
    if (row.status === "completed") {
      await client.query("commit");
      return "ignored";
    }
    if (row.target_level !== target) {
      await client.query("rollback");
      return "ignored";
    }

    const updated = await client.query(
      `update event
       set event_level = $2,
           event_start_at = coalesce($3::timestamptz, now()),
           event_end_at = coalesce($3::timestamptz, now()) + make_interval(days => $4),
           event_status = case
             when $3::timestamptz is not null and $3::timestamptz > now() then 'scheduled'
             else 'active'
           end,
           updated_at = now()
       where event_uuid = $1
         and event_status <> 'cancelled'
         and event_closed_at is null
         and case
               when $2 = 'pro' then event_level in ('free', 'plus')
               when $2 = 'plus' then event_level = 'free'
               else false
             end`,
      [row.event_uuid, target, row.event_start_at?.toISOString() ?? null, eventActiveDays[target]],
    );
    if ((updated.rowCount ?? 0) === 0) {
      await client.query("rollback");
      return "ignored";
    }
    await client.query(
      `update event_plan_checkout
       set status = 'completed', completed_at = now()
       where id = $1`,
      [row.id],
    );
    await client.query("commit");
    return "applied";
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function applyStorageAddonCheckout(
  pool: Pool,
  sessionId: string,
): Promise<"applied" | "ignored" | "missing"> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const checkout = await client.query<{
      id: string;
      event_uuid: string;
      status: string;
      bytes: string;
    }>(
      `select id, event_uuid, status, bytes::text as bytes
       from event_addon_checkout
       where stripe_session_id = $1
       for update`,
      [sessionId],
    );
    const row = checkout.rows[0];
    if (!row) {
      await client.query("rollback");
      return "missing";
    }
    if (row.status === "completed") {
      await client.query("commit");
      return "ignored";
    }

    const startsAt = new Date();
    const endsAt = new Date(startsAt);
    endsAt.setUTCMonth(endsAt.getUTCMonth() + storageAddon.durationMonths);

    await client.query(
      `insert into event_addon (
         id, event_uuid, bytes, price_gbp, starts_at, ends_at, payment_id
       ) values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        crypto.randomUUID(),
        row.event_uuid,
        Number(row.bytes),
        storageAddon.amountGbpExVat,
        startsAt.toISOString(),
        endsAt.toISOString(),
        sessionId,
      ],
    );
    await client.query(
      `update event_addon_checkout
       set status = 'completed', completed_at = now()
       where id = $1`,
      [row.id],
    );
    await client.query("commit");
    return "applied";
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function applyTimeAddonCheckout(
  pool: Pool,
  sessionId: string,
): Promise<"applied" | "ignored" | "missing"> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    const checkout = await client.query<{
      id: string;
      event_uuid: string;
      status: string;
      days: number;
    }>(
      `select id, event_uuid, status, days
       from event_time_addon_checkout
       where stripe_session_id = $1
       for update`,
      [sessionId],
    );
    const row = checkout.rows[0];
    if (!row) {
      await client.query("rollback");
      return "missing";
    }
    if (row.status === "completed") {
      await client.query("commit");
      return "ignored";
    }

    const updated = await client.query(
      `update event
       set event_end_at = case
             when event_end_at is not null and event_end_at > now()
               then event_end_at + make_interval(days => $2)
             else now() + make_interval(days => $2)
           end,
           event_status = case
             when event_status = 'scheduled' and event_start_at > now() then 'scheduled'
             else 'active'
           end,
           updated_at = now()
       where event_uuid = $1
         and event_status <> 'cancelled'
         and event_closed_at is null`,
      [row.event_uuid, row.days],
    );
    if ((updated.rowCount ?? 0) === 0) {
      await client.query("rollback");
      return "ignored";
    }
    await client.query(
      `update event_time_addon_checkout
       set status = 'completed', completed_at = now()
       where id = $1`,
      [row.id],
    );
    await client.query("commit");
    return "applied";
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function applyAgencyBundleCheckout(
  pool: Pool,
  sessionId: string,
  metadata: Record<string, unknown>,
  session: Record<string, unknown>,
  stripe?: StripeBilling | null,
): Promise<"applied" | "ignored" | "missing"> {
  const metaSize = Number(metadata.bundle_size);
  const metaInterval =
    typeof metadata.billing_interval === "string" ? metadata.billing_interval : "";
  const client = await pool.connect();
  let committed = false;
  let upgradeSubId: string | null = null;
  let upgradeAccountId: string | null = null;
  let upgradeKind: string | null = null;
  let bundleSize: AgencyBundleSize | null = null;
  let billingInterval: AgencyBillingInterval | null = null;
  try {
    await client.query("begin");
    const checkout = await client.query<{
      id: string;
      account_id: string;
      bundle_size: number;
      status: string;
      billing_interval: string;
      checkout_kind: string;
    }>(
      `select id, account_id, bundle_size, status, billing_interval, checkout_kind
       from agency_bundle_checkout
       where stripe_session_id = $1
       for update`,
      [sessionId],
    );
    const row = checkout.rows[0];
    if (!row) {
      await client.query("rollback");
      return "missing";
    }
    if (row.status === "completed") {
      await client.query("commit");
      return "ignored";
    }

    if (!isAgencyBundleSize(row.bundle_size) || !isAgencyBillingInterval(row.billing_interval)) {
      await client.query("rollback");
      return "ignored";
    }
    if (isAgencyBundleSize(metaSize) && metaSize !== row.bundle_size) {
      await client.query("rollback");
      return "ignored";
    }
    if (isAgencyBillingInterval(metaInterval) && metaInterval !== row.billing_interval) {
      await client.query("rollback");
      return "ignored";
    }
    bundleSize = row.bundle_size;
    billingInterval = row.billing_interval;

    const existing = await client.query<{
      bundle_period_start: Date | null;
      bundle_period_end: Date | null;
      bundle_interval: string | null;
      stripe_subscription_id: string | null;
      stripe_customer_id: string | null;
    }>(
      `select bundle_period_start, bundle_period_end, bundle_interval,
              stripe_subscription_id, stripe_customer_id
       from account where id = $1 for update`,
      [row.account_id],
    );
    const current = existing.rows[0];
    const now = new Date();
    let periodStart: Date = now;
    let periodEnd: Date;

    if (billingInterval === "annual") {
      if (
        row.checkout_kind === "upgrade" &&
        current?.bundle_interval === "annual" &&
        current.bundle_period_start &&
        current.bundle_period_end &&
        current.bundle_period_end.getTime() > now.getTime()
      ) {
        periodStart = current.bundle_period_start;
        periodEnd = current.bundle_period_end;
      } else {
        periodEnd = addAgencyAnnualPeriodEnd(now);
      }
    } else if (
      row.checkout_kind === "upgrade" &&
      current?.bundle_interval === "monthly" &&
      current.bundle_period_end &&
      current.bundle_period_end.getTime() > now.getTime()
    ) {
      periodStart = current.bundle_period_start ?? now;
      periodEnd = current.bundle_period_end;
    } else {
      periodEnd = new Date(now.getTime());
      periodEnd.setUTCMonth(periodEnd.getUTCMonth() + 1);
    }

    const customerId =
      typeof session.customer === "string"
        ? session.customer
        : current?.stripe_customer_id ?? null;
    const subscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : current?.stripe_subscription_id ?? null;

    await client.query(
      `update account
       set kind = 'agency',
           bundle_size = $2,
           bundle_interval = $3,
           bundle_period_start = $4,
           bundle_period_end = $5,
           stripe_customer_id = coalesce($6, stripe_customer_id),
           stripe_subscription_id = coalesce($7, stripe_subscription_id)
       where id = $1 and parent_account_id is null`,
      [
        row.account_id,
        bundleSize,
        billingInterval,
        periodStart,
        periodEnd,
        customerId,
        subscriptionId,
      ],
    );
    await client.query(
      `update agency_bundle_checkout
       set status = 'completed', completed_at = now()
       where id = $1`,
      [row.id],
    );
    await client.query("commit");
    committed = true;
    upgradeSubId = subscriptionId ?? current?.stripe_subscription_id ?? null;
    upgradeAccountId = row.account_id;
    upgradeKind = row.checkout_kind;
  } catch (error) {
    if (!committed) {
      await client.query("rollback");
    }
    throw error;
  } finally {
    client.release();
  }

  if (
    upgradeKind === "upgrade" &&
    stripe &&
    upgradeSubId &&
    upgradeAccountId &&
    bundleSize &&
    billingInterval
  ) {
    try {
      const amountPence = agencyBundleUnitAmountPenceInclusive(bundleSize, billingInterval);
      const updated = await stripe.updateSubscriptionPrice({
        subscriptionId: upgradeSubId,
        amountPence,
        recurringInterval: billingInterval === "annual" ? "year" : "month",
        productLabel: `Loopd Agency Bundle (${bundleSize}, ${billingInterval})`,
        metadata: {
          account_id: upgradeAccountId,
          bundle_size: String(bundleSize),
          billing_interval: billingInterval,
        },
      });
      await pool.query(
        `update account set stripe_price_id = $2, stripe_subscription_id = $3 where id = $1`,
        [upgradeAccountId, updated.priceId, updated.subscriptionId],
      );
    } catch {
      /* Seat update already applied; recurring price sync can retry */
    }
  }

  if (upgradeAccountId) {
    await clearAgencyBillingDelinquency(pool, upgradeAccountId);
  }
  return "applied";
}

async function markCheckoutExpired(pool: Pool, session: Record<string, unknown>): Promise<void> {
  const sessionId = typeof session.id === "string" ? session.id : null;
  if (!sessionId) {
    return;
  }
  await pool.query(
    `update event_plan_checkout
     set status = 'expired'
     where stripe_session_id = $1 and status = 'open'`,
    [sessionId],
  );
  await pool.query(
    `update event_addon_checkout
     set status = 'expired'
     where stripe_session_id = $1 and status = 'open'`,
    [sessionId],
  );
  await pool.query(
    `update agency_bundle_checkout
     set status = 'expired'
     where stripe_session_id = $1 and status = 'open'`,
    [sessionId],
  );
  await pool.query(
    `update event_time_addon_checkout
     set status = 'expired'
     where stripe_session_id = $1 and status = 'open'`,
    [sessionId],
  );
}

function checkoutStartAt(start: "now" | string): Date | "now" | "invalid" {
  if (start === "now") {
    return "now";
  }
  if (!isLaterUtcDate(start)) {
    return "invalid";
  }
  return utcMidnight(start) ?? "invalid";
}

async function applyAgencyDowngrade(
  options: BillingOptions,
  reply: FastifyReply,
  input: {
    stripe: StripeBilling;
    accountId: string;
    fromSize: AgencyBundleSize;
    toSize: AgencyBundleSize;
    billingInterval: AgencyBillingInterval;
    periodStart: Date | null;
    periodEnd: Date | null;
    subscriptionId: string | null;
  },
): Promise<unknown> {
  const bundleMap = options.agencyBundles ?? agencyBundles;
  const target: AgencyBundle | undefined = bundleMap[input.toSize];
  if (!target) {
    return reply.code(400).send({ error: "invalid_request" });
  }

  const seats = await options.pool.query<{ count: number }>(
    `select count(*)::int as count
     from account
     where parent_account_id = $1 and closed_at is null`,
    [input.accountId],
  );
  const usedSeats = seats.rows[0]?.count ?? 0;

  const storage = await options.pool.query<{ storage_bytes: string }>(
    `select coalesce(sum(ua.bytes), 0)::text as storage_bytes
     from user_asset ua
     join event e on e.event_uuid = ua.event_uuid
     join account a on a.id = e.owner_uuid
     where a.parent_account_id = $1
       and ua.deleted = 0`,
    [input.accountId],
  );
  const usedStorageBytes = Number(storage.rows[0]?.storage_bytes ?? 0);

  if (usedSeats > target.seats || usedStorageBytes > target.storageBytes) {
    return reply.code(400).send({
      error: "downgrade_limits_exceeded",
      used_seats: usedSeats,
      seat_cap: target.seats,
      used_storage_bytes: usedStorageBytes,
      storage_cap_bytes: target.storageBytes,
    });
  }

  let refundPence = 0;
  if (input.billingInterval === "annual") {
    if (!input.periodStart || !input.periodEnd) {
      return reply.code(400).send({ error: "period_missing" });
    }
    const computed = agencyBundleDowngradeRefundPenceInclusive({
      fromSize: input.fromSize,
      toSize: input.toSize,
      periodStart: input.periodStart,
      periodEnd: input.periodEnd,
    });
    if (computed === null) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    refundPence = computed;
  }

  const checkoutId = crypto.randomUUID();
  const sessionKey = `downgrade_${checkoutId}`;

  if (refundPence > 0) {
    if (!input.subscriptionId) {
      return reply.code(400).send({ error: "billing_subscription_missing" });
    }
    try {
      await input.stripe.refundSubscriptionCredit({
        subscriptionId: input.subscriptionId,
        amountPence: refundPence,
        idempotencyKey: `agency-downgrade-refund/${input.accountId}/${checkoutId}`,
      });
    } catch {
      return reply.code(502).send({ error: "refund_failed" });
    }
  }

  if (input.subscriptionId) {
    try {
      const updated = await input.stripe.updateSubscriptionPrice({
        subscriptionId: input.subscriptionId,
        amountPence: agencyBundleUnitAmountPenceInclusive(input.toSize, input.billingInterval),
        recurringInterval: input.billingInterval === "annual" ? "year" : "month",
        productLabel: `Loopd Agency Bundle (${input.toSize}, ${input.billingInterval})`,
        metadata: {
          account_id: input.accountId,
          bundle_size: String(input.toSize),
          billing_interval: input.billingInterval,
        },
      });
      await options.pool.query(
        `update account
         set bundle_size = $2,
             stripe_price_id = $3,
             stripe_subscription_id = $4,
             updated_at = now()
         where id = $1 and parent_account_id is null`,
        [input.accountId, input.toSize, updated.priceId, updated.subscriptionId],
      );
    } catch {
      return reply.code(502).send({ error: "subscription_update_failed" });
    }
  } else {
    await options.pool.query(
      `update account
       set bundle_size = $2, updated_at = now()
       where id = $1 and parent_account_id is null`,
      [input.accountId, input.toSize],
    );
  }

  await options.pool.query(
    `insert into agency_bundle_checkout (
       id, account_id, bundle_size, stripe_session_id, amount_pence, status,
       billing_interval, checkout_kind, previous_bundle_size, completed_at
     ) values ($1, $2, $3, $4, $5, 'completed', $6, 'downgrade', $7, now())`,
    [
      checkoutId,
      input.accountId,
      input.toSize,
      sessionKey,
      -refundPence,
      input.billingInterval,
      input.fromSize,
    ],
  );

  return {
    applied: true,
    checkout_kind: "downgrade",
    bundle_size: input.toSize,
    billing_interval: input.billingInterval,
    refund_pence: refundPence,
  };
}

async function requireMember(
  options: BillingOptions,
  request: FastifyRequest,
  reply: FastifyReply,
  flags: { allowBillingSuspended?: boolean } = {},
): Promise<Member | null> {
  if (!hasSessionCookie(request.headers.cookie)) {
    await reply.code(401).send({ error: "no_authorization" });
    return null;
  }
  const accountId = await resolveAccountId({
    cookieHeader: request.headers.cookie,
    sessionSecret: options.sessionSecret,
    auth: options.auth,
  });
  if (!accountId) {
    await reply.code(403).send({ error: "token_invalid" });
    return null;
  }
  const found = await options.pool.query<{
    id: string;
    suspended: boolean;
    kind: string;
    parent_account_id: string | null;
    suspension_reason: string | null;
  }>(
    `select id, suspended, kind, parent_account_id, suspension_reason
     from account where id = $1`,
    [accountId],
  );
  const member = found.rows[0];
  if (!member) {
    await reply.code(403).send({ error: "token_invalid" });
    return null;
  }
  if (member.suspended) {
    const allowBilling =
      flags.allowBillingSuspended && member.suspension_reason === "billing";
    if (!allowBilling) {
      await reply.code(403).send({ error: "account_suspended" });
      return null;
    }
  }
  return member;
}

declare module "fastify" {
  interface FastifyRequest {
    rawBody?: Buffer | string;
  }
}
