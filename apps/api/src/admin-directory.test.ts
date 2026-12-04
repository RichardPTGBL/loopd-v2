import assert from "node:assert/strict";
import test from "node:test";
import type { StripeBilling } from "./billing";
import { createPool, migrate } from "./db";
import { createServer } from "./server";
import { signSession } from "./session";

const pool = createPool(process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd");
const sessionSecret = "test-session";
const adminId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const monthlyId = "22222222-2222-4222-8222-222222222222";
const annualId = "33333333-3333-4333-8333-333333333333";
const subId = "44444444-4444-4444-8444-444444444444";
const ownerId = "55555555-5555-4555-8555-555555555555";
const eventId = "550e8400-e29b-41d4-a716-446655440000";
const assetId = "66666666-6666-4666-8666-666666666666";

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table admin_invite, event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
  await pool.query(
    `insert into account (id, account_name, given_name, family_name, email, role)
     values ($1, 'Staff', 'Loopd', 'Admin', 'admin@myloopd.com', 'admin')`,
    [adminId],
  );
});

test.after(async () => {
  await pool.end();
});

test("admin summary counts open agencies, sub-accounts, and ex-VAT MRR", async () => {
  await pool.query(
    `insert into account (
       id, account_name, kind, bundle_size, bundle_interval, stripe_subscription_id, suspension_reason
     ) values
       ($1, 'Monthly', 'agency', 5, 'monthly', 'sub_month', null),
       ($2, 'Annual', 'agency', 5, 'annual', 'sub_year', 'voluntary')`,
    [monthlyId, annualId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id)
     values ($1, 'Seat', 'owner', $2)`,
    [subId, monthlyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, bundle_size, bundle_interval, stripe_subscription_id, suspension_reason)
     values ($1, 'Past due', 'agency', 10, 'monthly', 'sub_due', 'billing')`,
    [ownerId],
  );
  const app = await createServer({ pool, sessionSecret, stripe: null });
  const summary = await app.inject({
    method: "GET",
    url: "/admin/summary",
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(summary.statusCode, 200);
  assert.equal(summary.json().open_agencies, 3);
  assert.equal(summary.json().open_sub_accounts, 1);
  assert.equal(summary.json().suspended_agencies, 1);
  assert.equal(summary.json().mrr_gbp, Math.round((40 + (40 * 10) / 12) * 100) / 100);
  const denied = await app.inject({
    method: "GET",
    url: "/admin/summary",
    headers: { cookie: cookie(subId) },
  });
  assert.equal(denied.statusCode, 403);
  await app.close();
});

test("directory lists an event with its agency, an account with no events, and storage", async () => {
  await pool.query(
    `insert into account (id, account_name, kind) values ($1, 'Harbour Agency', 'agency')`,
    [monthlyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id)
     values ($1, 'Seat One', 'owner', $2)`,
    [subId, monthlyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind) values ($1, 'Solo', 'owner')`,
    [ownerId],
  );
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name, event_status)
     values ($1, $2, 'harbour1', 'Harbour wedding', 'active')`,
    [eventId, subId],
  );
  await pool.query(
    `insert into user_asset (id, account_id, event_uuid, event_id, content_type, mime_type, bytes)
     values ($1, $2, $3, 'harbour1', 'photo', 'image/jpeg', 120)`,
    [assetId, subId, eventId],
  );
  const app = await createServer({ pool, sessionSecret, stripe: null });
  const listed = await app.inject({
    method: "GET",
    url: "/admin/accounts?q=Harbour",
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(listed.statusCode, 200);
  const match = listed.json().items.find((item: { event_name: string | null }) => item.event_name === "Harbour wedding");
  assert.equal(match.agency_name, "Harbour Agency");
  assert.equal(match.storage_bytes, "120");
  const all = await app.inject({
    method: "GET",
    url: "/admin/accounts?standalone=1&agencies=0",
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(all.json().items.some((item: { account_name: string }) => item.account_name === "Solo"), true);
  assert.equal(all.json().items.some((item: { account_name: string }) => item.account_name === "Seat One"), false);
  const active = await app.inject({
    method: "GET",
    url: "/admin/accounts?status=suspended",
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(active.json().items.length, 0);
  await app.close();
});

test("staff close releases an agency and keeps a standalone event", async () => {
  await pool.query(
    `insert into account (id, account_name, kind, stripe_subscription_id)
     values ($1, 'Harbour Agency', 'agency', 'sub_close')`,
    [monthlyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id, suspended, suspension_reason)
     values ($1, 'Seat One', 'owner', $2, true, 'parent')`,
    [subId, monthlyId],
  );
  const cancelled: string[] = [];
  const stripe: StripeBilling = {
    async ensureCustomer(input) {
      return { id: input.existingCustomerId ?? "cus" };
    },
    async createCheckoutSession() {
      return { id: "cs", url: "https://checkout.stripe.test/cs" };
    },
    async createBillingPortalSession() {
      return { url: "https://billing.stripe.test" };
    },
    async updateSubscriptionPrice(input) {
      return { subscriptionId: input.subscriptionId, priceId: "price_test" };
    },
    async refundSubscriptionCredit() {
      return { refundId: "re_test" };
    },
    async cancelSubscription() {},
    async cancelSubscriptionAtPeriodEnd(id) {
      cancelled.push(id);
    },
    constructWebhookEvent() {
      return { id: "evt_test", type: "test", data: { object: {} } };
    },
  };
  const app = await createServer({ pool, sessionSecret, stripe });
  const closed = await app.inject({
    method: "POST",
    url: `/admin/accounts/${monthlyId}/close`,
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(closed.statusCode, 204);
  assert.deepEqual(cancelled, ["sub_close"]);
  const seat = await pool.query<{ parent_account_id: string | null }>(
    `select parent_account_id from account where id = $1`,
    [subId],
  );
  assert.equal(seat.rows[0]?.parent_account_id, null);
  await pool.query(
    `insert into account (id, account_name, kind) values ($1, 'Solo', 'owner')`,
    [ownerId],
  );
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name)
     values ($1, $2, 'solo1', 'Solo party')`,
    [eventId, ownerId],
  );
  const ownerClosed = await app.inject({
    method: "POST",
    url: `/admin/accounts/${ownerId}/close`,
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(ownerClosed.statusCode, 204);
  const event = await pool.query<{ event_name: string }>(`select event_name from event where event_uuid = $1`, [
    eventId,
  ]);
  assert.equal(event.rows[0]?.event_name, "Solo party");
  await app.close();
});

test("a suspended or cancelled event rejects a new upload and still serves the wall", async () => {
  await pool.query(`insert into account (id, account_name, kind) values ($1, 'Solo', 'owner')`, [ownerId]);
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name, event_status, public_upload)
     values ($1, $2, 'solo1', 'Solo party', 'active', true)`,
    [eventId, ownerId],
  );
  const app = await createServer({ pool, sessionSecret, stripe: null });
  const suspended = await app.inject({
    method: "POST",
    url: `/admin/events/${eventId}/suspend`,
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(suspended.statusCode, 200);
  const upload = await app.inject({ method: "POST", url: "/file/guest-upload/solo1" });
  assert.equal(upload.statusCode, 403);
  assert.equal(upload.json().error, "event_not_accepting_uploads");
  const wall = await app.inject({ method: "GET", url: "/events/guest/solo1" });
  assert.equal(wall.statusCode, 200);
  await pool.query(`update event set event_end_at = now() - interval '1 day' where event_uuid = $1`, [eventId]);
  const blocked = await app.inject({
    method: "POST",
    url: `/admin/events/${eventId}/restore`,
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(blocked.statusCode, 409);
  await pool.query(`update event set event_end_at = null where event_uuid = $1`, [eventId]);
  const restored = await app.inject({
    method: "POST",
    url: `/admin/events/${eventId}/restore`,
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(restored.statusCode, 200);
  const cancelled = await app.inject({
    method: "POST",
    url: `/admin/events/${eventId}/cancel`,
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(cancelled.statusCode, 204);
  const row = await pool.query<{ event_status: string; event_closed_at: Date | null }>(
    `select event_status, event_closed_at from event where event_uuid = $1`,
    [eventId],
  );
  assert.equal(row.rows[0]?.event_status, "cancelled");
  assert.ok(row.rows[0]?.event_closed_at);
  const again = await app.inject({
    method: "POST",
    url: `/admin/events/${eventId}/restore`,
    headers: { cookie: cookie(adminId) },
  });
  assert.equal(again.statusCode, 409);
  await app.close();
});

function cookie(accountId: string): string {
  return `loopd_account=${signSession(accountId, sessionSecret)}`;
}
