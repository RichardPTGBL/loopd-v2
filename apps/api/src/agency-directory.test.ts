import assert from "node:assert/strict";
import test from "node:test";
import { createPool, migrate } from "./db";
import { createServer } from "./server";
import { signSession } from "./session";

const pool = createPool(process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd");
const sessionSecret = "test-session";
const agencyId = "11111111-1111-4111-8111-111111111111";
const subId = "22222222-2222-4222-8222-222222222222";
const otherAgencyId = "33333333-3333-4333-8333-333333333333";
const otherSubId = "44444444-4444-4444-8444-444444444444";
const standaloneId = "55555555-5555-4555-8555-555555555555";
const eventId = "66666666-6666-4666-8666-666666666666";
const otherEventId = "77777777-7777-4777-8777-777777777777";
const assetId = "88888888-8888-4888-8888-888888888888";

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table admin_invite, event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
  await pool.query(
    `insert into account (id, account_name, kind, bundle_size, bundle_interval, stripe_subscription_id)
     values ($1, 'Harbour Agency', 'agency', 5, 'annual', 'sub_harbour')`,
    [agencyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id)
     values ($1, 'Seat One', 'owner', $2)`,
    [subId, agencyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, bundle_size, bundle_interval)
     values ($1, 'Other Agency', 'agency', 10, 'monthly')`,
    [otherAgencyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind, parent_account_id)
     values ($1, 'Other Seat', 'owner', $2)`,
    [otherSubId, otherAgencyId],
  );
  await pool.query(
    `insert into account (id, account_name, kind) values ($1, 'Solo', 'owner')`,
    [standaloneId],
  );
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name, event_status, event_end_at)
     values
       ($1, $2, 'harbour1', 'Harbour wedding', 'active', '2026-12-20T00:00:00Z'),
       ($3, $4, 'other1', 'Other wedding', 'suspended', '2026-08-01T00:00:00Z')`,
    [eventId, subId, otherEventId, otherSubId],
  );
  await pool.query(
    `insert into user_asset (id, account_id, event_uuid, event_id, content_type, mime_type, bytes)
     values ($1, $2, $3, 'harbour1', 'photo', 'image/jpeg', 120)`,
    [assetId, subId, eventId],
  );
});

test.after(async () => {
  await pool.end();
});

test("an agency directory stays inside that agency and shows its own bundle price", async () => {
  const app = await createServer({ pool, sessionSecret, stripe: null });
  const listed = await app.inject({
    method: "GET",
    url: "/agency/directory",
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(listed.statusCode, 200);
  const body = listed.json();
  assert.equal(body.seats_used, 1);
  assert.equal(body.seats, 5);
  assert.equal(body.storage_bytes, "120");
  assert.equal(body.storage_cap_bytes, String(50_000_000_000));
  assert.equal(body.bundle_price_gbp, 400);
  assert.equal(body.billing_interval, "annual");
  const names = body.items.map((item: { account_name: string }) => item.account_name);
  assert.equal(names.includes("Harbour Agency"), true);
  assert.equal(names.includes("Seat One"), true);
  assert.equal(names.includes("Other Seat"), false);
  assert.equal(names.includes("Solo"), false);
  const event = body.items.find((item: { event_name: string | null }) => item.event_name === "Harbour wedding");
  assert.equal(event.event_status, "active");
  assert.equal(event.storage_bytes, "120");
  assert.ok(event.event_end_at);
  const searched = await app.inject({
    method: "GET",
    url: "/agency/directory?q=Other",
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(searched.json().items.length, 0);
  const suspended = await app.inject({
    method: "GET",
    url: "/agency/directory?status=suspended",
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(suspended.json().items.length, 0);
  const outsider = await app.inject({
    method: "GET",
    url: "/agency/directory",
    headers: { cookie: cookie(standaloneId) },
  });
  assert.equal(outsider.statusCode, 403);
  await app.close();
});

test("a direct open stays inside the agency", async () => {
  const app = await createServer({ pool, sessionSecret, stripe: null });
  const self = await app.inject({
    method: "GET",
    url: `/agency/accounts/${agencyId}`,
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(self.statusCode, 200);
  assert.equal(self.json().account.account_name, "Harbour Agency");
  const own = await app.inject({
    method: "GET",
    url: `/agency/accounts/${subId}`,
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(own.statusCode, 200);
  assert.equal(own.json().account.account_name, "Seat One");
  assert.equal(own.json().events[0].event_name, "Harbour wedding");
  assert.equal(own.json().events[0].storage_bytes, "120");
  const other = await app.inject({
    method: "GET",
    url: `/agency/accounts/${otherSubId}`,
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(other.statusCode, 404);
  const solo = await app.inject({
    method: "GET",
    url: `/agency/accounts/${standaloneId}`,
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(solo.statusCode, 404);
  const agency = await app.inject({
    method: "GET",
    url: `/agency/accounts/${otherAgencyId}`,
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(agency.statusCode, 404);
  await app.close();
});

test("sub-account suspend, restore, and close stay on that agency", async () => {
  const app = await createServer({ pool, sessionSecret, stripe: null });
  const suspended = await app.inject({
    method: "POST",
    url: `/account/sub-accounts/${subId}/suspend`,
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(suspended.statusCode, 200);
  assert.equal(suspended.json().suspended, true);
  const restored = await app.inject({
    method: "POST",
    url: `/account/sub-accounts/${subId}/restore`,
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(restored.statusCode, 200);
  assert.equal(restored.json().suspended, false);
  const rejected = await app.inject({
    method: "POST",
    url: `/account/sub-accounts/${subId}/suspend`,
    headers: { cookie: cookie(otherAgencyId) },
  });
  assert.equal(rejected.statusCode, 404);
  const closed = await app.inject({
    method: "POST",
    url: `/account/sub-accounts/${subId}/close`,
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(closed.statusCode, 204);
  const gone = await app.inject({
    method: "GET",
    url: `/agency/accounts/${subId}`,
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(gone.statusCode, 404);
  const listed = await app.inject({
    method: "GET",
    url: "/agency/directory",
    headers: { cookie: cookie(agencyId) },
  });
  assert.equal(
    listed.json().items.some((item: { account_name: string }) => item.account_name === "Seat One"),
    false,
  );
  await app.close();
});

function cookie(accountId: string): string {
  return `loopd_account=${signSession(accountId, sessionSecret)}`;
}
