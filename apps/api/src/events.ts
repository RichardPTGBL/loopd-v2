import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { limitsFor, type PlanLimits } from "@loopd/domain";
import { z } from "zod";
import type { Pool } from "./db";
import { objectKey, thumbnailKey, type ObjectStore } from "./objects";
import { storePhoto } from "./photos";
import { hasSessionCookie, readSession } from "./session";

const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

const createEventBody = z.object({
  event_name: z.string().min(1),
  event_date: z.iso.date().nullable().optional(),
});

const updateEventBody = z.object({
  event_name: z.string().min(1).optional(),
  event_date: z.iso.date().nullable().optional(),
});

const folderBody = z.object({
  name: z.string().min(1),
});

const textPostBody = z.object({
  event_id: z.string().length(8),
  kind: z.literal("text_post"),
  text: z.string().min(1),
  folder_id: z.uuid().optional(),
});

const deleteFilesBody = z.object({
  ids: z.array(z.uuid()).min(1),
});

type Member = {
  id: string;
  suspended: boolean;
};

type EventRole = {
  event_uuid: string;
  owner_uuid: string;
  event_id: string;
  event_name: string;
  event_date: string | null;
  event_level: string;
  videos_allowed: boolean;
  role: "owner" | "editor";
};

export type ProductOptions = {
  pool: Pool;
  sessionSecret: string;
  objectStore: ObjectStore;
  plans?: Record<string, PlanLimits>;
  enqueueThumbnail?: (assetId: string) => Promise<void>;
};

export function registerProduct(app: FastifyInstance, options: ProductOptions) {
  app.post("/events", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const body = createEventBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const created = await options.pool.query<{
          event_uuid: string;
          event_id: string;
          event_name: string;
          event_date: string | null;
          event_level: string;
        }>(
          `insert into event (event_uuid, owner_uuid, event_id, event_name, event_date)
           values ($1, $2, $3, $4, $5)
           returning event_uuid, event_id, event_name, event_date, event_level`,
          [
            crypto.randomUUID(),
            member.id,
            newPublicId(),
            body.data.event_name,
            body.data.event_date ?? null,
          ],
        );
        return reply.code(201).send(created.rows[0]);
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === 4) {
          throw error;
        }
      }
    }
  });

  app.get("/events", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const events = await options.pool.query(
      `select e.event_uuid, e.event_id, e.event_name, e.event_date, e.event_level, e.created_at,
              case when e.owner_uuid = $1 then 'owner' else 'editor' end as role
       from event e
       where e.owner_uuid = $1
          or exists (
            select 1 from event_editor editor
            where editor.event_uuid = e.event_uuid and editor.account_id = $1
          )
       order by e.created_at`,
      [member.id],
    );
    return { items: events.rows };
  });

  app.get("/events/:event_id", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const event = await loadEvent(options.pool, publicId(request), member.id);
    if (event === "missing") {
      return reply.code(404).send({ error: "not_found" });
    }
    if (event === "forbidden") {
      return reply.code(403).send({ error: "forbidden" });
    }
    return event;
  });

  app.put("/events/:event_id", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const body = updateEventBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const event = await loadEvent(options.pool, publicId(request), member.id);
    if (event === "missing") {
      return reply.code(404).send({ error: "not_found" });
    }
    if (event === "forbidden") {
      return reply.code(403).send({ error: "forbidden" });
    }
    const updated = await options.pool.query(
      `update event
       set event_name = coalesce($2, event_name),
           event_date = case when $3::boolean then $4::date else event_date end,
           updated_at = now()
       where event_uuid = $1
       returning event_uuid, event_id, event_name, event_date, event_level`,
      [
        event.event_uuid,
        body.data.event_name ?? null,
        body.data.event_date !== undefined,
        body.data.event_date ?? null,
      ],
    );
    return updated.rows[0];
  });

  app.delete("/events/:event_id", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const event = await loadEvent(options.pool, publicId(request), member.id);
    if (event === "missing") {
      return reply.code(404).send({ error: "not_found" });
    }
    if (event === "forbidden" || event.role !== "owner") {
      return reply.code(403).send({ error: "forbidden" });
    }
    const assets = await options.pool.query<{ object_key: string | null; thumbnail_key: string | null }>(
      `select object_key, thumbnail_key from user_asset where event_uuid = $1`,
      [event.event_uuid],
    );
    const client = await options.pool.connect();
    try {
      await client.query("begin");
      await client.query(`delete from user_asset where event_uuid = $1`, [event.event_uuid]);
      await client.query(`delete from event_folder where event_uuid = $1`, [event.event_uuid]);
      await client.query(`delete from event where event_uuid = $1`, [event.event_uuid]);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
    for (const asset of assets.rows) {
      if (asset.object_key) {
        await options.objectStore.delete(asset.object_key);
      }
      if (asset.thumbnail_key) {
        await options.objectStore.delete(asset.thumbnail_key);
      }
    }
    return reply.code(204).send();
  });

  app.get("/events/:event_id/folders", async (request, reply) => {
    const event = await editableEvent(options, request, reply);
    if (!event) {
      return;
    }
    const folders = await options.pool.query(
      `select id, name from event_folder where event_uuid = $1 order by name`,
      [event.event_uuid],
    );
    return { items: folders.rows };
  });

  app.post("/events/:event_id/folders", async (request, reply) => {
    const event = await editableEvent(options, request, reply);
    if (!event) {
      return;
    }
    const body = folderBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    try {
      const created = await options.pool.query(
        `insert into event_folder (id, event_uuid, name) values ($1, $2, $3) returning id, name`,
        [crypto.randomUUID(), event.event_uuid, body.data.name],
      );
      return reply.code(201).send(created.rows[0]);
    } catch (error) {
      if (isUniqueViolation(error)) {
        return reply.code(400).send({ error: "folder_exists" });
      }
      throw error;
    }
  });

  app.put("/events/:event_id/folders/:folder_id", async (request, reply) => {
    const event = await editableEvent(options, request, reply);
    if (!event) {
      return;
    }
    const body = folderBody.safeParse(request.body);
    const params = z.object({ folder_id: z.uuid() }).safeParse(request.params);
    if (!body.success || !params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    try {
      const updated = await options.pool.query(
        `update event_folder set name = $3, updated_at = now()
         where id = $1 and event_uuid = $2 returning id, name`,
        [params.data.folder_id, event.event_uuid, body.data.name],
      );
      if (!updated.rows[0]) {
        return reply.code(404).send({ error: "not_found" });
      }
      return updated.rows[0];
    } catch (error) {
      if (isUniqueViolation(error)) {
        return reply.code(400).send({ error: "folder_exists" });
      }
      throw error;
    }
  });

  app.delete("/events/:event_id/folders/:folder_id", async (request, reply) => {
    const event = await editableEvent(options, request, reply);
    if (!event) {
      return;
    }
    const params = z.object({ folder_id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const client = await options.pool.connect();
    try {
      await client.query("begin");
      await client.query(`update user_asset set folder_id = null where folder_id = $1`, [
        params.data.folder_id,
      ]);
      const removed = await client.query(
        `delete from event_folder where id = $1 and event_uuid = $2 returning id`,
        [params.data.folder_id, event.event_uuid],
      );
      if (!removed.rows[0]) {
        await client.query("rollback");
        return reply.code(404).send({ error: "not_found" });
      }
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
    return reply.code(204).send();
  });

  app.post("/file/upload", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    if (request.isMultipart()) {
      const form = request.body as {
        file?: { filename?: string; mimetype?: string; toBuffer?: () => Promise<Buffer> };
        event_id?: { value?: unknown };
        folder_id?: { value?: unknown };
      };
      const eventId = typeof form.event_id?.value === "string" ? form.event_id.value : null;
      const folderId = typeof form.folder_id?.value === "string" ? form.folder_id.value : null;
      if (!form.file?.toBuffer || !eventId) {
        return reply.code(400).send({ error: "invalid_request" });
      }
      const event = await loadEvent(options.pool, eventId, member.id);
      if (event === "missing") {
        return reply.code(404).send({ error: "not_found" });
      }
      if (event === "forbidden") {
        return reply.code(403).send({ error: "forbidden" });
      }
      const input = await form.file.toBuffer();
      const mimeType = form.file.mimetype ?? "application/octet-stream";
      if (mimeType.startsWith("video/")) {
        if (!event.videos_allowed) {
          return reply.code(400).send({ error: "video_not_allowed" });
        }
        const limits = options.plans?.[event.event_level] ?? limitsFor(event.event_level);
        if (input.length > limits.videoBytes) {
          return reply.code(400).send({ error: "video_too_large" });
        }
        return reply.code(400).send({ error: "video_processing_unavailable" });
      }
      if (!mimeType.startsWith("image/")) {
        return reply.code(400).send({ error: "invalid_image" });
      }
      let stored: { body: Buffer; mimeType: string };
      try {
        stored = await storePhoto(
          input,
          event.event_level,
          options.plans?.[event.event_level],
          mimeType,
        );
      } catch {
        return reply.code(400).send({ error: "invalid_image" });
      }
      const saved = await saveAsset(options, event, {
        folderId,
        filename: form.file.filename ?? null,
        contentType: "photo",
        mimeType: stored.mimeType,
        body: stored.body,
      });
      if ("error" in saved) {
        return reply.code(saved.error === "not_found" ? 404 : 400).send({ error: saved.error });
      }
      return reply.code(201).send(saved);
    }

    const body = textPostBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const event = await loadEvent(options.pool, body.data.event_id, member.id);
    if (event === "missing") {
      return reply.code(404).send({ error: "not_found" });
    }
    if (event === "forbidden") {
      return reply.code(403).send({ error: "forbidden" });
    }
    const saved = await saveAsset(options, event, {
      folderId: body.data.folder_id ?? null,
      filename: null,
      contentType: "text_post",
      mimeType: "text/plain",
      body: Buffer.from(body.data.text),
    });
    if ("error" in saved) {
      return reply.code(saved.error === "not_found" ? 404 : 400).send({ error: saved.error });
    }
    return reply.code(201).send(saved);
  });

  app.get("/file", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const query = z.object({ event_id: z.string().length(8) }).safeParse(request.query);
    if (!query.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const event = await loadEvent(options.pool, query.data.event_id, member.id);
    if (event === "missing") {
      return reply.code(404).send({ error: "not_found" });
    }
    if (event === "forbidden") {
      return reply.code(403).send({ error: "forbidden" });
    }
    const assets = await options.pool.query<{
      id: string;
      content_type: string;
      filename: string | null;
      bytes: number | null;
      folder_id: string | null;
      folder: string | null;
      thumbnail_key: string | null;
    }>(
      `select a.id, a.content_type, a.filename, a.bytes, a.folder_id, f.name as folder, a.thumbnail_key
       from user_asset a
       left join event_folder f on f.id = a.folder_id
       where a.event_uuid = $1 and a.deleted = 0
       order by a.created_at desc`,
      [event.event_uuid],
    );
    return {
      items: assets.rows.map((asset) => ({
        id: asset.id,
        content_type: asset.content_type,
        filename: asset.filename,
        bytes: asset.bytes,
        folder_id: asset.folder_id,
        folder: asset.folder,
        thumbnail_path: asset.thumbnail_key ? `/file/${asset.id}/thumbnail` : null,
        content_path: `/file/${asset.id}/bytes`,
      })),
    };
  });

  app.get("/file/:id/bytes", async (request, reply) => {
    return sendMemberFile(options, request, reply, "object_key");
  });

  app.get("/file/:id/thumbnail", async (request, reply) => {
    return sendMemberFile(options, request, reply, "thumbnail_key");
  });

  app.delete("/file", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const body = deleteFilesBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const assets = await options.pool.query<{
      id: string;
      object_key: string | null;
      thumbnail_key: string | null;
    }>(
      `update user_asset asset
       set deleted = 1, updated_at = now()
       from event
       where asset.id = any($1::uuid[])
         and asset.event_uuid = event.event_uuid
         and (event.owner_uuid = $2 or exists (
           select 1 from event_editor editor
           where editor.event_uuid = event.event_uuid and editor.account_id = $2
         ))
       returning asset.id, asset.object_key, asset.thumbnail_key`,
      [body.data.ids, member.id],
    );
    for (const asset of assets.rows) {
      if (asset.object_key) {
        await options.objectStore.delete(asset.object_key);
      }
      if (asset.thumbnail_key) {
        await options.objectStore.delete(asset.thumbnail_key);
      }
    }
    return { deleted: assets.rows.map((asset) => asset.id) };
  });
}

async function saveAsset(
  options: ProductOptions,
  event: EventRole,
  asset: {
    folderId?: string | null;
    filename: string | null;
    contentType: "photo" | "text_post";
    mimeType: string;
    body: Buffer;
  },
): Promise<{ id: string; content_type: string; bytes: number; object_key: string } | { error: string }> {
  const limits = options.plans?.[event.event_level] ?? limitsFor(event.event_level);
  const assetId = crypto.randomUUID();
  const key = objectKey(event.owner_uuid, event.event_uuid, assetId);
  if (asset.folderId && !z.uuid().safeParse(asset.folderId).success) {
    return { error: "invalid_request" };
  }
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
    if (limits.storageBytes !== null && storageBytes + asset.body.length > limits.storageBytes) {
      await client.query("rollback");
      return { error: "storage_cap" };
    }
    if (asset.folderId) {
      const folder = await client.query(
        `select id from event_folder where id = $1 and event_uuid = $2`,
        [asset.folderId, event.event_uuid],
      );
      if (!folder.rows[0]) {
        await client.query("rollback");
        return { error: "not_found" };
      }
    }
    await client.query(
      `insert into user_asset (
         id, account_id, event_uuid, event_id, folder_id, filename, content_type, mime_type, bytes, object_key
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        assetId,
        event.owner_uuid,
        event.event_uuid,
        event.event_id,
        asset.folderId ?? null,
        asset.filename,
        asset.contentType,
        asset.mimeType,
        asset.body.length,
        key,
      ],
    );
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
      // The photo is already stored. A later delivery can write the thumbnail.
    }
  }
  return {
    id: assetId,
    content_type: asset.contentType,
    bytes: asset.body.length,
    object_key: key,
  };
}

async function editableEvent(
  options: ProductOptions,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<EventRole | null> {
  const member = await requireMember(options, request, reply);
  if (!member) {
    return null;
  }
  const event = await loadEvent(options.pool, publicId(request), member.id);
  if (event === "missing") {
    await reply.code(404).send({ error: "not_found" });
    return null;
  }
  if (event === "forbidden") {
    await reply.code(403).send({ error: "forbidden" });
    return null;
  }
  return event;
}

async function requireMember(
  options: ProductOptions,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<Member | null> {
  if (!hasSessionCookie(request.headers.cookie)) {
    await reply.code(401).send({ error: "no_authorization" });
    return null;
  }
  const accountId = readSession(request.headers.cookie, options.sessionSecret);
  if (!accountId) {
    await reply.code(403).send({ error: "token_invalid" });
    return null;
  }
  const account = await options.pool.query<{ id: string; suspended: boolean }>(
    `select id, suspended from account where id = $1`,
    [accountId],
  );
  const member = account.rows[0];
  if (!member) {
    await reply.code(403).send({ error: "token_invalid" });
    return null;
  }
  if (member.suspended) {
    await reply.code(403).send({ error: "account_suspended" });
    return null;
  }
  return member;
}

async function loadEvent(
  pool: Pool,
  eventId: string,
  accountId: string,
): Promise<EventRole | "missing" | "forbidden"> {
  const found = await pool.query<{
    event_uuid: string;
    owner_uuid: string;
    event_id: string;
    event_name: string;
    event_date: string | null;
    event_level: string;
    videos_allowed: boolean;
  }>(
    `select event_uuid, owner_uuid, event_id, event_name, event_date, event_level, videos_allowed
     from event where event_id = $1`,
    [eventId],
  );
  const event = found.rows[0];
  if (!event) {
    return "missing";
  }
  if (event.owner_uuid === accountId) {
    return { ...event, role: "owner" };
  }
  const editor = await pool.query(
    `select 1 from event_editor where event_uuid = $1 and account_id = $2`,
    [event.event_uuid, accountId],
  );
  if (!editor.rows[0]) {
    return "forbidden";
  }
  return { ...event, role: "editor" };
}

function publicId(request: FastifyRequest): string {
  const params = request.params as { event_id?: string };
  return params.event_id ?? "";
}

function newPublicId(): string {
  return Array.from(randomBytes(8), (byte) => alphabet[byte % alphabet.length]).join("");
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

async function sendMemberFile(
  options: ProductOptions,
  request: FastifyRequest,
  reply: FastifyReply,
  column: "object_key" | "thumbnail_key",
) {
  const member = await requireMember(options, request, reply);
  if (!member) {
    return;
  }
  const params = z.object({ id: z.uuid() }).safeParse(request.params);
  if (!params.success) {
    return reply.code(400).send({ error: "invalid_request" });
  }
  const found = await options.pool.query<{
    object_key: string | null;
    thumbnail_key: string | null;
    event_id: string;
  }>(
    `select object_key, thumbnail_key, event_id from user_asset where id = $1 and deleted = 0`,
    [params.data.id],
  );
  const asset = found.rows[0];
  if (!asset) {
    return reply.code(404).send({ error: "not_found" });
  }
  const event = await loadEvent(options.pool, asset.event_id, member.id);
  if (event === "missing") {
    return reply.code(404).send({ error: "not_found" });
  }
  if (event === "forbidden") {
    return reply.code(403).send({ error: "forbidden" });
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
