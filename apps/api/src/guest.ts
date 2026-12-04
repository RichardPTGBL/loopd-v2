import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  guestFieldsSchema,
  limitsFor,
  validateGuestAnswers,
  type GuestField,
  type PlanLimits,
} from "@loopd/domain";
import { z } from "zod";
import type { Pool } from "./db";
import { objectKey, sourceKey, type ObjectStore } from "./objects";
import { storePhoto } from "./photos";
import {
  agencyBundleStorageAllows,
  effectiveEventStorageCap,
  type AgencyBundleMap,
} from "./storage-limits";

type GuestOptions = {
  pool: Pool;
  objectStore: ObjectStore;
  plans?: Record<string, PlanLimits>;
  agencyBundles?: AgencyBundleMap;
  enqueueThumbnail?: (assetId: string) => Promise<void>;
  enqueueVideo?: (assetId: string) => Promise<void>;
};

type PublicEvent = {
  event_uuid: string;
  owner_uuid: string;
  event_id: string;
  event_name: string;
  event_date: string | null;
  event_level: string;
  locale: string;
  theme_colour: string;
  image_seconds: number;
  video_seconds: number;
  side_images: boolean;
  qr_code: boolean;
  video_sound: boolean;
  captions: boolean;
  approval_needed: boolean;
  photos_allowed: boolean;
  videos_allowed: boolean;
  text_posts_allowed: boolean;
  album_rights: number;
  guest_download: boolean;
  public_upload: boolean;
  event_status: string;
  wall_opacity: number;
  wall_blur: number;
  remove_branding: boolean;
  welcome_title: string | null;
  welcome_description: string;
  welcome_submit: string;
  guest_consent_message: string;
  guest_terms_link: string | null;
  guest_require_consent: boolean;
  custom_datafields: GuestField[];
};

const signInBody = z.object({
  event_id: z.string().length(8),
  name: z.string().min(1),
  email: z.email(),
  marketing_opt_in: z.boolean().optional(),
  consent: z.boolean().optional(),
  custom_data: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
});

export function registerGuest(app: FastifyInstance, options: GuestOptions) {
  app.get("/events/guest/:event_id", async (request, reply) => {
    const event = await loadPublicEvent(options.pool, publicId(request));
    if (!event) {
      return reply.code(404).send({ error: "not_found" });
    }
    return publicPayload(event);
  });

  app.post("/guest/signin", async (request, reply) => {
    const body = signInBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const event = await loadPublicEvent(options.pool, body.data.event_id);
    if (!event) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (event.guest_require_consent && body.data.consent !== true) {
      return reply.code(400).send({ error: "consent_required" });
    }
    const answers = validateGuestAnswers(event.custom_datafields, body.data.custom_data);
    if (!answers.ok) {
      return reply.code(400).send({ error: answers.error });
    }
    const id = crypto.randomUUID();
    await options.pool.query(
      `insert into event_guest (id, event_uuid, name, email, marketing_opt_in, custom_data)
       values ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        id,
        event.event_uuid,
        body.data.name,
        body.data.email,
        body.data.marketing_opt_in ?? false,
        JSON.stringify(answers.data),
      ],
    );
    return reply.code(201).send({
      id,
      event_id: event.event_id,
      name: body.data.name,
      email: body.data.email,
    });
  });

  app.get("/file/guest-list/:event_id", async (request, reply) => {
    const event = await loadPublicEvent(options.pool, publicId(request));
    if (!event) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (event.album_rights === 3) {
      return { items: [] };
    }
    const assets = await options.pool.query<{
      id: string;
      content_type: string;
      filename: string | null;
      guest_name: string | null;
      thumbnail_key: string | null;
    }>(
      `select id, content_type, filename, guest_name, thumbnail_key
       from user_asset
       where event_uuid = $1 and deleted = 0 and approved = 1 and asset_visible = 1
         and object_key is not null
       order by created_at desc`,
      [event.event_uuid],
    );
    return {
      items: assets.rows.map((asset) => ({
        id: asset.id,
        content_type: asset.content_type,
        filename: asset.filename,
        guest_name: asset.guest_name,
        thumbnail_path: asset.thumbnail_key ? `/file/guest/${asset.id}/thumbnail` : null,
        content_path: `/file/guest/${asset.id}/bytes`,
      })),
    };
  });

  app.get("/file/guest/:id/bytes", async (request, reply) => {
    return sendGuestFile(options, request, reply, "object_key");
  });

  app.get("/file/guest/:id/thumbnail", async (request, reply) => {
    return sendGuestFile(options, request, reply, "thumbnail_key");
  });

  app.post("/file/guest-upload/:event_id", async (request, reply) => {
    const event = await loadPublicEvent(options.pool, publicId(request));
    if (!event) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (event.album_rights === 2) {
      return reply.code(403).send({ error: "forbidden" });
    }
    if (event.event_status === "scheduled" || event.event_status === "suspended" || event.event_status === "cancelled") {
      return reply.code(403).send({ error: "event_not_accepting_uploads" });
    }
    if (!request.isMultipart()) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const form = request.body as {
      file?: { filename?: string; mimetype?: string; toBuffer?: () => Promise<Buffer> };
      guest_id?: { value?: unknown };
      text?: { value?: unknown };
      kind?: { value?: unknown };
    };
    const guestId = typeof form.guest_id?.value === "string" ? form.guest_id.value : null;
    const guest = guestId ? await findGuest(options.pool, event.event_uuid, guestId) : null;
    if (!event.public_upload && !guest) {
      return reply.code(401).send({ error: "no_authorization" });
    }
    const kind = typeof form.kind?.value === "string" ? form.kind.value : "photo";
    if (kind === "text_post") {
      if (!event.text_posts_allowed) {
        return reply.code(400).send({ error: "text_not_allowed" });
      }
      const text = typeof form.text?.value === "string" ? form.text.value : "";
      if (!text) {
        return reply.code(400).send({ error: "invalid_request" });
      }
      const saved = await saveGuestAsset(options, event, {
        contentType: "text_post",
        mimeType: "text/plain",
        body: Buffer.from(text),
        filename: null,
        guest,
      });
      if ("error" in saved) {
        return reply.code(400).send({ error: saved.error });
      }
      return reply.code(201).send(saved);
    }
    if (!form.file?.toBuffer) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const input = await form.file.toBuffer();
    const mimeType = form.file.mimetype ?? "application/octet-stream";
    if (mimeType.startsWith("video/")) {
      if (!event.videos_allowed) {
        return reply.code(400).send({ error: "video_not_allowed" });
      }
      if (!options.enqueueVideo) {
        return reply.code(400).send({ error: "video_processing_unavailable" });
      }
      const limits = options.plans?.[event.event_level] ?? limitsFor(event.event_level);
      if (input.length > limits.videoBytes) {
        return reply.code(400).send({ error: "video_too_large" });
      }
      const saved = await saveGuestAsset(options, event, {
        contentType: "video",
        mimeType,
        body: input,
        filename: form.file.filename ?? null,
        guest,
      });
      if ("error" in saved) {
        return reply.code(400).send({ error: saved.error });
      }
      return reply.code(201).send(saved);
    }
    if (!event.photos_allowed) {
      return reply.code(400).send({ error: "photo_not_allowed" });
    }
    if (!mimeType.startsWith("image/")) {
      return reply.code(400).send({ error: "invalid_image" });
    }
    let stored: { body: Buffer; mimeType: string };
    try {
      stored = await storePhoto(input, event.event_level, options.plans?.[event.event_level], mimeType);
    } catch {
      return reply.code(400).send({ error: "invalid_image" });
    }
    const saved = await saveGuestAsset(options, event, {
      contentType: "photo",
      mimeType: stored.mimeType,
      body: stored.body,
      filename: form.file.filename ?? null,
      guest,
    });
    if ("error" in saved) {
      return reply.code(400).send({ error: saved.error });
    }
    return reply.code(201).send(saved);
  });
}

function publicPayload(event: PublicEvent) {
  return {
    event_id: event.event_id,
    event_name: event.event_name,
    event_date: event.event_date,
    event_level: event.event_level,
    locale: event.locale,
    theme_colour: event.theme_colour,
    image_seconds: event.image_seconds,
    video_seconds: event.video_seconds,
    side_images: event.side_images,
    qr_code: event.qr_code,
    video_sound: event.video_sound,
    captions: event.captions,
    photos_allowed: event.photos_allowed,
    videos_allowed: event.videos_allowed,
    text_posts_allowed: event.text_posts_allowed,
    album_rights: event.album_rights,
    guest_download: event.guest_download,
    public_upload: event.public_upload,
    wall_opacity: event.wall_opacity,
    wall_blur: event.wall_blur,
    remove_branding: event.remove_branding,
    welcome_title: event.welcome_title ?? event.event_name,
    welcome_description: event.welcome_description,
    welcome_submit: event.welcome_submit,
    guest_consent_message: event.guest_consent_message,
    guest_terms_link: event.guest_terms_link,
    guest_require_consent: event.guest_require_consent,
    custom_datafields: [...event.custom_datafields].sort((a, b) => a.position - b.position),
  };
}

async function loadPublicEvent(pool: Pool, eventId: string): Promise<PublicEvent | null> {
  const found = await pool.query<Omit<PublicEvent, "custom_datafields"> & { custom_datafields: unknown }>(
    `select event_uuid, owner_uuid, event_id, event_name, event_date, event_level, locale, theme_colour,
            image_seconds, video_seconds, side_images, qr_code, video_sound, captions, approval_needed,
            photos_allowed, videos_allowed, text_posts_allowed, album_rights, guest_download, public_upload,
            wall_opacity, wall_blur, remove_branding, welcome_title, welcome_description, welcome_submit,
            guest_consent_message, guest_terms_link, guest_require_consent, custom_datafields,
            event_status
     from event where event_id = $1`,
    [eventId],
  );
  const event = found.rows[0];
  if (!event) {
    return null;
  }
  const parsed = guestFieldsSchema.safeParse(event.custom_datafields ?? []);
  return { ...event, custom_datafields: parsed.success ? parsed.data : [] };
}

async function findGuest(pool: Pool, eventUuid: string, guestId: string) {
  const found = await pool.query<{ id: string; name: string; email: string }>(
    `select id, name, email from event_guest where id = $1 and event_uuid = $2`,
    [guestId, eventUuid],
  );
  return found.rows[0] ?? null;
}

async function saveGuestAsset(
  options: GuestOptions,
  event: PublicEvent,
  asset: {
    contentType: "photo" | "text_post" | "video";
    mimeType: string;
    body: Buffer;
    filename: string | null;
    guest: { id: string; name: string; email: string } | null;
  },
): Promise<{ id: string; content_type: string; bytes: number; status?: string } | { error: string }> {
  const limits = options.plans?.[event.event_level] ?? limitsFor(event.event_level);
  const assetId = crypto.randomUUID();
  const key =
    asset.contentType === "video"
      ? sourceKey(event.owner_uuid, event.event_uuid, assetId)
      : objectKey(event.owner_uuid, event.event_uuid, assetId);
  const approved = event.approval_needed ? 0 : 1;
  const client = await options.pool.connect();
  try {
    await client.query("begin");
    await client.query(`select event_uuid from event where event_uuid = $1 for update`, [event.event_uuid]);
    const usage = await client.query<{ items: number; storage_bytes: string }>(
      `select count(*)::int as items, coalesce(sum(bytes), 0)::text as storage_bytes
       from user_asset where event_uuid = $1 and deleted = 0`,
      [event.event_uuid],
    );
    const items = usage.rows[0]?.items ?? 0;
    const storageBytes = Number(usage.rows[0]?.storage_bytes ?? 0);
    if (limits.itemCap !== null && items + 1 > limits.itemCap) {
      await client.query("rollback");
      return { error: "item_cap" };
    }
    const storageCap = await effectiveEventStorageCap(client, event.event_uuid, limits.storageBytes);
    if (storageCap !== null && storageBytes + asset.body.length > storageCap) {
      await client.query("rollback");
      return { error: "storage_cap" };
    }
    if (
      !(await agencyBundleStorageAllows(
        client,
        event.owner_uuid,
        asset.body.length,
        options.agencyBundles,
      ))
    ) {
      await client.query("rollback");
      return { error: "agency_storage_cap" };
    }
    if (asset.contentType === "video") {
      await client.query(
        `insert into user_asset (
           id, account_id, event_uuid, event_id, filename, content_type, mime_type, bytes, source_key,
           approved, guest_name, guest_email
         ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          assetId,
          event.owner_uuid,
          event.event_uuid,
          event.event_id,
          asset.filename,
          asset.contentType,
          asset.mimeType,
          asset.body.length,
          key,
          approved,
          asset.guest?.name ?? null,
          asset.guest?.email ?? null,
        ],
      );
    } else {
      await client.query(
        `insert into user_asset (
           id, account_id, event_uuid, event_id, filename, content_type, mime_type, bytes, object_key,
           approved, guest_name, guest_email
         ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          assetId,
          event.owner_uuid,
          event.event_uuid,
          event.event_id,
          asset.filename,
          asset.contentType,
          asset.mimeType,
          asset.body.length,
          key,
          approved,
          asset.guest?.name ?? null,
          asset.guest?.email ?? null,
        ],
      );
    }
    await options.objectStore.put(key, asset.body, asset.mimeType);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    await options.objectStore.delete(key);
    throw error;
  } finally {
    client.release();
  }
  if (asset.contentType === "photo") {
    try {
      await options.enqueueThumbnail?.(assetId);
    } catch {
      // Stored without a thumbnail until a later delivery.
    }
  }
  if (asset.contentType === "video") {
    try {
      await options.enqueueVideo?.(assetId);
    } catch {
      // Source is stored. A later worker delivery can finish the MP4.
    }
    return { id: assetId, content_type: asset.contentType, bytes: asset.body.length, status: "processing" };
  }
  return { id: assetId, content_type: asset.contentType, bytes: asset.body.length };
}

async function sendGuestFile(
  options: GuestOptions,
  request: FastifyRequest,
  reply: FastifyReply,
  column: "object_key" | "thumbnail_key",
) {
  const params = z.object({ id: z.uuid() }).safeParse(request.params);
  if (!params.success) {
    return reply.code(400).send({ error: "invalid_request" });
  }
  const found = await options.pool.query<{
    object_key: string | null;
    thumbnail_key: string | null;
    event_id: string;
    album_rights: number;
  }>(
    `select a.object_key, a.thumbnail_key, a.event_id, e.album_rights
     from user_asset a
     join event e on e.event_uuid = a.event_uuid
     where a.id = $1 and a.deleted = 0 and a.approved = 1 and a.asset_visible = 1`,
    [params.data.id],
  );
  const asset = found.rows[0];
  if (!asset || asset.album_rights === 3) {
    return reply.code(404).send({ error: "not_found" });
  }
  const key = asset[column];
  if (!key) {
    return reply.code(404).send({ error: "not_stored" });
  }
  const stored = await options.objectStore.get(key);
  if (!stored) {
    return reply.code(404).send({ error: "not_stored" });
  }
  return reply.type(column === "thumbnail_key" ? "image/jpeg" : stored.contentType).send(stored.body);
}

function publicId(request: FastifyRequest): string {
  const params = request.params as { event_id?: string };
  return params.event_id ?? "";
}
