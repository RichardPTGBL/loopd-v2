import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  isPaidPlan,
  planPrices,
  planRank,
  planUnitAmountPenceInclusive,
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
    eventUuid: string;
    eventId: string;
    accountId: string;
    targetLevel: PaidPlanName;
    amountPence: number;
    productLabel: string;
    successUrl: string;
    cancelUrl: string;
    idempotencyKey: string;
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

type Member = { id: string; suspended: boolean };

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

    const amountPence = planUnitAmountPenceInclusive(target);
    const checkoutId = crypto.randomUUID();
    const successUrl = `${options.webUrl}/events/${row.event_id}/upgrade?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${options.webUrl}/events/${row.event_id}/upgrade?checkout=cancel`;

    const session = await stripe.createCheckoutSession({
      eventUuid: row.event_uuid,
      eventId: row.event_id,
      accountId: member.id,
      targetLevel: target,
      amountPence,
      productLabel: planPrices[target].label,
      successUrl,
      cancelUrl,
      idempotencyKey: `event-plan/${row.event_uuid}/${target}/${checkoutId}`,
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
  const targetRaw = typeof metadata.target_level === "string" ? metadata.target_level : "";
  if (!isPaidPlan(targetRaw)) {
    return "ignored";
  }
  const target: PaidPlanName = targetRaw;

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
  const found = await options.pool.query<{ id: string; suspended: boolean }>(
    `select id, suspended from account where id = $1`,
    [accountId],
  );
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
