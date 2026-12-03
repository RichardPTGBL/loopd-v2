import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  addAgencyAnnualPeriodEnd,
  agencyBundleUnitAmountPenceInclusive,
  agencyBundleUpgradeAmountPenceInclusive,
  isAgencyBillingInterval,
  isAgencyBundleSize,
  isPaidPlan,
  planPrices,
  planRank,
  planUpgradeAmountPenceInclusive,
  storageAddon,
  storageAddonUnitAmountPenceInclusive,
  type AgencyBillingInterval,
  type AgencyBundleSize,
  type PaidPlanName,
} from "@loopd/domain";
import { z } from "zod";
import type { LoopdAuth } from "./auth/create-auth";
import type { Pool } from "./db";
import { hasSessionCookie, resolveAccountId } from "./session";

export type CheckoutSessionResult = {
  id: string;
  url: string | null;
};

export type StripeBilling = {
  createCheckoutSession(input: {
    amountPence: number;
    productLabel: string;
    productDescription?: string;
    successUrl: string;
    cancelUrl: string;
    idempotencyKey: string;
    metadata: Record<string, string>;
    clientReferenceId?: string;
  }): Promise<CheckoutSessionResult>;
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
};

const checkoutBody = z.object({
  plan: z.enum(["plus", "pro"]),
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
    const target = body.data.plan;
    if (planRank(target) <= planRank(row.event_level)) {
      return reply.code(400).send({ error: "plan_not_upgrade", current: row.event_level });
    }

    const amountPence = planUpgradeAmountPenceInclusive(row.event_level, target);
    if (amountPence === null || amountPence <= 0) {
      return reply.code(400).send({ error: "plan_not_upgrade", current: row.event_level });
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
         id, event_uuid, account_id, target_level, stripe_session_id, amount_pence, currency, status
       ) values ($1, $2, $3, $4, $5, $6, 'gbp', 'open')`,
      [checkoutId, row.event_uuid, member.id, target, session.id, amountPence],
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
    }>(
      `select bundle_size, bundle_interval, bundle_period_start, bundle_period_end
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
    let checkoutKind: "purchase" | "upgrade" = "purchase";
    let amountPence = agencyBundleUnitAmountPenceInclusive(bundleSize, billingInterval);
    let previousBundleSize: AgencyBundleSize | null = null;

    if (currentSize !== null) {
      if (bundleSize < currentSize) {
        return reply.code(400).send({ error: "downgrade_not_supported" });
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
            return reply.code(400).send({ error: "downgrade_not_supported" });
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
          : "Annual agency bundle: 12 months for the price of 10 (includes 20% VAT); renewals follow-up"
        : checkoutKind === "upgrade"
          ? "Monthly agency upgrade delta (includes 20% VAT); renewals follow-up"
          : "First month agency bundle (includes 20% VAT); renewals follow-up";

    const session = await stripe.createCheckoutSession({
      amountPence,
      productLabel: label,
      productDescription: description,
      successUrl,
      cancelUrl,
      idempotencyKey: `agency-bundle/${member.id}/${billingInterval}/${bundleSize}/${checkoutId}`,
      clientReferenceId: member.id,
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
      await applyCheckoutCompleted(options.pool, event.data.object);
    } else if (event.type === "checkout.session.expired") {
      await markCheckoutExpired(options.pool, event.data.object);
    }

    return { received: true };
  });
}

export async function applyCheckoutCompleted(
  pool: Pool,
  session: Record<string, unknown>,
): Promise<"applied" | "ignored" | "missing"> {
  const sessionId = typeof session.id === "string" ? session.id : null;
  const paymentStatus = typeof session.payment_status === "string" ? session.payment_status : "";
  if (!sessionId) {
    return "missing";
  }
  if (paymentStatus !== "paid") {
    return "ignored";
  }

  const metadata = (session.metadata ?? {}) as Record<string, unknown>;
  const productKind = typeof metadata.product_kind === "string" ? metadata.product_kind : "";

  if (productKind === "storage_addon") {
    return applyStorageAddonCheckout(pool, sessionId);
  }
  if (productKind === "agency_bundle") {
    return applyAgencyBundleCheckout(pool, sessionId, metadata);
  }

  // Event plan upgrade when target_level is present (product_kind event_plan or legacy).
  const targetRaw = typeof metadata.target_level === "string" ? metadata.target_level : "";
  if (!isPaidPlan(targetRaw)) {
    return "ignored";
  }
  return applyEventPlanCheckout(pool, sessionId, targetRaw);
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
    }>(
      `select id, event_uuid, target_level, status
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

    await client.query(
      `update event
       set event_level = $2, updated_at = now()
       where event_uuid = $1
         and case
               when $2 = 'pro' then event_level in ('free', 'plus')
               when $2 = 'plus' then event_level = 'free'
               else false
             end`,
      [row.event_uuid, target],
    );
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

async function applyAgencyBundleCheckout(
  pool: Pool,
  sessionId: string,
  metadata: Record<string, unknown>,
): Promise<"applied" | "ignored" | "missing"> {
  const metaSize = Number(metadata.bundle_size);
  const metaInterval =
    typeof metadata.billing_interval === "string" ? metadata.billing_interval : "";
  const client = await pool.connect();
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
    const bundleSize: AgencyBundleSize = row.bundle_size;
    const billingInterval: AgencyBillingInterval = row.billing_interval;

    const existing = await client.query<{
      bundle_period_start: Date | null;
      bundle_period_end: Date | null;
      bundle_interval: string | null;
    }>(
      `select bundle_period_start, bundle_period_end, bundle_interval
       from account where id = $1 for update`,
      [row.account_id],
    );
    const current = existing.rows[0];
    const now = new Date();
    let periodStart: Date | null = null;
    let periodEnd: Date | null = null;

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
        periodStart = now;
        periodEnd = addAgencyAnnualPeriodEnd(now);
      }
    }

    await client.query(
      `update account
       set kind = 'agency',
           bundle_size = $2,
           bundle_interval = $3,
           bundle_period_start = $4,
           bundle_period_end = $5
       where id = $1 and parent_account_id is null`,
      [row.account_id, bundleSize, billingInterval, periodStart, periodEnd],
    );
    await client.query(
      `update agency_bundle_checkout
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
}

async function requireMember(
  options: BillingOptions,
  request: FastifyRequest,
  reply: FastifyReply,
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
  }>(`select id, suspended, kind, parent_account_id from account where id = $1`, [accountId]);
  const member = found.rows[0];
  if (!member) {
    await reply.code(403).send({ error: "token_invalid" });
    return null;
  }
  if (member.suspended) {
    await reply.code(403).send({ error: "account_suspended" });
    return null;
  }
  return member;
}

declare module "fastify" {
  interface FastifyRequest {
    rawBody?: Buffer | string;
  }
}
