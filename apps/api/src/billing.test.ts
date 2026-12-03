import assert from "node:assert/strict";
import test from "node:test";
import { planUnitAmountPenceInclusive } from "@loopd/domain";
import { createServer } from "./server";
import { applyCheckoutCompleted, type StripeBilling } from "./billing";
import { createPool, migrate } from "./db";
import { createMemoryStore } from "./objects";
import { runRetention } from "./retention";
import { signSession } from "./session";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd";
const pool = createPool(databaseUrl);
const sessionSecret = "test-session-billing";
const ownerId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table event_plan_checkout, event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
  await pool.query(`insert into account (id, account_name) values ($1, 'Owner'), ($2, 'Other')`, [
    ownerId,
    otherId,
  ]);
});

test.after(async () => {
  await pool.end();
});

test("owner checkout creates a Stripe session and webhook upgrades the event", async () => {
  const sessions: Array<{ id: string; metadata: Record<string, string> }> = [];
  const stripe: StripeBilling = {
    async createCheckoutSession(input) {
      const id = `cs_test_${sessions.length + 1}`;
      sessions.push({
        id,
        metadata: {
          event_uuid: input.eventUuid,
          event_id: input.eventId,
          account_id: input.accountId,
          target_level: input.targetLevel,
        },
      });
      return { id, url: `https://checkout.stripe.test/${id}` };
    },
    constructWebhookEvent(rawBody, signature) {
      assert.equal(signature, "sig_test");
      const parsed = JSON.parse(typeof rawBody === "string" ? rawBody : rawBody.toString("utf8")) as {
        id: string;
        type: string;
        data: { object: Record<string, unknown> };
      };
      return parsed;
    },
  };

  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe,
    webUrl: "http://127.0.0.1:3000",
  });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Wedding" },
  });
  assert.equal(created.statusCode, 201);
  const event = created.json() as { event_id: string; event_uuid: string; event_level: string };
  assert.equal(event.event_level, "free");

  const checkout = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: owner },
    payload: { plan: "plus" },
  });
  assert.equal(checkout.statusCode, 200);
  assert.equal(checkout.json().plan, "plus");
  assert.equal(checkout.json().amount_pence, planUnitAmountPenceInclusive("plus"));
  assert.match(checkout.json().checkout_url, /^https:\/\/checkout\.stripe\.test\//);

  const forbidden = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: cookie(otherId) },
    payload: { plan: "plus" },
  });
  assert.equal(forbidden.statusCode, 403);

  const session = sessions[0];
  const webhookBody = JSON.stringify({
    id: "evt_1",
    type: "checkout.session.completed",
    data: {
      object: {
        id: session.id,
        payment_status: "paid",
        metadata: session.metadata,
      },
    },
  });
  const webhook = await app.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers: { "content-type": "application/json", "stripe-signature": "sig_test" },
    payload: webhookBody,
  });
  assert.equal(webhook.statusCode, 200);

  const after = await pool.query<{ event_level: string }>(
    `select event_level from event where event_uuid = $1`,
    [event.event_uuid],
  );
  assert.equal(after.rows[0]?.event_level, "plus");

  const replay = await applyCheckoutCompleted(pool, {
    id: session.id,
    payment_status: "paid",
    metadata: session.metadata,
  });
  assert.equal(replay, "ignored");

  const unpaid = await applyCheckoutCompleted(pool, {
    id: "cs_unpaid",
    payment_status: "unpaid",
    metadata: session.metadata,
  });
  assert.equal(unpaid, "ignored");

  await app.close();
});

test("expired checkout does not change event_level", async () => {
  const stripe: StripeBilling = {
    async createCheckoutSession() {
      return { id: "cs_expire", url: "https://checkout.stripe.test/cs_expire" };
    },
    constructWebhookEvent(rawBody) {
      return JSON.parse(typeof rawBody === "string" ? rawBody : rawBody.toString("utf8"));
    },
  };
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe,
    webUrl: "http://127.0.0.1:3000",
  });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Party" },
  });
  const event = created.json() as { event_id: string; event_uuid: string };
  await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/checkout`,
    headers: { cookie: owner },
    payload: { plan: "pro" },
  });

  const expired = await app.inject({
    method: "POST",
    url: "/webhooks/stripe",
    headers: { "content-type": "application/json", "stripe-signature": "sig" },
    payload: JSON.stringify({
      id: "evt_exp",
      type: "checkout.session.expired",
      data: { object: { id: "cs_expire" } },
    }),
  });
  assert.equal(expired.statusCode, 200);
  const level = await pool.query<{ event_level: string; status: string }>(
    `select e.event_level, c.status
     from event e
     join event_plan_checkout c on c.event_uuid = e.event_uuid
     where e.event_uuid = $1`,
    [event.event_uuid],
  );
  assert.equal(level.rows[0]?.event_level, "free");
  assert.equal(level.rows[0]?.status, "expired");
  await app.close();
});

test("retention purges soft-deleted assets and abandoned video sources", async () => {
  const store = createMemoryStore();
  const eventUuid = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name)
     values ($1, $2, 'abcd1234', 'Cleanup')`,
    [eventUuid, ownerId],
  );
  const softId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const tempId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
  await store.put("soft-key", Buffer.from("soft"), "image/jpeg");
  await store.put("temp-source", Buffer.from("video"), "video/mp4");
  await pool.query(
    `insert into user_asset (
       id, account_id, event_uuid, event_id, filename, content_type, mime_type, bytes, object_key, deleted, updated_at
     ) values ($1, $2, $3, 'abcd1234', 'a.jpg', 'photo', 'image/jpeg', 4, 'soft-key', 1, now() - interval '8 days')`,
    [softId, ownerId, eventUuid],
  );
  await pool.query(
    `insert into user_asset (
       id, account_id, event_uuid, event_id, filename, content_type, mime_type, bytes, source_key, deleted, updated_at
     ) values ($1, $2, $3, 'abcd1234', 'b.mp4', 'video', 'video/mp4', 5, 'temp-source', 0, now() - interval '2 days')`,
    [tempId, ownerId, eventUuid],
  );

  const result = await runRetention({
    pool,
    objectStore: store,
    softDeleteTtlMs: 7 * 24 * 60 * 60 * 1000,
    tempUploadTtlMs: 24 * 60 * 60 * 1000,
  });
  assert.equal(result.purgedAssets, 1);
  assert.equal(result.clearedTempSources, 1);
  assert.equal(await store.get("soft-key"), null);
  assert.equal(await store.get("temp-source"), null);
  const left = await pool.query(`select count(*)::int as count from user_asset where event_uuid = $1`, [
    eventUuid,
  ]);
  assert.equal(left.rows[0].count, 0);
});

function cookie(accountId: string): string {
  return `loopd_account=${signSession(accountId, sessionSecret)}`;
}
