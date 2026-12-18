import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { planConfig } from "@loopd/domain";
import { createServer } from "./server";
import { createPool, migrate } from "./db";
import { createMemoryStore } from "./objects";
import { processThumbnail } from "./thumbnail";
import { processVideo } from "./video";
import { signSession } from "./session";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd";
const pool = createPool(databaseUrl);
const sessionSecret = "test-session";
const ownerId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const editorId = "11111111-1111-4111-8111-111111111111";

const tinyPlans = {
  free: { ...planConfig.free, itemCap: 1, storageBytes: 5_000_000 },
  plus: { ...planConfig.plus, photoMaxBytes: 8_000 },
  pro: planConfig.pro,
};

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table agency_bundle_checkout, event_addon_checkout, event_addon, event_plan_checkout, event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
  await pool.query(`insert into account (id, account_name) values ($1, 'Owner'), ($2, 'Editor')`, [
    ownerId,
    editorId,
  ]);
});

test.after(async () => {
  await pool.end();
});

test("owner creates an event and an editor cannot delete it", async () => {
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store, plans: tinyPlans });
  const owner = cookie(ownerId);
  const missing = await app.inject({ method: "POST", url: "/events", payload: { event_name: "Party" } });
  assert.equal(missing.statusCode, 401);
  assert.equal(missing.json().error, "no_authorization");

  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Party", event_date: "2026-06-14" },
  });
  assert.equal(created.statusCode, 201);
  const event = created.json();
  assert.match(event.event_id, /^[a-z0-9]{8}$/);
  assert.equal(event.event_level, "free");

  await pool.query(`insert into event_editor (event_uuid, account_id) values ($1, $2)`, [
    event.event_uuid,
    editorId,
  ]);
  const editor = cookie(editorId);
  const updated = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}`,
    headers: { cookie: editor },
    payload: { event_name: "Party night" },
  });
  assert.equal(updated.statusCode, 200);
  assert.equal(updated.json().event_name, "Party night");

  const denied = await app.inject({
    method: "DELETE",
    url: `/events/${event.event_id}`,
    headers: { cookie: editor },
  });
  assert.equal(denied.statusCode, 403);

  const listed = await app.inject({ method: "GET", url: "/events", headers: { cookie: editor } });
  assert.equal(listed.json().items.length, 1);
  assert.equal(listed.json().items[0].role, "editor");

  const removed = await app.inject({
    method: "DELETE",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
  });
  assert.equal(removed.statusCode, 204);
  await app.close();
});

test("a suspended account cannot create an event", async () => {
  await pool.query(`update account set suspended = true where id = $1`, [ownerId]);
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore(), plans: tinyPlans });
  const response = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: cookie(ownerId) },
    payload: { event_name: "Party" },
  });
  assert.equal(response.statusCode, 403);
  assert.equal(response.json().error, "account_suspended");
  await app.close();
});

test("upload stores a photo under the account prefix and rejects the cap", async () => {
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store, plans: tinyPlans });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Party" },
  });
  const event = created.json();
  const photo = await jpeg(64);
  const first = await upload(app, owner, event.event_id, photo);
  assert.equal(first.statusCode, 201);
  const saved = first.json();
  assert.equal(saved.object_key.startsWith(`loopd/accounts/${ownerId}/events/${event.event_uuid}/`), true);
  const stored = await store.get(saved.object_key);
  assert.ok(stored);
  const metadata = await sharp(stored.body).metadata();
  assert.equal(metadata.density, 96);
  const listed = await app.inject({
    method: "GET",
    url: `/file?event_id=${event.event_id}`,
    headers: { cookie: owner },
  });
  assert.equal(listed.statusCode, 200);
  assert.equal(listed.json().items[0].id, saved.id);
  assert.equal(listed.json().items[0].content_path, `/file/${saved.id}/bytes`);

  const second = await upload(app, owner, event.event_id, photo);
  assert.equal(second.statusCode, 400);
  assert.equal(second.json().error, "item_cap");
  const kept = await pool.query(
    `select count(*)::int as count from user_asset where event_uuid = $1 and deleted = 0`,
    [event.event_uuid],
  );
  assert.equal(kept.rows[0].count, 1);

  const removed = await app.inject({
    method: "DELETE",
    url: "/file",
    headers: { cookie: owner },
    payload: { ids: [saved.id] },
  });
  assert.deepEqual(removed.json().deleted, [saved.id]);
  // Soft-delete keeps the object until the retention worker purges it.
  assert.ok(await store.get(saved.object_key));

  const again = await upload(app, owner, event.event_id, photo);
  assert.equal(again.statusCode, 201);
  await app.close();
});

test("plus photos stay within the byte cap at 300 dpi and pro keeps the original", async () => {
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store, plans: tinyPlans });
  const owner = cookie(ownerId);
  const plus = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Plus" },
  });
  await pool.query(`update event set event_level = 'plus' where event_uuid = $1`, [plus.json().event_uuid]);
  const source = await jpeg(800, "loopd-exif");
  const uploaded = await upload(app, owner, plus.json().event_id, source);
  assert.equal(uploaded.statusCode, 201);
  const stored = await store.get(uploaded.json().object_key);
  assert.ok(stored);
  assert.equal(stored.body.length <= 8_000, true);
  const metadata = await sharp(stored.body).metadata();
  assert.equal(metadata.density, 300);
  assert.equal(stored.body.includes(Buffer.from("loopd-exif")), true);

  const pro = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Pro" },
  });
  await pool.query(`update event set event_level = 'pro' where event_uuid = $1`, [pro.json().event_uuid]);
  const original = await jpeg(40);
  const kept = await upload(app, owner, pro.json().event_id, original);
  assert.equal(kept.statusCode, 201);
  const proStored = await store.get(kept.json().object_key);
  assert.ok(proStored);
  assert.equal(proStored.body.equals(original), true);
  const note = await app.inject({
    method: "POST",
    url: "/file/upload",
    headers: { cookie: owner, "content-type": "application/json" },
    payload: { event_id: pro.json().event_id, kind: "text_post", text: "Hello" },
  });
  assert.equal(note.statusCode, 201);
  assert.equal(note.json().content_type, "text_post");
  await app.close();
});

test("an upload over the storage cap stores nothing", async () => {
  const store = createMemoryStore();
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: store,
    plans: { free: { ...planConfig.free, storageBytes: 1 } },
  });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Party" },
  });
  const response = await upload(app, owner, created.json().event_id, await jpeg(32));
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error, "storage_cap");
  const rows = await pool.query(`select count(*)::int as count from user_asset`);
  assert.equal(rows.rows[0].count, 0);
  await app.close();
});

test("a video is rejected while the event switch is off", async () => {
  const store = createMemoryStore();
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: store,
    plans: tinyPlans,
    enqueueVideo: async (assetId) => processVideo({ pool, objectStore: store }, assetId),
  });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Party" },
  });
  const response = await app.inject({
    method: "POST",
    url: "/file/upload",
    headers: {
      cookie: owner,
      "content-type": "multipart/form-data; boundary=loopd",
    },
    payload: formBody(created.json().event_id, Buffer.from("not-a-video"), "clip.mp4", "video/mp4"),
  });
  assert.equal(response.statusCode, 400);
  assert.equal(response.json().error, "video_not_allowed");
  await app.close();
});

test("a plus event stores a video through the processor", async () => {
  const store = createMemoryStore();
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: store,
    plans: tinyPlans,
    enqueueVideo: async (assetId) => processVideo({ pool, objectStore: store }, assetId),
  });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Reel" },
  });
  const event = created.json();
  await pool.query(`update event set event_level = 'plus', videos_allowed = true where event_uuid = $1`, [
    event.event_uuid,
  ]);
  const clip = Buffer.from("fake-video-bytes");
  const uploaded = await app.inject({
    method: "POST",
    url: "/file/upload",
    headers: {
      cookie: owner,
      "content-type": "multipart/form-data; boundary=loopd",
    },
    payload: formBody(event.event_id, clip, "clip.mp4", "video/mp4"),
  });
  assert.equal(uploaded.statusCode, 201);
  assert.equal(uploaded.json().content_type, "video");
  assert.equal(uploaded.json().status, "processing");
  const row = await pool.query<{ object_key: string | null; thumbnail_key: string | null; mime_type: string }>(
    `select object_key, thumbnail_key, mime_type from user_asset where id = $1`,
    [uploaded.json().id],
  );
  assert.equal(row.rows[0].mime_type, "video/mp4");
  assert.ok(row.rows[0].object_key);
  assert.ok(row.rows[0].thumbnail_key);
  assert.ok(await store.get(row.rows[0].object_key!));
  assert.ok(await store.get(row.rows[0].thumbnail_key!));
  await app.close();
});

test("deleting a folder leaves the photo on the event and the thumbnail route serves it", async () => {
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store, plans: tinyPlans });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Party" },
  });
  const event = created.json();
  const folder = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/folders`,
    headers: { cookie: owner },
    payload: { name: "Ceremony" },
  });
  assert.equal(folder.statusCode, 201);
  const renamed = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}/folders/${folder.json().id}`,
    headers: { cookie: owner },
    payload: { name: "Dinner" },
  });
  assert.equal(renamed.statusCode, 200);
  assert.equal(renamed.json().name, "Dinner");
  const duplicate = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/folders`,
    headers: { cookie: owner },
    payload: { name: "Dinner" },
  });
  assert.equal(duplicate.statusCode, 400);
  const photo = await upload(app, owner, event.event_id, await jpeg(32), folder.json().id);
  assert.equal(photo.statusCode, 201);
  const assetId = photo.json().id;

  await processThumbnail(pool, store, assetId);
  const before = await store.get(`${photo.json().object_key.replace(/\/[^/]+$/, "")}/${assetId}-thumb.jpg`);
  await processThumbnail(pool, store, assetId);
  const after = await store.get(`${photo.json().object_key.replace(/\/[^/]+$/, "")}/${assetId}-thumb.jpg`);
  assert.ok(before);
  assert.ok(after);
  assert.equal(before.body.equals(after.body), true);
  const count = await pool.query(`select count(*)::int as count from user_asset where event_uuid = $1`, [
    event.event_uuid,
  ]);
  assert.equal(count.rows[0].count, 1);

  const removed = await app.inject({
    method: "DELETE",
    url: `/events/${event.event_id}/folders/${folder.json().id}`,
    headers: { cookie: owner },
  });
  assert.equal(removed.statusCode, 204);
  const row = await pool.query(`select folder_id from user_asset where id = $1`, [assetId]);
  assert.equal(row.rows[0].folder_id, null);

  const client = await tokenFor(app, owner);
  const media = await app.inject({
    method: "GET",
    url: `/v1/events/${event.event_uuid}/media`,
    headers: { authorization: `Bearer ${client}` },
  });
  assert.equal(media.statusCode, 200);
  assert.equal(media.json().items[0].folder, null);
  const source = await app.inject({
    method: "GET",
    url: `/v1/media/${assetId}/source`,
    headers: { authorization: `Bearer ${client}` },
  });
  assert.equal(source.statusCode, 200);
  assert.equal(source.headers["content-type"], "image/jpeg");
  const thumb = await app.inject({ method: "GET", url: `/v1/media/${assetId}/thumbnail` });
  assert.equal(thumb.statusCode, 200);
  await app.close();
});

test("settings save general fields, reject a free plan change, and store an invite", async () => {
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore(), plans: tinyPlans });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Party", event_type: "Wedding" },
  });
  const event = created.json();
  const saved = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
    payload: { event_name: "Evening", locale: "de", image_seconds: 8 },
  });
  assert.equal(saved.statusCode, 200);
  assert.equal(saved.json().event_name, "Evening");
  assert.equal(saved.json().locale, "de");
  assert.equal(saved.json().image_seconds, 8);
  const blocked = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
    payload: { approval_needed: true },
  });
  assert.equal(blocked.statusCode, 403);
  assert.equal(blocked.json().plan, "pro");
  const branding = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
    payload: { remove_branding: true },
  });
  assert.equal(branding.statusCode, 403);
  assert.equal(branding.json().plan, "pro");
  const unchanged = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
    payload: { remove_branding: false },
  });
  assert.equal(unchanged.statusCode, 200);
  const invite = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/invites`,
    headers: { cookie: owner },
    payload: { email: "editor@example.com", phone: "+447700900000" },
  });
  assert.equal(invite.statusCode, 201);
  assert.equal(invite.json().delivery, "not_configured");
  assert.equal(invite.json().email_delivery, "not_configured");
  assert.equal(invite.json().sms_delivery, "not_configured");
  const audit = await app.inject({
    method: "GET",
    url: `/events/${event.event_id}/audit`,
    headers: { cookie: owner },
  });
  assert.equal(audit.json().items.length, 1);
  await app.close();
});

test("invite create delivers email and SMS, keeps the row on failure, and can resend or revoke", async () => {
  const emails: string[] = [];
  const texts: string[] = [];
  let failEmail = false;
  const app = await createServer({
    pool,
    sessionSecret,
    objectStore: createMemoryStore(),
    plans: tinyPlans,
    webUrl: "http://127.0.0.1:3000",
    inviteMailer: {
      async sendInviteEmail(message) {
        if (failEmail) {
          return { status: "failed", error: "resend_down" };
        }
        emails.push(message.email);
        return { status: "sent" };
      },
    },
    inviteSms: {
      async sendInviteSms(message) {
        texts.push(message.phone);
        return { status: "sent" };
      },
    },
  });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Harbour" },
  });
  const event = created.json();
  failEmail = true;
  const failed = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/invites`,
    headers: { cookie: owner },
    payload: { email: "editor@example.com", phone: "+447700900000" },
  });
  assert.equal(failed.statusCode, 201);
  assert.equal(failed.json().email_delivery, "failed");
  assert.equal(failed.json().sms_delivery, "sent");
  assert.equal(failed.json().delivery, "partial");
  const stored = await pool.query(`select count(*)::int as count from event_invite where id = $1`, [
    failed.json().id,
  ]);
  assert.equal(stored.rows[0].count, 1);

  failEmail = false;
  const resent = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/invites/${failed.json().id}/send`,
    headers: { cookie: owner },
  });
  assert.equal(resent.statusCode, 200);
  assert.equal(resent.json().email_delivery, "sent");
  assert.equal(resent.json().sms_delivery, "sent");
  assert.equal(emails.includes("editor@example.com"), true);
  assert.equal(texts.includes("+447700900000"), true);

  const revoked = await app.inject({
    method: "DELETE",
    url: `/events/${event.event_id}/invites/${failed.json().id}`,
    headers: { cookie: owner },
  });
  assert.equal(revoked.statusCode, 204);
  const again = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/invites/${failed.json().id}/send`,
    headers: { cookie: owner },
  });
  assert.equal(again.statusCode, 400);
  assert.equal(again.json().error, "invite_not_pending");
  await app.close();
});

test("a guest can sign in, upload a photo, and list it on the wall", async () => {
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store, plans: tinyPlans });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Harbour" },
  });
  const event = created.json();
  const guestEvent = await app.inject({ method: "GET", url: `/events/guest/${event.event_id}` });
  assert.equal(guestEvent.statusCode, 200);
  assert.equal(guestEvent.json().welcome_title, "Harbour");
  const signedIn = await app.inject({
    method: "POST",
    url: "/guest/signin",
    payload: { event_id: event.event_id, name: "Alex", email: "alex@example.com", consent: true },
  });
  assert.equal(signedIn.statusCode, 201);
  const photo = await jpeg(64);
  const guestId = signedIn.json().id as string;
  const payload = guestFormBody(guestId, photo);
  const uploaded = await app.inject({
    method: "POST",
    url: `/file/guest-upload/${event.event_id}`,
    headers: {
      "content-type": "multipart/form-data; boundary=loopd",
      "content-length": String(payload.length),
    },
    payload,
  });
  assert.equal(uploaded.statusCode, 201);
  const listed = await app.inject({ method: "GET", url: `/file/guest-list/${event.event_id}` });
  assert.equal(listed.statusCode, 200);
  assert.equal(listed.json().items.length, 1);
  assert.equal(listed.json().items[0].guest_name, "Alex");
  await app.close();
});

test("welcome screen updates and guest CSV downloads for the organiser", async () => {
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore(), plans: tinyPlans });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Harbour" },
  });
  const event = created.json();
  const welcome = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}/welcome-screen`,
    headers: { cookie: owner },
    payload: {
      welcome_title: "Welcome aboard",
      welcome_description: "Share your night",
      welcome_submit: "Continue",
      guest_consent_message: "I agree",
      guest_terms_link: "https://example.com/terms",
      guest_require_consent: true,
    },
  });
  assert.equal(welcome.statusCode, 200);
  assert.equal(welcome.json().welcome_title, "Welcome aboard");
  assert.equal(welcome.json().guest_terms_link, "https://example.com/terms");

  await pool.query(`update event set event_level = 'plus' where event_uuid = $1`, [event.event_uuid]);
  const fieldId = "11111111-1111-4111-8111-111111111111";
  await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
    payload: {
      custom_datafields: [
        { id: fieldId, position: 0, title: "Table", type: "text", required: true },
      ],
    },
  });
  const signedIn = await app.inject({
    method: "POST",
    url: "/guest/signin",
    payload: {
      event_id: event.event_id,
      name: "Alex",
      email: "alex@example.com",
      marketing_opt_in: true,
      consent: true,
      custom_data: { [fieldId]: "A12" },
    },
  });
  assert.equal(signedIn.statusCode, 201);

  const csv = await app.inject({
    method: "GET",
    url: `/guest/${event.event_id}/csv`,
    headers: { cookie: owner },
  });
  assert.equal(csv.statusCode, 200);
  assert.equal(String(csv.headers["content-type"]).includes("text/csv"), true);
  const body = csv.body;
  assert.equal(body.includes("Name,Email,Marketing Opt-In,Event ID,Timestamp,Guest ID,Custom Data"), true);
  assert.equal(body.includes("Alex"), true);
  assert.equal(body.includes("alex@example.com"), true);
  assert.equal(body.includes("true"), true);
  assert.equal(body.includes(fieldId), true);

  const missing = await app.inject({
    method: "GET",
    url: "/guest/zzzzzzzz/csv",
    headers: { cookie: owner },
  });
  assert.equal(missing.statusCode, 404);
  await app.close();
});

test("plus events store custom guest fields and guests must answer them", async () => {
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore(), plans: tinyPlans });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Fields" },
  });
  const event = created.json();
  const field = {
    id: "11111111-1111-4111-8111-111111111111",
    position: 0,
    title: "Table",
    type: "text",
    required: true,
    max_length: 20,
  };
  const freeBlocked = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
    payload: { custom_datafields: [field] },
  });
  assert.equal(freeBlocked.statusCode, 403);
  assert.equal(freeBlocked.json().plan, "plus");

  await pool.query(`update event set event_level = 'plus' where event_uuid = $1`, [event.event_uuid]);
  const invalid = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
    payload: { custom_datafields: [{ ...field, type: "file" }] },
  });
  assert.equal(invalid.statusCode, 400);

  const saved = await app.inject({
    method: "PUT",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
    payload: { custom_datafields: [field] },
  });
  assert.equal(saved.statusCode, 200);
  assert.equal(saved.json().custom_datafields[0].title, "Table");

  const guestEvent = await app.inject({ method: "GET", url: `/events/guest/${event.event_id}` });
  assert.equal(guestEvent.json().custom_datafields.length, 1);

  const missing = await app.inject({
    method: "POST",
    url: "/guest/signin",
    payload: { event_id: event.event_id, name: "Alex", email: "alex@example.com", consent: true },
  });
  assert.equal(missing.statusCode, 400);
  assert.equal(missing.json().error, "field_required");

  const signedIn = await app.inject({
    method: "POST",
    url: "/guest/signin",
    payload: {
      event_id: event.event_id,
      name: "Alex",
      email: "alex@example.com",
      consent: true,
      custom_data: { [field.id]: "A12" },
    },
  });
  assert.equal(signedIn.statusCode, 201);
  const row = await pool.query<{ custom_data: Record<string, string> }>(
    `select custom_data from event_guest where id = $1`,
    [signedIn.json().id],
  );
  assert.equal(row.rows[0].custom_data[field.id], "A12");
  await app.close();
});

test("an invitee accepts and becomes an event editor", async () => {
  const app = await createServer({ pool, sessionSecret, objectStore: createMemoryStore(), plans: tinyPlans });
  const owner = cookie(ownerId);
  await pool.query(`update account set email = 'owner@example.com' where id = $1`, [ownerId]);
  await pool.query(`update account set email = 'editor@example.com' where id = $1`, [editorId]);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Harbour" },
  });
  const event = created.json();
  const invite = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/invites`,
    headers: { cookie: owner },
    payload: { email: "editor@example.com", phone: "+447700900000" },
  });
  assert.equal(invite.statusCode, 201);
  const inviteId = invite.json().id as string;

  const preview = await app.inject({ method: "GET", url: `/invites/${inviteId}` });
  assert.equal(preview.statusCode, 200);
  assert.equal(preview.json().can_accept, false);
  assert.equal(preview.json().event_name, "Harbour");

  const wrongEmail = await app.inject({
    method: "POST",
    url: `/invites/${inviteId}/accept`,
    headers: { cookie: owner },
  });
  assert.equal(wrongEmail.statusCode, 400);
  assert.equal(wrongEmail.json().error, "cannot_accept_own_event");

  const stranger = cookie("22222222-2222-4222-8222-222222222222");
  await pool.query(
    `insert into account (id, account_name, email) values ($1, 'Stranger', 'other@example.com')
     on conflict (id) do update set email = excluded.email`,
    ["22222222-2222-4222-8222-222222222222"],
  );
  const mismatch = await app.inject({
    method: "POST",
    url: `/invites/${inviteId}/accept`,
    headers: { cookie: stranger },
  });
  assert.equal(mismatch.statusCode, 403);
  assert.equal(mismatch.json().error, "email_mismatch");

  const editor = cookie(editorId);
  const ready = await app.inject({
    method: "GET",
    url: `/invites/${inviteId}`,
    headers: { cookie: editor },
  });
  assert.equal(ready.json().can_accept, true);

  const accepted = await app.inject({
    method: "POST",
    url: `/invites/${inviteId}/accept`,
    headers: { cookie: editor },
  });
  assert.equal(accepted.statusCode, 200, accepted.body);
  assert.equal(accepted.json().status, "accepted");
  assert.equal(accepted.json().role, "editor");
  assert.equal(accepted.json().event_id, event.event_id);

  const events = await app.inject({ method: "GET", url: "/events", headers: { cookie: editor } });
  assert.equal(events.statusCode, 200);
  assert.equal(
    events.json().items.some((item: { event_id: string; role: string }) => item.event_id === event.event_id && item.role === "editor"),
    true,
  );

  const again = await app.inject({
    method: "POST",
    url: `/invites/${inviteId}/accept`,
    headers: { cookie: editor },
  });
  assert.equal(again.statusCode, 200);
  assert.equal(again.json().status, "accepted");
  await app.close();
});

test("POST /dev/session is retired", async () => {
  const app = await createServer({
    pool,
    sessionSecret: "local-dev-session-secret",
    objectStore: createMemoryStore(),
    plans: tinyPlans,
  });
  const refused = await app.inject({ method: "POST", url: "/dev/session" });
  assert.equal(refused.statusCode, 404);
  await app.close();
});

function cookie(accountId: string): string {
  return `loopd_account=${signSession(accountId, sessionSecret)}`;
}

async function jpeg(size: number, copyright?: string): Promise<Buffer> {
  let image = sharp({
    create: {
      width: size,
      height: size,
      channels: 3,
      background: { r: 20, g: 80, b: 160 },
    },
  }).jpeg();
  if (copyright) {
    image = image.withMetadata({ exif: { IFD0: { Copyright: copyright } } });
  }
  return image.toBuffer();
}

async function upload(
  app: Awaited<ReturnType<typeof createServer>>,
  owner: string,
  eventId: string,
  body: Buffer,
  folderId?: string,
) {
  return app.inject({
    method: "POST",
    url: "/file/upload",
    headers: { cookie: owner, ...formHeaders(eventId, body, "image/jpeg", folderId) },
    payload: formBody(eventId, body, "photo.jpg", "image/jpeg", folderId),
  });
}

test("organiser can moderate media, caption it, and upload branding assets", async () => {
  const store = createMemoryStore();
  const app = await createServer({ pool, sessionSecret, objectStore: store, plans: tinyPlans });
  const owner = cookie(ownerId);
  const created = await app.inject({
    method: "POST",
    url: "/events",
    headers: { cookie: owner },
    payload: { event_name: "Gallery" },
  });
  const event = created.json();
  const photo = await jpeg(80);
  const uploaded = await app.inject({
    method: "POST",
    url: "/file/upload",
    headers: { cookie: owner, ...formHeaders(event.event_id, photo, "image/jpeg") },
    payload: formBody(event.event_id, photo, "photo.jpg", "image/jpeg"),
  });
  assert.equal(uploaded.statusCode, 201);
  const assetId = uploaded.json().id as string;

  await pool.query(`update user_asset set approved = 0 where id = $1`, [assetId]);
  const listed = await app.inject({
    method: "GET",
    url: `/file?event_id=${event.event_id}`,
    headers: { cookie: owner },
  });
  assert.equal(listed.statusCode, 200);
  assert.equal(listed.json().items[0].group, "needs_approval");

  const approved = await app.inject({
    method: "PUT",
    url: "/file/status",
    headers: { cookie: owner },
    payload: { event_id: event.event_id, approve_all: true },
  });
  assert.equal(approved.statusCode, 200);
  assert.deepEqual(approved.json().updated, [assetId]);

  const hidden = await app.inject({
    method: "PUT",
    url: "/file/status",
    headers: { cookie: owner },
    payload: { event_id: event.event_id, ids: [assetId], asset_visible: 0 },
  });
  assert.equal(hidden.statusCode, 200);
  const softDeleted = await app.inject({
    method: "PUT",
    url: "/file/status",
    headers: { cookie: owner },
    payload: { event_id: event.event_id, ids: [assetId], deleted: 1 },
  });
  assert.equal(softDeleted.statusCode, 200);
  const afterDelete = await app.inject({
    method: "GET",
    url: `/file?event_id=${event.event_id}`,
    headers: { cookie: owner },
  });
  assert.equal(afterDelete.json().items[0].group, "deleted");
  const restored = await app.inject({
    method: "PUT",
    url: "/file/status",
    headers: { cookie: owner },
    payload: { event_id: event.event_id, ids: [assetId], deleted: 0, asset_visible: 1, approved: 1 },
  });
  assert.equal(restored.statusCode, 200);
  const caption = await app.inject({
    method: "PUT",
    url: "/file",
    headers: { cookie: owner },
    payload: { id: assetId, note: "Harbour lights" },
  });
  assert.equal(caption.statusCode, 200);
  assert.equal(caption.json().note, "Harbour lights");

  const freeLogo = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/assets`,
    headers: { cookie: owner, "content-type": "multipart/form-data; boundary=loopd" },
    payload: brandingBody("logo", photo),
  });
  assert.equal(freeLogo.statusCode, 403);
  assert.equal(freeLogo.json().plan, "pro");

  await pool.query(`update event set event_level = 'plus' where event_uuid = $1`, [event.event_uuid]);
  const album = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/assets`,
    headers: { cookie: owner, "content-type": "multipart/form-data; boundary=loopd" },
    payload: brandingBody("album_background", photo),
  });
  assert.equal(album.statusCode, 201);
  assert.equal(album.json().kind, "album_background");

  await pool.query(`update event set event_level = 'pro' where event_uuid = $1`, [event.event_uuid]);
  const logo = await app.inject({
    method: "POST",
    url: `/events/${event.event_id}/assets`,
    headers: { cookie: owner, "content-type": "multipart/form-data; boundary=loopd" },
    payload: brandingBody("logo", photo),
  });
  assert.equal(logo.statusCode, 201);
  const fetched = await app.inject({
    method: "GET",
    url: `/events/${event.event_id}/assets/logo`,
    headers: { cookie: owner },
  });
  assert.equal(fetched.statusCode, 200);
  assert.equal(fetched.headers["content-type"], "image/jpeg");
  const settings = await app.inject({
    method: "GET",
    url: `/events/${event.event_id}`,
    headers: { cookie: owner },
  });
  assert.equal(settings.json().event_logo, `/events/${event.event_id}/assets/logo`);
  await app.close();
});

function formHeaders(eventId: string, body: Buffer, mimeType: string, folderId?: string) {
  const payload = formBody(eventId, body, "photo.jpg", mimeType, folderId);
  return {
    "content-type": "multipart/form-data; boundary=loopd",
    "content-length": String(payload.length),
  };
}

function formBody(eventId: string, body: Buffer, filename: string, mimeType: string, folderId?: string): Buffer {
  const parts = [
    `--loopd\r\nContent-Disposition: form-data; name="event_id"\r\n\r\n${eventId}\r\n`,
    folderId
      ? `--loopd\r\nContent-Disposition: form-data; name="folder_id"\r\n\r\n${folderId}\r\n`
      : "",
    `--loopd\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`,
  ];
  return Buffer.concat([
    Buffer.from(parts.join("")),
    body,
    Buffer.from("\r\n--loopd--\r\n"),
  ]);
}

function guestFormBody(guestId: string, body: Buffer): Buffer {
  const parts = [
    `--loopd\r\nContent-Disposition: form-data; name="guest_id"\r\n\r\n${guestId}\r\n`,
    `--loopd\r\nContent-Disposition: form-data; name="file"; filename="guest.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
  ];
  return Buffer.concat([
    Buffer.from(parts.join("")),
    body,
    Buffer.from("\r\n--loopd--\r\n"),
  ]);
}

function brandingBody(kind: string, body: Buffer): Buffer {
  return Buffer.concat([
    Buffer.from(
      `--loopd\r\nContent-Disposition: form-data; name="kind"\r\n\r\n${kind}\r\n` +
        `--loopd\r\nContent-Disposition: form-data; name="file"; filename="brand.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
    ),
    body,
    Buffer.from("\r\n--loopd--\r\n"),
  ]);
}

async function tokenFor(app: Awaited<ReturnType<typeof createServer>>, owner: string): Promise<string> {
  const { hashSecret } = await import("./db");
  await pool.query(
    `insert into oauth_client (client_id, secret_hash, redirect_uris) values ($1, $2, $3)`,
    ["authory-test", hashSecret("test-secret"), ["http://127.0.0.1:3000/imports/callback"]],
  );
  const consent = await app.inject({
    method: "GET",
    url: "/oauth/authorize?response_type=code&client_id=authory-test&redirect_uri=http%3A%2F%2F127.0.0.1%3A3000%2Fimports%2Fcallback&scope=events.read%20media.read&state=s&consent=1",
    headers: { cookie: owner },
  });
  const location = consent.headers.location;
  assert.equal(typeof location, "string");
  const code = new URL(location ?? "").searchParams.get("code");
  const token = await app.inject({
    method: "POST",
    url: "/oauth/token",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: new URLSearchParams({
      grant_type: "authorization_code",
      code: code ?? "",
      redirect_uri: "http://127.0.0.1:3000/imports/callback",
      client_id: "authory-test",
      client_secret: "test-secret",
    }).toString(),
  });
  assert.equal(token.statusCode, 200);
  return token.json().access_token as string;
}
