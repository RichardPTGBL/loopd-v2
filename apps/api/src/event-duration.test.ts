import assert from "node:assert/strict";
import test from "node:test";
import { addUtcDays, eventActiveDays, timeAddonUnitAmountPenceInclusive, utcMidnight } from "@loopd/domain";
import type { StripeBilling } from "./billing";
import { createPool, migrate } from "./db";
import { runEventDuration } from "./event-duration";
import { createMemoryStore } from "./objects";
import { createServer } from "./server";
import { signSession } from "./session";

const pool = createPool(process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd");
const sessionSecret = "test-session";
const ownerId = "c1111111-1111-4111-8111-111111111111";
const dayMs = 24 * 60 * 60 * 1000;

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table event_time_addon_checkout, event_addon_checkout, event_addon, event_plan_checkout, event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
  await pool.query(`insert into account (id, account_name) values ($1, 'Owner')`, [ownerId]);
});

test.after(async () => {
  await pool.end();
});

test("a free event starts today for 7 days and ignores a later start", async () => {
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore() });
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: cookie(ownerId) },
    payload: { event_name: "Party", start: "2099-01-01" },
  });
  assert.equal(created.statusCode, 201);
  const event = created.json() as { event_status: string; event_start_at: string; event_end_at: string };
  assert.equal(event.event_status, "active");
  const start = new Date(event.event_start_at);
  const end = new Date(event.event_end_at);
  assert.ok(Math.abs(start.getTime() - Date.now()) < 60_000);
  assert.equal(end.getTime() - start.getTime(), eventActiveDays.free * dayMs);
  await app.close();
});

test("plus paid for a later date stays scheduled until that date", async () => {
  const sessions: Session[] = [];
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store, stripe: mockStripe(sessions) });
  const event = await createEvent(app);
  const later = new Date();
  later.setUTCDate(later.getUTCDate() + 12);
  const day = later.toISOString().slice(0, 10);
  const checkout = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: cookie(ownerId) },
    payload: { plan: "plus", start: day },
  });
  assert.equal(checkout.statusCode, 200);
  assert.equal(await paid(app, sessions[0]!), 200);
  const row = await load(event.event_uuid);
  const start = utcMidnight(day);
  assert.ok(start);
  assert.equal(row.event_level, "plus");
  assert.equal(row.event_status, "scheduled");
  assert.equal(new Date(row.event_start_at).getTime(), start.getTime());
  assert.equal(new Date(row.event_end_at).getTime() - start.getTime(), eventActiveDays.plus * dayMs);
  const upload = await app.inject({ method: "POST", url: `/file/guest-upload/${event.event_id}` });
  assert.equal(upload.statusCode, 403);
  assert.equal(upload.json().error, "event_not_accepting_uploads");
  const wall = await app.inject({ method: "GET", url: `/events/guest/${event.event_id}` });
  assert.equal(wall.statusCode, 200);
  const today = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: cookie(ownerId) },
    payload: { plan: "pro", start: new Date().toISOString().slice(0, 10) },
  });
  assert.equal(today.statusCode, 400);
  assert.equal(today.json().error, "start_not_later");
  await pool.query(`update event set event_start_at = now() - interval '1 hour' where event_uuid = $1`, [
    event.event_uuid,
  ]);
  const opened = await runEventDuration({ pool, objectStore: store });
  assert.equal(opened.activated, 1);
  assert.equal((await load(event.event_uuid)).event_status, "active");
  await app.close();
});

test("pro paid to start now is active for 90 days", async () => {
  const sessions: Session[] = [];
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe: mockStripe(sessions),
  });
  const event = await createEvent(app);
  const checkout = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: cookie(ownerId) },
    payload: { plan: "pro", start: "now" },
  });
  assert.equal(checkout.statusCode, 200);
  assert.equal(await paid(app, sessions[0]!), 200);
  const row = await load(event.event_uuid);
  assert.equal(row.event_level, "pro");
  assert.equal(row.event_status, "active");
  assert.equal(
    new Date(row.event_end_at).getTime() - new Date(row.event_start_at).getTime(),
    eventActiveDays.pro * dayMs,
  );
  await app.close();
});

test("the daily job suspends after the end date and still serves the wall", async () => {
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store });
  const event = await createEvent(app);
  await pool.query(`update event set event_end_at = now() - interval '1 day' where event_uuid = $1`, [
    event.event_uuid,
  ]);
  const result = await runEventDuration({ pool, objectStore: store });
  assert.equal(result.suspended, 1);
  assert.equal((await load(event.event_uuid)).event_status, "suspended");
  const upload = await app.inject({ method: "POST", url: `/file/guest-upload/${event.event_id}` });
  assert.equal(upload.statusCode, 403);
  const wall = await app.inject({ method: "GET", url: `/events/guest/${event.event_id}` });
  assert.equal(wall.statusCode, 200);
  await app.close();
});

test("the daily job deletes the event and its media 7 days after the end date", async () => {
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store });
  const event = await createEvent(app);
  const key = `loopd/accounts/${ownerId}/events/${event.event_uuid}/photo`;
  await store.put(key, Buffer.from("photo"), "image/jpeg");
  await pool.query(
    `insert into user_asset (id, account_id, event_uuid, event_id, content_type, mime_type, bytes, object_key)
     values ($1, $2, $3, $4, 'photo', 'image/jpeg', 5, $5)`,
    ["c2222222-2222-4222-8222-222222222222", ownerId, event.event_uuid, event.event_id, key],
  );
  await pool.query(`update event set event_end_at = now() - interval '8 days' where event_uuid = $1`, [
    event.event_uuid,
  ]);
  const result = await runEventDuration({ pool, objectStore: store });
  assert.equal(result.deleted, 1);
  const left = await pool.query(`select 1 from event where event_uuid = $1`, [event.event_uuid]);
  assert.equal(left.rowCount, 0);
  assert.equal(await store.get(key), null);
  const wall = await app.inject({ method: "GET", url: `/events/guest/${event.event_id}` });
  assert.equal(wall.statusCode, 404);
  await app.close();
});

test("a time add-on extends the end date and reopens a suspended event", async () => {
  const sessions: Session[] = [];
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store, stripe: mockStripe(sessions) });
  const event = await createEvent(app);
  const before = await load(event.event_uuid);
  const checkout = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/time-addon/checkout`,
    headers: { cookie: cookie(ownerId) },
  });
  assert.equal(checkout.statusCode, 200);
  assert.equal(checkout.json().amount_pence, timeAddonUnitAmountPenceInclusive("free"));
  assert.equal(checkout.json().days, 14);
  assert.equal(await paid(app, sessions[0]!), 200);
  const extended = await load(event.event_uuid);
  assert.equal(
    new Date(extended.event_end_at).getTime() - new Date(before.event_end_at).getTime(),
    14 * dayMs,
  );
  assert.equal(extended.event_status, "active");

  await pool.query(
    `update event set event_status = 'suspended', event_end_at = now() - interval '1 day' where event_uuid = $1`,
    [event.event_uuid],
  );
  const again = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/time-addon/checkout`,
    headers: { cookie: cookie(ownerId) },
  });
  assert.equal(again.statusCode, 200);
  assert.equal(await paid(app, sessions[1]!), 200);
  const reopened = await load(event.event_uuid);
  assert.equal(reopened.event_status, "active");
  const expected = addUtcDays(new Date(), 14).getTime();
  assert.ok(Math.abs(new Date(reopened.event_end_at).getTime() - expected) < 60_000);

  await pool.query(`update event set event_level = 'pro' where event_uuid = $1`, [event.event_uuid]);
  const pro = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/time-addon/checkout`,
    headers: { cookie: cookie(ownerId) },
  });
  assert.equal(pro.statusCode, 200);
  assert.equal(pro.json().amount_pence, timeAddonUnitAmountPenceInclusive("pro"));
  assert.equal(pro.json().days, 30);
  const proBefore = await load(event.event_uuid);
  assert.equal(await paid(app, sessions[2]!), 200);
  const proAfter = await load(event.event_uuid);
  assert.equal(
    new Date(proAfter.event_end_at).getTime() - new Date(proBefore.event_end_at).getTime(),
    30 * dayMs,
  );

  await pool.query(
    `update event set event_status = 'cancelled', event_closed_at = now() where event_uuid = $1`,
    [event.event_uuid],
  );
  const blocked = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/time-addon/checkout`,
    headers: { cookie: cookie(ownerId) },
  });
  assert.equal(blocked.statusCode, 409);
  assert.equal(blocked.json().error, "event_cancelled");
  await app.close();
});

type Session = { id: string; metadata: Record<string, string> };

async function createEvent(app: Awaited<ReturnType<typeof createServer>>) {
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: cookie(ownerId) },
    payload: { event_name: "Party" },
  });
  assert.equal(created.statusCode, 201);
  return created.json() as { event_id: string; event_uuid: string };
}

async function load(eventUuid: string) {
  const row = await pool.query<{
    event_level: string;
    event_status: string;
    event_start_at: Date;
    event_end_at: Date;
  }>(
    `select event_level, event_status, event_start_at, event_end_at from event where event_uuid = $1`,
    [eventUuid],
  );
  const found = row.rows[0];
  assert.ok(found);
  return found;
}

async function paid(app: Awaited<ReturnType<typeof createServer>>, session: Session) {
  const response = await app.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers: { "content-type": "application/json", "stripe-signature": "sig_test" },
    payload: JSON.stringify({
      id: `evt_${session.id}`,
      type: "checkout.session.completed",
      data: { object: { id: session.id, payment_status: "paid", metadata: session.metadata } },
    }),
  });
  return response.statusCode;
}

function cookie(accountId: string): string {
  return `loopd_account=${signSession(accountId, sessionSecret)}`;
}

function mockStripe(sessions: Session[]): StripeBilling {
  return {
    async ensureCustomer(input) {
      return { id: input.existingCustomerId ?? "cus" };
    },
    async createCheckoutSession(input) {
      const id = `cs_${sessions.length + 1}`;
      sessions.push({ id, metadata: { ...input.metadata } });
      return { id, url: `https://checkout.stripe.test/${id}` };
    },
    async createBillingPortalSession() {
      return { url: "https://billing.stripe.test" };
    },
    async updateSubscriptionPrice(input) {
      return { subscriptionId: input.subscriptionId, priceId: "price" };
    },
    async refundSubscriptionCredit() {
      return { refundId: "re" };
    },
    async cancelSubscription() {},
    async cancelSubscriptionAtPeriodEnd() {},
    constructWebhookEvent(rawBody, signature) {
      assert.equal(signature, "sig_test");
      return JSON.parse(typeof rawBody === "string" ? rawBody : rawBody.toString("utf8"));
    },
  };
}
