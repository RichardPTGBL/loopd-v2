import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import type { StripeBilling } from "./billing";
import { createServer } from "./server";
import { createPool, migrate } from "./db";
import { createMemoryStore } from "./objects";
import { signSession } from "./session";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd";
const pool = createPool(databaseUrl);
const sessionSecret = "test-session";
const ownerId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const agencyId = "22222222-2222-4222-8222-222222222222";

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
  await pool.query(`insert into account (id, account_name, given_name, family_name) values ($1, 'Owner', 'Ow', 'Ner')`, [
    ownerId,
  ]);
  await pool.query(
    `insert into account (id, account_name, kind, bundle_size, given_name, family_name)
     values ($1, 'Agency', 'agency', 5, 'Ag', 'Ency')`,
    [agencyId],
  );
});

test.after(async () => {
  await pool.end();
});

test("a member updates profile, uploads an avatar, and signs out", async () => {
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store });
  const owner = cookie(ownerId);
  const profile = await app.inject({
    method: "PUT",
    url: "/users/profile",
    headers: { cookie: owner },
    payload: { given_name: "Alex", family_name: "River", locale: "de" },
  });
  assert.equal(profile.statusCode, 200);
  assert.equal(profile.json().given_name, "Alex");
  assert.equal(profile.json().locale, "de");
  assert.equal(profile.json().account_name, "Alex River");

  const photo = await sharp({
    create: { width: 64, height: 64, channels: 3, background: { r: 10, g: 20, b: 30 } },
  })
    .jpeg()
    .toBuffer();
  const avatar = await app.inject({
    method: "POST",
    url: "/account/avatar",
    headers: { cookie: owner, "content-type": "multipart/form-data; boundary=loopd" },
    payload: Buffer.concat([
      Buffer.from(
        `--loopd\r\nContent-Disposition: form-data; name="file"; filename="avatar.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
      ),
      photo,
      Buffer.from("\r\n--loopd--\r\n"),
    ]),
  });
  assert.equal(avatar.statusCode, 201);
  const fetched = await app.inject({ method: "GET", url: "/account/avatar", headers: { cookie: owner } });
  assert.equal(fetched.statusCode, 200);

  const signedOut = await app.inject({
    method: "POST",
    url: "/session/sign-out",
    headers: { cookie: owner },
  });
  assert.equal(signedOut.statusCode, 204);
  assert.match(String(signedOut.headers["set-cookie"] ?? ""), /Max-Age=0/);
  const after = await app.inject({ method: "GET", url: "/account" });
  assert.equal(after.statusCode, 401);
  await app.close();
});

test("a member saves a theme and it comes back on the account", async () => {
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore() });
  const owner = cookie(ownerId);
  const before = await app.inject({ method: "GET", url: "/account", headers: { cookie: owner } });
  assert.equal(before.json().theme, null);
  const saved = await app.inject({ method: "PUT", url: "/users/theme", headers: { cookie: owner }, payload: { theme: "dark" } });
  assert.equal(saved.statusCode, 200);
  const after = await app.inject({ method: "GET", url: "/account", headers: { cookie: owner } });
  assert.equal(after.json().theme, "dark");
  const bad = await app.inject({ method: "PUT", url: "/users/theme", headers: { cookie: owner }, payload: { theme: "blue" } });
  assert.equal(bad.statusCode, 400);
  await app.close();
});

test("a suspended owner can sign out and cannot list events", async () => {
  await pool.query(`update account set suspended = true where id = $1`, [ownerId]);
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore() });
  const owner = cookie(ownerId);
  const events = await app.inject({ method: "GET", url: "/events", headers: { cookie: owner } });
  assert.equal(events.statusCode, 403);
  assert.equal(events.json().error, "account_suspended");
  const signedOut = await app.inject({
    method: "POST",
    url: "/session/sign-out",
    headers: { cookie: owner },
  });
  assert.equal(signedOut.statusCode, 204);
  await app.close();
});

test("a member deletes their account and owned event objects are removed", async () => {
  const store = createMemoryStore();
  const eventUuid = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const assetId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const objectKey = `loopd/accounts/${ownerId}/events/${eventUuid}/${assetId}`;
  const thumbKey = `${objectKey}-thumb.jpg`;
  const avatar = `loopd/accounts/${ownerId}/profile/avatar`;
  await store.put(objectKey, Buffer.from("photo"), "image/jpeg");
  await store.put(thumbKey, Buffer.from("thumb"), "image/jpeg");
  await store.put(avatar, Buffer.from("avatar"), "image/jpeg");
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name)
     values ($1, $2, 'delacct1', 'Delete me')`,
    [eventUuid, ownerId],
  );
  await pool.query(
    `insert into user_asset (
       id, account_id, event_uuid, event_id, filename, content_type, mime_type, bytes,
       object_key, thumbnail_key
     ) values ($1, $2, $3, 'delacct1', 'a.jpg', 'photo', 'image/jpeg', 5, $4, $5)`,
    [assetId, ownerId, eventUuid, objectKey, thumbKey],
  );
  await pool.query(`update account set avatar_key = $2 where id = $1`, [ownerId, avatar]);
  await pool.query(
    `insert into auth_user (id, name, email, "emailVerified", "createdAt", "updatedAt")
     values ($1, 'Owner', 'owner-delete@example.com', true, now(), now())`,
    [ownerId],
  );
  await pool.query(
    `insert into auth_session (
       id, "expiresAt", token, "createdAt", "updatedAt", "userId", "activeAccountId"
     ) values ('sess-del', now() + interval '1 day', 'tok-del', now(), now(), $1, $1)`,
    [ownerId],
  );

  const app = await createServer({ pool, sessionSecret, objectStore: store });
  const owner = cookie(ownerId);
  const deleted = await app.inject({
    method: "DELETE",
    url: "/users",
    headers: { cookie: owner },
  });
  assert.equal(deleted.statusCode, 204);
  assert.match(String(deleted.headers["set-cookie"] ?? ""), /Max-Age=0/);

  const account = await pool.query<{ closed_at: Date | null; email: string | null }>(
    `select closed_at, email from account where id = $1`,
    [ownerId],
  );
  assert.ok(account.rows[0]?.closed_at);
  assert.equal(account.rows[0]?.email, null);
  const events = await pool.query(`select count(*)::int as count from event where owner_uuid = $1`, [
    ownerId,
  ]);
  assert.equal(events.rows[0].count, 0);
  const assets = await pool.query(`select count(*)::int as count from user_asset where account_id = $1`, [
    ownerId,
  ]);
  assert.equal(assets.rows[0].count, 0);
  assert.equal(await store.get(objectKey), null);
  assert.equal(await store.get(thumbKey), null);
  assert.equal(await store.get(avatar), null);
  const authUser = await pool.query(`select count(*)::int as count from auth_user where id = $1`, [
    ownerId,
  ]);
  assert.equal(authUser.rows[0].count, 0);
  const after = await app.inject({ method: "GET", url: "/account", headers: { cookie: owner } });
  assert.equal(after.statusCode, 403);
  await app.close();
});

test("DELETE /users requires a member session", async () => {
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore() });
  const missing = await app.inject({ method: "DELETE", url: "/users" });
  assert.equal(missing.statusCode, 401);
  await app.close();
});

test("an agency creates sub-accounts up to the bundle and can suspend, restore, and close", async () => {
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore() });
  const agency = cookie(agencyId);
  for (let index = 0; index < 5; index += 1) {
    const created = await app.inject({
      method: "POST",
      url: "/account/sub-accounts",
      headers: { cookie: agency },
      payload: { account_name: `Studio ${index + 1}` },
    });
    assert.equal(created.statusCode, 201);
  }
  const full = await app.inject({
    method: "POST",
    url: "/account/sub-accounts",
    headers: { cookie: agency },
    payload: { account_name: "Overflow" },
  });
  assert.equal(full.statusCode, 400);
  assert.equal(full.json().error, "bundle_full");

  const listed = await app.inject({
    method: "GET",
    url: "/account/sub-accounts",
    headers: { cookie: agency },
  });
  assert.equal(listed.statusCode, 200);
  assert.equal(listed.json().used, 5);
  const firstId = listed.json().items[0].id as string;

  const suspended = await app.inject({
    method: "POST",
    url: `/account/sub-accounts/${firstId}/suspend`,
    headers: { cookie: agency },
  });
  assert.equal(suspended.statusCode, 200);
  assert.equal(suspended.json().suspended, true);
  const stillUsed = await app.inject({
    method: "GET",
    url: "/account/sub-accounts",
    headers: { cookie: agency },
  });
  assert.equal(stillUsed.json().used, 5);

  const restored = await app.inject({
    method: "POST",
    url: `/account/sub-accounts/${firstId}/restore`,
    headers: { cookie: agency },
  });
  assert.equal(restored.json().suspended, false);

  const closed = await app.inject({
    method: "POST",
    url: `/account/sub-accounts/${firstId}/close`,
    headers: { cookie: agency },
  });
  assert.equal(closed.statusCode, 204);
  const afterClose = await app.inject({
    method: "GET",
    url: "/account/sub-accounts",
    headers: { cookie: agency },
  });
  assert.equal(afterClose.json().used, 4);

  const again = await app.inject({
    method: "POST",
    url: "/account/sub-accounts",
    headers: { cookie: agency },
    payload: { account_name: "Replacement" },
  });
  assert.equal(again.statusCode, 201);

  const owner = cookie(ownerId);
  const denied = await app.inject({
    method: "GET",
    url: "/account/sub-accounts",
    headers: { cookie: owner },
  });
  assert.equal(denied.statusCode, 403);
  await app.close();
});

test("an agency suspends itself, cascades open sub-accounts, and restores only that cascade", async () => {
  const openId = "33333333-3333-4333-8333-333333333333";
  const heldId = "44444444-4444-4444-8444-444444444444";
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id)
     values ($1, 'Open client', 'owner', $3), ($2, 'Held client', 'owner', $3)`,
    [openId, heldId, agencyId],
  );
  await pool.query(`update account set suspended = true where id = $1`, [heldId]);
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore() });
  const agency = cookie(agencyId);

  const suspended = await app.inject({
    method: "POST",
    url: "/account/suspend",
    headers: { cookie: agency },
  });
  assert.equal(suspended.statusCode, 200);
  assert.equal(suspended.json().suspension_reason, "voluntary");

  const rows = await pool.query<{ id: string; suspended: boolean; suspension_reason: string | null }>(
    `select id, suspended, suspension_reason from account where id = any($1::uuid[])`,
    [[openId, heldId]],
  );
  const open = rows.rows.find((row) => row.id === openId);
  const held = rows.rows.find((row) => row.id === heldId);
  assert.equal(open?.suspended, true);
  assert.equal(open?.suspension_reason, "parent");
  assert.equal(held?.suspended, true);
  assert.equal(held?.suspension_reason, null);

  const ownerDenied = await app.inject({
    method: "POST",
    url: "/account/suspend",
    headers: { cookie: cookie(ownerId) },
  });
  assert.equal(ownerDenied.statusCode, 403);

  const account = await app.inject({
    method: "GET",
    url: "/account",
    headers: { cookie: agency },
  });
  assert.equal(account.statusCode, 200);
  assert.equal(account.json().suspension_reason, "voluntary");

  const events = await app.inject({
    method: "GET",
    url: "/account/sub-accounts",
    headers: { cookie: agency },
  });
  assert.equal(events.statusCode, 403);

  const restored = await app.inject({
    method: "POST",
    url: "/account/restore",
    headers: { cookie: agency },
  });
  assert.equal(restored.statusCode, 200);
  assert.equal(restored.json().suspended, false);

  const after = await pool.query<{ id: string; suspended: boolean; suspension_reason: string | null }>(
    `select id, suspended, suspension_reason from account where id = any($1::uuid[])`,
    [[openId, heldId]],
  );
  const openAfter = after.rows.find((row) => row.id === openId);
  const heldAfter = after.rows.find((row) => row.id === heldId);
  assert.equal(openAfter?.suspended, false);
  assert.equal(openAfter?.suspension_reason, null);
  assert.equal(heldAfter?.suspended, true);
  assert.equal(heldAfter?.suspension_reason, null);
  await app.close();
});

test("closing an agency releases sub-accounts and cancels Stripe at period end", async () => {
  const openId = "55555555-5555-4555-8555-555555555555";
  const heldId = "66666666-6666-4666-8666-666666666666";
  const cascadedId = "99999999-9999-4999-8999-999999999999";
  const closedId = "77777777-7777-4777-8777-777777777777";
  const eventId = "88888888-8888-4888-8888-888888888888";
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id, suspended, suspension_reason)
     values ($1, 'Open', 'owner', $5, false, null),
            ($2, 'Held', 'owner', $5, true, null),
            ($3, 'Cascaded', 'owner', $5, true, 'parent'),
            ($4, 'Gone', 'owner', $5, true, null)`,
    [openId, heldId, cascadedId, closedId, agencyId],
  );
  await pool.query(`update account set closed_at = now() where id = $1`, [closedId]);
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name)
     values ($1, $2, 'keepme01', 'Kept')`,
    [eventId, openId],
  );
  await pool.query(`update account set stripe_subscription_id = 'sub_agency' where id = $1`, [
    agencyId,
  ]);
  const failing = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe: periodEndStripe(async () => {
      throw new Error("stripe down");
    }),
  });
  const blocked = await failing.inject({
    method: "POST",
    url: "/account/close",
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(blocked.statusCode, 502);
  await failing.close();
  const stillOpen = await pool.query<{ closed_at: Date | null }>(
    `select closed_at from account where id = $1`,
    [agencyId],
  );
  assert.equal(stillOpen.rows[0]?.closed_at, null);

  const cancelled: string[] = [];
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe: periodEndStripe(async (id) => {
      cancelled.push(id);
    }),
  });
  const closed = await app.inject({
    method: "POST",
    url: "/account/close",
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(closed.statusCode, 204);
  assert.deepEqual(cancelled, ["sub_agency"]);
  const rows = await pool.query<{
    id: string;
    parent_account_id: string | null;
    suspended: boolean;
    closed_at: Date | null;
  }>(
    `select id, parent_account_id, suspended, closed_at from account where id = any($1::uuid[])`,
    [[agencyId, openId, heldId, cascadedId, closedId]],
  );
  const byId = new Map(rows.rows.map((row) => [row.id, row]));
  assert.ok(byId.get(agencyId)?.closed_at);
  assert.equal(byId.get(openId)?.parent_account_id, null);
  assert.equal(byId.get(openId)?.suspended, false);
  assert.equal(byId.get(heldId)?.parent_account_id, null);
  assert.equal(byId.get(heldId)?.suspended, true);
  assert.equal(byId.get(cascadedId)?.parent_account_id, null);
  assert.equal(byId.get(cascadedId)?.suspended, false);
  assert.equal(byId.get(closedId)?.parent_account_id, null);
  assert.ok(byId.get(closedId)?.closed_at);
  const event = await pool.query<{ owner_uuid: string }>(
    `select owner_uuid from event where event_uuid = $1`,
    [eventId],
  );
  assert.equal(event.rows[0]?.owner_uuid, openId);
  const gone = await app.inject({
    method: "GET",
    url: "/account",
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(gone.statusCode, 403);
  assert.equal(gone.json().error, "account_closed");
  await app.close();
});

test("closing an agency after the open period leaves suspended sub-accounts suspended", async () => {
  const openId = "55555555-5555-4555-8555-555555555556";
  const heldId = "66666666-6666-4666-8666-666666666667";
  const cascadedId = "99999999-9999-4999-8999-999999999998";
  await pool.query(
    `update account set bundle_period_end = now() - interval '1 day' where id = $1`,
    [agencyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id, suspended, suspension_reason)
     values ($1, 'Open', 'owner', $4, false, null),
            ($2, 'Held', 'owner', $4, true, null),
            ($3, 'Cascaded', 'owner', $4, true, 'parent')`,
    [openId, heldId, cascadedId, agencyId],
  );
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe: null,
  });
  const closed = await app.inject({
    method: "POST",
    url: "/account/close",
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(closed.statusCode, 204);
  const rows = await pool.query<{ id: string; suspended: boolean; parent_account_id: string | null }>(
    `select id, suspended, parent_account_id from account where id = any($1::uuid[])`,
    [[openId, heldId, cascadedId]],
  );
  const byId = new Map(rows.rows.map((row) => [row.id, row]));
  assert.equal(byId.get(openId)?.parent_account_id, null);
  assert.equal(byId.get(openId)?.suspended, false);
  assert.equal(byId.get(heldId)?.suspended, true);
  assert.equal(byId.get(cascadedId)?.suspended, true);
  await app.close();
});

test("a staff admin lists failed payments and closes the agency", async () => {
  const subId = "44444444-4444-4444-8444-444444444444";
  await pool.query(
    `update account
     set billing_past_due_at = now(), suspended = true, suspension_reason = 'billing',
         stripe_subscription_id = 'sub_fail'
     where id = $1`,
    [agencyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id, suspended, suspension_reason)
     values ($1, 'Billed sub', 'owner', $2, true, 'parent')`,
    [subId, agencyId],
  );
  const cancelled: string[] = [];
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    stripe: periodEndStripe(async (id) => {
      cancelled.push(id);
    }),
  });
  const denied = await app.inject({
    method: "GET",
    url: "/admin/failed-payments",
    headers: { cookie: cookie(ownerId) },
  });
  assert.equal(denied.statusCode, 403);
  await pool.query(`update account set role = 'admin' where id = $1`, [ownerId]);
  const listed = await app.inject({
    method: "GET",
    url: "/admin/failed-payments",
    headers: { cookie: cookie(ownerId) },
  });
  assert.equal(listed.statusCode, 200);
  assert.equal(listed.json().items[0].id, agencyId);
  const closed = await app.inject({
    method: "POST",
    url: `/admin/failed-payments/${agencyId}/close`,
    headers: { cookie: cookie(ownerId) },
  });
  assert.equal(closed.statusCode, 204);
  assert.deepEqual(cancelled, ["sub_fail"]);
  const agency = await pool.query<{ closed_at: Date | null }>(
    `select closed_at from account where id = $1`,
    [agencyId],
  );
  assert.ok(agency.rows[0]?.closed_at);
  const sub = await pool.query<{ suspended: boolean; parent_account_id: string | null }>(
    `select suspended, parent_account_id from account where id = $1`,
    [subId],
  );
  assert.equal(sub.rows[0]?.parent_account_id, null);
  assert.equal(sub.rows[0]?.suspended, true);
  const after = await app.inject({
    method: "GET",
    url: "/admin/failed-payments",
    headers: { cookie: cookie(ownerId) },
  });
  assert.equal(after.json().items.length, 0);
  await app.close();
});

function cookie(accountId: string): string {
  return `loopd_account=${signSession(accountId, sessionSecret)}`;
}

function periodEndStripe(
  cancelSubscriptionAtPeriodEnd: (subscriptionId: string) => Promise<void>,
): StripeBilling {
  return {
    async ensureCustomer(input) {
      return { id: input.existingCustomerId ?? "cus_test" };
    },
    async createCheckoutSession() {
      return { id: "cs_test", url: "https://checkout.stripe.test/cs_test" };
    },
    async createBillingPortalSession(input) {
      return { url: `https://billing.stripe.test/${input.customerId}` };
    },
    async updateSubscriptionPrice(input) {
      return { subscriptionId: input.subscriptionId, priceId: "price_test" };
    },
    async refundSubscriptionCredit() {
      return { refundId: "re_test" };
    },
    async cancelSubscription() {},
    cancelSubscriptionAtPeriodEnd,
    constructWebhookEvent() {
      return { id: "evt_test", type: "test", data: { object: {} } };
    },
  };
}
