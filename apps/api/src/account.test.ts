import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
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

function cookie(accountId: string): string {
  return `loopd_account=${signSession(accountId, sessionSecret)}`;
}
