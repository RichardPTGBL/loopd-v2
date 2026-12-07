import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { createServer } from "./server";
import { createPool, hashSecret, migrate, newToken } from "./db";
import { createMemoryStore, objectKey, thumbnailKey } from "./objects";
import { signSession } from "./session";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd";
const pool = createPool(databaseUrl);
const sessionSecret = "test-session";
const clientId = "authory-test";
const clientSecret = "test-secret";
const redirectUri = "http://127.0.0.1:3000/imports/callback";
const accountId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const otherAccountId = "11111111-1111-4111-8111-111111111111";
const eventId = "550e8400-e29b-41d4-a716-446655440000";
const otherEventId = "22222222-2222-4222-8222-222222222222";
const folderId = "33333333-3333-4333-8333-333333333333";
const photoId = "44444444-4444-4444-8444-444444444444";
const textId = "55555555-5555-4555-8555-555555555555";

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
  await pool.query(
    `insert into oauth_client (client_id, secret_hash, redirect_uris) values ($1, $2, $3)`,
    [clientId, hashSecret(clientSecret), [redirectUri]],
  );
  await pool.query(`insert into account (id, account_name) values ($1, $2), ($3, $4)`, [
    accountId,
    "Sarah",
    otherAccountId,
    "Other",
  ]);
  await pool.query(
    `insert into event (event_uuid, owner_uuid, event_id, event_name, event_date)
     values ($1, $2, 'wedding1', 'Sarah & Tom wedding', '2026-06-14'),
            ($3, $4, 'party001', 'Other party', '2026-07-01')`,
    [eventId, accountId, otherEventId, otherAccountId],
  );
  await pool.query(`insert into event_folder (id, event_uuid, name) values ($1, $2, 'Ceremony')`, [
    folderId,
    eventId,
  ]);
  await pool.query(
    `insert into user_asset (
       id, account_id, event_uuid, event_id, folder_id, filename, content_type, mime_type,
       bytes, width, height, taken_at, guest_name, created_at, object_key
     ) values
       ($1, $2, $3, 'wedding1', $4, 'DSC_0123.jpg', 'photo', 'image/jpeg', 4200000, 6000, 4000, $5, 'Alex', $5, $8),
       ($6, $2, $3, 'wedding1', null, null, 'text_post', 'text/plain', null, null, null, null, 'Sam', $7, $9)`,
    [
      photoId,
      accountId,
      eventId,
      folderId,
      new Date("2026-06-14T15:00:00.000Z"),
      textId,
      new Date("2026-06-14T16:00:00.000Z"),
      `loopd/accounts/${accountId}/events/${eventId}/${photoId}`,
      `loopd/accounts/${accountId}/events/${eventId}/${textId}`,
    ],
  );
});

test.after(async () => {
  await pool.end();
});

test("authorization code grant lists events and media, then revoke closes the grant", async () => {
  const app = await createServer({
    pool,
    sessionSecret,
    publicApiUrl: "http://127.0.0.1:3001",
  });
  const cookie = `loopd_account=${signSession(accountId, sessionSecret)}`;
  const query = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "media.read events.read",
    state: "csrf-state",
  });

  const consent = await app.inject({
    method: "GET",
    url: `/oauth/authorize?${query}`,
    headers: { cookie },
  });
  assert.equal(consent.statusCode, 200);
  assert.match(consent.body, /Sarah/);
  assert.match(consent.body, /events and media/);

  const approved = await app.inject({
    method: "GET",
    url: `/oauth/authorize?${query}&consent=1`,
    headers: { cookie },
  });
  assert.equal(approved.statusCode, 302);
  const location = new URL(approved.headers.location ?? "");
  assert.equal(location.origin + location.pathname, redirectUri);
  assert.equal(location.searchParams.get("state"), "csrf-state");
  const code = location.searchParams.get("code");
  assert.ok(code);

  const token = await app.inject({
    method: "POST",
    url: "/oauth/token",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: new URLSearchParams({
      grant_type: "authorization_code",
      code: code ?? "",
      redirect_uri: redirectUri,
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
  });
  assert.equal(token.statusCode, 200);
  const issued = token.json();
  assert.equal(issued.token_type, "Bearer");
  assert.equal(issued.expires_in, 86400);
  assert.equal(issued.loopd_account_id, accountId);
  assert.equal(issued.scope, "events.read media.read");

  const events = await app.inject({
    method: "GET",
    url: "/v1/events",
    headers: { authorization: `Bearer ${issued.access_token}` },
  });
  assert.equal(events.statusCode, 200);
  assert.deepEqual(events.json(), {
    items: [
      {
        event_id: eventId,
        name: "Sarah & Tom wedding",
        event_date: "2026-06-14",
        media_count: 2,
        folders: [{ name: "Ceremony", count: 1 }],
      },
    ],
  });

  const media = await app.inject({
    method: "GET",
    url: `/v1/events/${eventId}/media?folder=Ceremony`,
    headers: { authorization: `Bearer ${issued.access_token}` },
  });
  assert.equal(media.statusCode, 200);
  const page = media.json();
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].external_id, photoId);
  assert.equal(page.items[0].kind, "photo");
  assert.equal(page.items[0].thumbnail_url_requires_auth, false);
  assert.equal(page.items[0].source_url_requires_auth, true);
  assert.equal(page.next_cursor, null);

  const later = await app.inject({
    method: "GET",
    url: `/v1/events/${eventId}/media?added_since=2026-06-14T15:30:00.000Z&limit=1`,
    headers: { authorization: `Bearer ${issued.access_token}` },
  });
  assert.equal(later.statusCode, 200);
  assert.equal(later.json().items[0].kind, "text_post");

  const refresh = await app.inject({
    method: "POST",
    url: "/oauth/token",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: issued.refresh_token,
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
  });
  assert.equal(refresh.statusCode, 200);
  const refreshed = refresh.json();
  assert.notEqual(refreshed.refresh_token, issued.refresh_token);

  const revoked = await app.inject({
    method: "POST",
    url: "/oauth/revoke",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: new URLSearchParams({
      token: refreshed.access_token,
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
  });
  assert.equal(revoked.statusCode, 200);

  const closed = await app.inject({
    method: "GET",
    url: "/v1/events",
    headers: { authorization: `Bearer ${refreshed.access_token}` },
  });
  assert.equal(closed.statusCode, 401);
  await app.close();
});

test("authorize sends a browser with no session to Loopd sign-in", async () => {
  const app = await createServer({
    pool,
    sessionSecret,
    webUrl: "http://127.0.0.1:3000",
    publicApiUrl: "http://127.0.0.1:3001",
  });
  const missing = await app.inject({
    method: "GET",
    url: `/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=events.read%20media.read&state=s`,
  });
  assert.equal(missing.statusCode, 302);
  const location = String(missing.headers.location);
  const next = new URL(location).searchParams.get("next");
  assert.equal(new URL(location).origin, "http://127.0.0.1:3000");
  assert.equal(new URL(location).pathname, "/sign-in");
  assert.equal(next?.startsWith("http://127.0.0.1:3001/oauth/authorize?"), true);
  assert.match(next ?? "", /state=s/);

  const badRedirect = await app.inject({
    method: "GET",
    url: `/oauth/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent("https://evil.example/callback")}&scope=events.read%20media.read&state=s`,
    headers: { cookie: `loopd_account=${signSession(accountId, sessionSecret)}` },
  });
  assert.equal(badRedirect.statusCode, 400);
  await app.close();
});

test("a token without media.read cannot list media, and another account's event is hidden", async () => {
  const app = await createServer({ pool, sessionSecret });
  const access = newToken();
  const grantId = crypto.randomUUID();
  await pool.query(
    `insert into oauth_grant (id, client_id, account_id, refresh_hash, scope, expires_at)
     values ($1, $2, $3, $4, 'events.read', now() + interval '90 days')`,
    [grantId, clientId, accountId, hashSecret(newToken())],
  );
  await pool.query(
    `insert into oauth_access_token (token_hash, grant_id, expires_at)
     values ($1, $2, now() + interval '1 day')`,
    [hashSecret(access), grantId],
  );

  const media = await app.inject({
    method: "GET",
    url: `/v1/events/${eventId}/media`,
    headers: { authorization: `Bearer ${access}` },
  });
  assert.equal(media.statusCode, 403);

  const fullAccess = newToken();
  const fullGrantId = crypto.randomUUID();
  await pool.query(
    `insert into oauth_grant (id, client_id, account_id, refresh_hash, scope, expires_at)
     values ($1, $2, $3, $4, 'events.read media.read', now() + interval '90 days')`,
    [fullGrantId, clientId, accountId, hashSecret(newToken())],
  );
  await pool.query(
    `insert into oauth_access_token (token_hash, grant_id, expires_at)
     values ($1, $2, now() + interval '1 day')`,
    [hashSecret(fullAccess), fullGrantId],
  );
  const hidden = await app.inject({
    method: "GET",
    url: `/v1/events/${otherEventId}/media`,
    headers: { authorization: `Bearer ${fullAccess}` },
  });
  assert.equal(hidden.statusCode, 404);

  const source = await app.inject({ method: "GET", url: `/v1/media/${photoId}/source` });
  assert.equal(source.statusCode, 401);
  const stored = await app.inject({
    method: "GET",
    url: `/v1/media/${photoId}/source`,
    headers: { authorization: `Bearer ${access}` },
  });
  assert.equal(stored.statusCode, 404);
  assert.equal(stored.json().error, "not_stored");
  const thumb = await app.inject({ method: "GET", url: `/v1/media/${photoId}/thumbnail` });
  assert.equal(thumb.statusCode, 404);
  assert.equal(thumb.json().error, "not_stored");
  await app.close();
});

test("Bearer media.read returns source and thumbnail bytes when objects are stored", async () => {
  const store = createMemoryStore();
  const photo = await sharp({
    create: { width: 32, height: 24, channels: 3, background: { r: 10, g: 20, b: 30 } },
  })
    .jpeg()
    .toBuffer();
  const thumbBody = await sharp(photo).resize(16, 12).jpeg().toBuffer();
  const sourceObjectKey = objectKey(accountId, eventId, photoId);
  const thumbObjectKey = thumbnailKey(accountId, eventId, photoId);
  await store.put(sourceObjectKey, photo, "image/jpeg");
  await store.put(thumbObjectKey, thumbBody, "image/jpeg");
  await pool.query(`update user_asset set object_key = $2, thumbnail_key = $3 where id = $1`, [
    photoId,
    sourceObjectKey,
    thumbObjectKey,
  ]);

  const app = await createServer({
    pool,
    sessionSecret,
    publicApiUrl: "http://127.0.0.1:3001",
    objectStore: store,
  });
  const access = newToken();
  const grantId = crypto.randomUUID();
  await pool.query(
    `insert into oauth_grant (id, client_id, account_id, refresh_hash, scope, expires_at)
     values ($1, $2, $3, $4, 'events.read media.read', now() + interval '90 days')`,
    [grantId, clientId, accountId, hashSecret(newToken())],
  );
  await pool.query(
    `insert into oauth_access_token (token_hash, grant_id, expires_at)
     values ($1, $2, now() + interval '1 day')`,
    [hashSecret(access), grantId],
  );

  const source = await app.inject({
    method: "GET",
    url: `/v1/media/${photoId}/source`,
    headers: { authorization: `Bearer ${access}` },
  });
  assert.equal(source.statusCode, 200);
  assert.equal(source.headers["content-type"], "image/jpeg");
  assert.ok(Buffer.isBuffer(source.rawPayload) ? source.rawPayload.length > 0 : source.body.length > 0);

  const thumb = await app.inject({ method: "GET", url: `/v1/media/${photoId}/thumbnail` });
  assert.equal(thumb.statusCode, 200);
  assert.match(String(thumb.headers["content-type"]), /image\/jpeg/);
  await app.close();
});
