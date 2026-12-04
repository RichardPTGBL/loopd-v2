import assert from "node:assert/strict";
import test from "node:test";
import {
  clearAgencyBillingDelinquency,
  runAgencyBillingLifecycle,
} from "./agency-billing-lifecycle";
import type { AgencyBillingMail } from "./agency-billing-mail";
import {
  applyInvoicePaid,
  applyInvoicePaymentFailed,
  type StripeBilling,
} from "./billing";
import { createPool, migrate } from "./db";
import { createMemoryStore } from "./objects";
import { createServer } from "./server";
import { signSession } from "./session";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd";
const pool = createPool(databaseUrl);
const sessionSecret = "test-session-agency-billing";
const agencyId = "c1111111-1111-4111-8111-111111111111";
const subId = "c2222222-2222-4222-8222-222222222222";
const dayMs = 24 * 60 * 60 * 1000;

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table agency_billing_notice, agency_bundle_checkout, event_addon_checkout, event_addon, event_plan_checkout, event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
});

test.after(async () => {
  await pool.end();
});

function mailCapture(): AgencyBillingMail & { sent: Array<{ subject: string; to: string }> } {
  const sent: Array<{ subject: string; to: string }> = [];
  return {
    sent,
    async send(input) {
      sent.push({ subject: input.subject, to: input.to });
      return "sent";
    },
  };
}

function mockStripe(): StripeBilling {
  return {
    async ensureCustomer(input) {
      return { id: input.existingCustomerId ?? "cus_reactivate" };
    },
    async createCheckoutSession() {
      return { id: "cs_x", url: "https://checkout.stripe.test/cs_x" };
    },
    async createBillingPortalSession(input) {
      return { url: `https://billing.stripe.test/portal/${input.customerId}` };
    },
    async updateSubscriptionPrice(input) {
      return { subscriptionId: input.subscriptionId, priceId: "price_x" };
    },
    async refundSubscriptionCredit() {
      return { refundId: "re_x" };
    },
    async cancelSubscription() {},
    async cancelSubscriptionAtPeriodEnd() {},
    constructWebhookEvent(rawBody, signature) {
      assert.equal(signature, "sig_test");
      return JSON.parse(typeof rawBody === "string" ? rawBody : rawBody.toString("utf8"));
    },
  };
}

async function seedAgency(options?: {
  pastDueAt?: Date | null;
  suspendedAt?: Date | null;
  periodEnd?: Date | null;
  email?: string;
}) {
  await pool.query(
    `insert into account (
       id, account_name, email, kind, bundle_size, bundle_interval,
       stripe_customer_id, stripe_subscription_id, bundle_period_end,
       billing_past_due_at, billing_suspended_at, suspended, suspension_reason
     ) values (
       $1, 'Agency Co', $2, 'agency', 5, 'monthly',
       'cus_life', 'sub_life', $3,
       $4, $5, $6, $7
     )`,
    [
      agencyId,
      options?.email ?? "agency@example.com",
      options?.periodEnd ?? null,
      options?.pastDueAt ?? null,
      options?.suspendedAt ?? null,
      Boolean(options?.suspendedAt),
      options?.suspendedAt ? "billing" : null,
    ],
  );
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id)
     values ($1, 'Sub Co', 'owner', $2)`,
    [subId, agencyId],
  );
}

test("invoice.payment_failed sets billing_past_due_at; next-day worker suspends", async () => {
  await seedAgency();
  const failed = await applyInvoicePaymentFailed(pool, { subscription: "sub_life" });
  assert.equal(failed, "applied");
  const pastDue = await pool.query<{ billing_past_due_at: Date }>(
    `select billing_past_due_at from account where id = $1`,
    [agencyId],
  );
  assert.ok(pastDue.rows[0]?.billing_past_due_at);

  const mail = mailCapture();
  const now = new Date(pastDue.rows[0].billing_past_due_at.getTime() + dayMs + 60_000);
  const result = await runAgencyBillingLifecycle({
    pool,
    objectStore: createMemoryStore(),
    mail,
    webUrl: "http://127.0.0.1:3000",
    now,
  });
  assert.equal(result.suspended, 1);
  assert.equal(mail.sent.some((m) => m.subject.includes("suspended")), true);

  const agency = await pool.query<{
    suspended: boolean;
    suspension_reason: string | null;
    billing_suspended_at: Date | null;
  }>(`select suspended, suspension_reason, billing_suspended_at from account where id = $1`, [
    agencyId,
  ]);
  assert.equal(agency.rows[0]?.suspended, true);
  assert.equal(agency.rows[0]?.suspension_reason, "billing");
  assert.ok(agency.rows[0]?.billing_suspended_at);

  const sub = await pool.query<{ suspended: boolean; suspension_reason: string | null }>(
    `select suspended, suspension_reason from account where id = $1`,
    [subId],
  );
  assert.equal(sub.rows[0]?.suspended, true);
  assert.equal(sub.rows[0]?.suspension_reason, "parent");
});

test("invoice.paid clears delinquency and unsuspends cascaded sub-accounts", async () => {
  const suspendedAt = new Date(Date.now() - 3 * dayMs);
  await seedAgency({ pastDueAt: new Date(Date.now() - 4 * dayMs), suspendedAt });
  await pool.query(
    `update account set suspended = true, suspension_reason = 'parent' where id = $1`,
    [subId],
  );

  const paid = await applyInvoicePaid(pool, {
    subscription: "sub_life",
    billing_reason: "subscription_cycle",
  });
  assert.equal(paid, "applied");

  const agency = await pool.query<{
    suspended: boolean;
    billing_past_due_at: Date | null;
    billing_suspended_at: Date | null;
  }>(
    `select suspended, billing_past_due_at, billing_suspended_at from account where id = $1`,
    [agencyId],
  );
  assert.equal(agency.rows[0]?.suspended, false);
  assert.equal(agency.rows[0]?.billing_past_due_at, null);
  assert.equal(agency.rows[0]?.billing_suspended_at, null);

  const sub = await pool.query<{ suspended: boolean; suspension_reason: string | null }>(
    `select suspended, suspension_reason from account where id = $1`,
    [subId],
  );
  assert.equal(sub.rows[0]?.suspended, false);
  assert.equal(sub.rows[0]?.suspension_reason, null);
});

test("a failed payment stays suspended and is not closed automatically", async () => {
  const suspendedAt = new Date("2026-01-01T12:00:00.000Z");
  await seedAgency({
    pastDueAt: new Date(suspendedAt.getTime() - dayMs),
    suspendedAt,
  });
  await pool.query(
    `update account set suspended = true, suspension_reason = 'billing', billing_suspended_at = $2 where id = $1`,
    [agencyId, suspendedAt],
  );
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name)
     values ('c3333333-3333-4333-8333-333333333333', $1, 'lifeevt1', 'Life event')`,
    [agencyId],
  );

  const mail = mailCapture();
  await runAgencyBillingLifecycle({
    pool,
    objectStore: createMemoryStore(),
    mail,
    webUrl: "http://127.0.0.1:3000",
    now: new Date(suspendedAt.getTime() + 28 * dayMs),
  });
  const closed = await pool.query<{ closed_at: Date | null; suspended: boolean; account_name: string }>(
    `select closed_at, suspended, account_name from account where id = $1`,
    [agencyId],
  );
  assert.equal(closed.rows[0]?.closed_at, null);
  assert.equal(closed.rows[0]?.suspended, true);
  assert.equal(closed.rows[0]?.account_name, "Agency Co");
  const event = await pool.query<{ event_name: string }>(
    `select event_name from event where event_id = 'lifeevt1'`,
  );
  assert.equal(event.rows[0]?.event_name, "Life event");
  assert.equal(mail.sent.some((m) => m.subject.includes("deleted")), false);
});

test("T-7 renewal reminder sends once per period", async () => {
  const now = new Date("2026-06-01T12:00:00.000Z");
  const periodEnd = new Date(now.getTime() + 7 * dayMs);
  await seedAgency({ periodEnd });
  const mail = mailCapture();
  const first = await runAgencyBillingLifecycle({
    pool,
    objectStore: createMemoryStore(),
    mail,
    webUrl: "http://127.0.0.1:3000",
    now,
  });
  assert.equal(first.renewalReminders, 1);
  const second = await runAgencyBillingLifecycle({
    pool,
    objectStore: createMemoryStore(),
    mail,
    webUrl: "http://127.0.0.1:3000",
    now,
  });
  assert.equal(second.renewalReminders, 0);
  assert.equal(mail.sent.filter((m) => m.subject.includes("renews in 7 days")).length, 1);
});

test("billing-suspended agency can GET /account and POST reactivate portal", async () => {
  await seedAgency({
    pastDueAt: new Date(Date.now() - 2 * dayMs),
    suspendedAt: new Date(Date.now() - dayMs),
  });
  await pool.query(
    `update account
     set suspended = true, suspension_reason = 'billing', stripe_customer_id = 'cus_portal'
     where id = $1`,
    [agencyId],
  );

  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe: mockStripe(),
    webUrl: "http://127.0.0.1:3000",
  });
  const cookie = `loopd_account=${signSession(agencyId, sessionSecret)}`;

  const blocked = await app.inject({
    method: "GET",
    url: "/account/sub-accounts",
    headers: { cookie },
  });
  assert.equal(blocked.statusCode, 403);
  assert.equal(blocked.json().error, "account_suspended");

  const account = await app.inject({
    method: "GET",
    url: "/account",
    headers: { cookie },
  });
  assert.equal(account.statusCode, 200);
  assert.equal(account.json().suspension_reason, "billing");
  assert.equal(account.json().suspended, true);

  const reactivate = await app.inject({
    method: "POST",
    url: "/agency/billing/reactivate",
    headers: { cookie },
    payload: {},
  });
  assert.equal(reactivate.statusCode, 200);
  assert.match(reactivate.json().portal_url, /billing\.stripe\.test/);

  await clearAgencyBillingDelinquency(pool, agencyId);
  await app.close();
});

test("a paid invoice does not lift a voluntary agency suspension", async () => {
  await seedAgency();
  await pool.query(
    `update account set suspended = true, suspension_reason = 'voluntary' where id = $1`,
    [agencyId],
  );
  await pool.query(
    `update account set suspended = true, suspension_reason = 'parent' where id = $1`,
    [subId],
  );
  await clearAgencyBillingDelinquency(pool, agencyId);
  const agency = await pool.query<{ suspended: boolean; suspension_reason: string | null }>(
    `select suspended, suspension_reason from account where id = $1`,
    [agencyId],
  );
  const sub = await pool.query<{ suspended: boolean; suspension_reason: string | null }>(
    `select suspended, suspension_reason from account where id = $1`,
    [subId],
  );
  assert.equal(agency.rows[0]?.suspended, true);
  assert.equal(agency.rows[0]?.suspension_reason, "voluntary");
  assert.equal(sub.rows[0]?.suspended, true);
  assert.equal(sub.rows[0]?.suspension_reason, "parent");
});
