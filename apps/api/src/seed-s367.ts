/**
 * Seeds a stable S-367 smoke fixture: OAuth client, verified member, event, photo bytes.
 * Usage: from repo root, `pnpm seed:s367` (Compose Postgres + MinIO recommended).
 */
import sharp from "sharp";
import { createAuth } from "./auth/create-auth";
import { createMemoryAuthMessaging } from "./auth/messaging";
import { createPool, migrate, seedOauthClient } from "./db";
import { createObjectStoreFromEnv, objectKey, thumbnailKey } from "./objects";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd";
const publicApiUrl = (process.env.PUBLIC_API_URL ?? "http://127.0.0.1:3001").replace(/\/$/, "");
const webUrl = (process.env.WEB_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const clientId = process.env.LOOPD_OAUTH_CLIENT_ID ?? "authory";
const clientSecret = process.env.LOOPD_OAUTH_CLIENT_SECRET ?? "local-dev-secret";
const redirectUris = (process.env.LOOPD_OAUTH_REDIRECT_URIS ?? `${webUrl}/imports/callback`)
  .split(",")
  .map((uri) => uri.trim())
  .filter(Boolean);

const smokeEmail = "sarah@example.com";
const smokePassword = "Password1!";
const smokeName = "Sarah Example";

const eventUuid = "550e8400-e29b-41d4-a716-446655440000";
const folderId = "33333333-3333-4333-8333-333333333333";
const photoId = "44444444-4444-4444-8444-444444444444";
const publicEventId = "wedding1";

const pool = createPool(databaseUrl);
const store = createObjectStoreFromEnv();
const messaging = createMemoryAuthMessaging();

await migrate(pool);
await seedOauthClient(pool, {
  clientId,
  clientSecret,
  redirectUris,
});

const auth = createAuth({
  pool,
  messaging,
  env: {
    betterAuthUrl: process.env.BETTER_AUTH_URL ?? publicApiUrl,
    webUrl,
  },
});

const existing = await pool.query<{ id: string }>(`select id from auth_user where email = $1`, [
  smokeEmail,
]);
let accountId = existing.rows[0]?.id;
if (!accountId) {
  const signedUp = await auth.api.signUpEmail({
    body: {
      email: smokeEmail,
      password: smokePassword,
      name: smokeName,
    },
  });
  accountId = signedUp.user.id;
  await pool.query(
    `insert into account (id, account_name, given_name, family_name, email)
     values ($1::uuid, $2, 'Sarah', 'Example', $3)
     on conflict (id) do update set
       account_name = excluded.account_name,
       email = excluded.email,
       updated_at = now()`,
    [accountId, smokeName, smokeEmail],
  );
}

await pool.query(`update auth_user set "emailVerified" = true where id = $1`, [accountId]);
await pool.query(
  `insert into account (id, account_name, given_name, family_name, email)
   values ($1::uuid, $2, 'Sarah', 'Example', $3)
   on conflict (id) do update set
     account_name = excluded.account_name,
     email = excluded.email,
     updated_at = now()`,
  [accountId, smokeName, smokeEmail],
);

await pool.query(
  `insert into event (event_uuid, owner_uuid, event_id, event_name, event_date)
   values ($1::uuid, $2::uuid, $3, 'Sarah & Tom wedding', '2026-06-14')
   on conflict (event_uuid) do update set
     event_name = excluded.event_name,
     owner_uuid = excluded.owner_uuid`,
  [eventUuid, accountId, publicEventId],
);
await pool.query(
  `insert into event_folder (id, event_uuid, name)
   values ($1::uuid, $2::uuid, 'Ceremony')
   on conflict (id) do update set name = excluded.name`,
  [folderId, eventUuid],
);

const photo = await sharp({
  create: { width: 64, height: 48, channels: 3, background: { r: 40, g: 90, b: 160 } },
})
  .jpeg()
  .toBuffer();
const thumb = await sharp(photo).resize(32, 24).jpeg().toBuffer();
const sourceObjectKey = objectKey(accountId, eventUuid, photoId);
const thumbObjectKey = thumbnailKey(accountId, eventUuid, photoId);
await store.put(sourceObjectKey, photo, "image/jpeg");
await store.put(thumbObjectKey, thumb, "image/jpeg");

await pool.query(
  `insert into user_asset (
     id, account_id, event_uuid, event_id, folder_id, filename, content_type, mime_type,
     bytes, width, height, object_key, thumbnail_key, asset_visible, deleted
   ) values (
     $1::uuid, $2::uuid, $3::uuid, $4, $5::uuid, 'DSC_0123.jpg', 'photo', 'image/jpeg',
     $6, 64, 48, $7, $8, 1, 0
   )
   on conflict (id) do update set
     object_key = excluded.object_key,
     thumbnail_key = excluded.thumbnail_key,
     bytes = excluded.bytes,
     deleted = 0,
     asset_visible = 1`,
  [photoId, accountId, eventUuid, publicEventId, folderId, photo.length, sourceObjectKey, thumbObjectKey],
);

console.log(
  JSON.stringify(
    {
      ok: true,
      loopd_api_url: publicApiUrl,
      client_id: clientId,
      redirect_uris: redirectUris,
      smoke_email: smokeEmail,
      smoke_password: smokePassword,
      account_id: accountId,
      event_uuid: eventUuid,
      event_id: publicEventId,
      photo_id: photoId,
      source_url: `${publicApiUrl}/v1/media/${photoId}/source`,
      thumbnail_url: `${publicApiUrl}/v1/media/${photoId}/thumbnail`,
      dry_run: "docs/work/S367-local-dry-run.md",
    },
    null,
    2,
  ),
);

await pool.end();
