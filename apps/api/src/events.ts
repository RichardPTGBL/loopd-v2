import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { addUtcDays, eventActiveDays, guestFieldsSchema, limitsFor, type GuestField, type PlanLimits } from "@loopd/domain";
import { z } from "zod";
import type { Pool } from "./db";
import {
  createInviteMailerFromEnv,
  createInviteSmsFromEnv,
  deliverInvite,
  inviteUrlFor,
  type DeliveryStatus,
  type InviteMailer,
  type InviteSmsSender,
} from "./invite-delivery";
import { brandingKey, objectKey, sourceKey, thumbnailKey, type ObjectStore } from "./objects";
import { storePhoto } from "./photos";
import type { LoopdAuth } from "./auth/create-auth";
import { hasSessionCookie, resolveAccountId } from "./session";
import {
  agencyBundleStorageAllows,
  effectiveEventStorageCap,
  type AgencyBundleMap,
} from "./storage-limits";

const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

const eventTypes = ["Wedding", "Party", "Conference", "Birthday", "Other"] as const;
const locales = ["en", "fr", "es", "de", "ru", "vi", "it", "hi", "ar", "pl", "tr"] as const;

const createEventBody = z.object({
  event_name: z.string().min(1),
  event_date: z.iso.date().nullable().optional(),
  event_type: z.enum(eventTypes).optional(),
});

const updateEventBody = z.object({
  event_name: z.string().min(1).optional(),
  event_date: z.iso.date().nullable().optional(),
  event_type: z.enum(eventTypes).optional(),
  locale: z.enum(locales).optional(),
  theme_colour: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  theme_shade: z.boolean().optional(),
  image_seconds: z.number().int().min(3).max(15).optional(),
  video_seconds: z.number().int().min(3).max(15).optional(),
  side_images: z.boolean().optional(),
  qr_code: z.boolean().optional(),
  video_sound: z.boolean().optional(),
  captions: z.boolean().optional(),
  approval_needed: z.boolean().optional(),
  photos_allowed: z.boolean().optional(),
  videos_allowed: z.boolean().optional(),
  text_posts_allowed: z.boolean().optional(),
  album_rights: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  guest_download: z.boolean().optional(),
  public_upload: z.boolean().optional(),
  wall_opacity: z.number().int().min(0).max(100).optional(),
  wall_blur: z.number().int().min(0).max(100).optional(),
  remove_branding: z.boolean().optional(),
  custom_datafields: guestFieldsSchema.optional(),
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

const updateFileBody = z.object({
  id: z.uuid(),
  note: z.string().max(2_000),
});

const fileStatusBody = z
  .object({
    event_id: z.string().length(8),
    ids: z.array(z.uuid()).min(1).optional(),
    approved: z.union([z.literal(0), z.literal(1)]).optional(),
    asset_visible: z.union([z.literal(0), z.literal(1)]).optional(),
    deleted: z.union([z.literal(0), z.literal(1)]).optional(),
    approve_all: z.boolean().optional(),
  })
  .refine(
    (body) =>
      body.approve_all === true ||
      (body.ids !== undefined &&
        (body.approved !== undefined || body.asset_visible !== undefined || body.deleted !== undefined)),
    { message: "status_required" },
  );

const brandingKinds = ["logo", "album_background", "wall_background", "welcome_background"] as const;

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
  event_type: string;
  event_level: string;
  event_status: string;
  event_start_at: Date | null;
  event_end_at: Date | null;
  locale: string;
  theme_colour: string;
  theme_shade: boolean;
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
  wall_opacity: number;
  wall_blur: number;
  remove_branding: boolean;
  event_logo: string | null;
  album_background: string | null;
  wall_background: string | null;
  welcome_background: string | null;
  welcome_title: string | null;
  welcome_description: string;
  welcome_submit: string;
  guest_consent_message: string;
  guest_terms_link: string | null;
  guest_require_consent: boolean;
  custom_datafields: GuestField[];
  role: "owner" | "editor";
};

const welcomeScreenBody = z.object({
  welcome_title: z.string().max(200).nullable().optional(),
  welcome_description: z.string().max(2_000).optional(),
  welcome_submit: z.string().min(1).max(100).optional(),
  guest_consent_message: z.string().max(2_000).optional(),
  guest_terms_link: z.union([z.url(), z.literal(""), z.null()]).optional(),
  guest_require_consent: z.boolean().optional(),
});

const brandingColumn: Record<(typeof brandingKinds)[number], "event_logo" | "album_background" | "wall_background" | "welcome_background"> = {
  logo: "event_logo",
  album_background: "album_background",
  wall_background: "wall_background",
  welcome_background: "welcome_background",
};

export type ProductOptions = {
  pool: Pool;
  sessionSecret: string;
  auth?: LoopdAuth;
  objectStore: ObjectStore;
  webUrl?: string;
  inviteMailer?: InviteMailer;
  inviteSms?: InviteSmsSender;
  plans?: Record<string, PlanLimits>;
  /** Test override for E-15e bundle storage caps. */
  agencyBundles?: AgencyBundleMap;
  enqueueThumbnail?: (assetId: string) => Promise<void>;
  enqueueVideo?: (assetId: string) => Promise<void>;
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
        const startAt = new Date();
        const endAt = addUtcDays(startAt, eventActiveDays.free);
        const created = await options.pool.query<{
          event_uuid: string;
          event_id: string;
          event_name: string;
          event_date: string | null;
          event_level: string;
          event_status: string;
          event_start_at: Date;
          event_end_at: Date;
        }>(
          `insert into event (
             event_uuid, owner_uuid, event_id, event_name, event_date,
             event_start_at, event_end_at, event_status
           )
           values ($1, $2, $3, $4, $5, $6, $7, 'active')
           returning event_uuid, event_id, event_name, event_date, event_level,
                     event_status, event_start_at, event_end_at`,
          [
            crypto.randomUUID(),
            member.id,
            newPublicId(),
            body.data.event_name,
            body.data.event_date ?? null,
            startAt.toISOString(),
            endAt.toISOString(),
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
              e.event_status, e.event_start_at, e.event_end_at,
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
    return presentEvent(event);
  });

  app.post("/events/:event_id/assets", async (request, reply) => {
    const event = await editableEvent(options, request, reply);
    if (!event) {
      return;
    }
    if (!request.isMultipart()) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const form = request.body as {
      file?: { filename?: string; mimetype?: string; toBuffer?: () => Promise<Buffer> };
      kind?: { value?: unknown };
    };
    const kindValue = typeof form.kind?.value === "string" ? form.kind.value : null;
    const kind = z.enum(brandingKinds).safeParse(kindValue);
    if (!form.file?.toBuffer || !kind.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const plan = planForBranding(event.event_level, kind.data);
    if (plan) {
      return reply.code(403).send({ error: "plan_required", plan });
    }
    const input = await form.file.toBuffer();
    const mimeType = form.file.mimetype ?? "application/octet-stream";
    if (!mimeType.startsWith("image/")) {
      return reply.code(400).send({ error: "invalid_image" });
    }
    let stored: { body: Buffer; mimeType: string };
    try {
      stored = await storePhoto(input, event.event_level, options.plans?.[event.event_level], mimeType);
    } catch {
      return reply.code(400).send({ error: "invalid_image" });
    }
    const key = brandingKey(event.owner_uuid, event.event_uuid, kind.data);
    const column = brandingColumn[kind.data];
    await options.objectStore.put(key, stored.body, stored.mimeType);
    await options.pool.query(
      `update event set ${column} = $2, updated_at = now() where event_uuid = $1`,
      [event.event_uuid, key],
    );
    return reply.code(201).send({
      kind: kind.data,
      bytes: stored.body.length,
      content_path: `/events/${event.event_id}/assets/${kind.data}`,
    });
  });

  app.get("/events/:event_id/assets/:kind", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const params = z
      .object({ event_id: z.string().length(8), kind: z.enum(brandingKinds) })
      .safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const event = await loadEvent(options.pool, params.data.event_id, member.id);
    if (event === "missing") {
      return reply.code(404).send({ error: "not_found" });
    }
    if (event === "forbidden") {
      return reply.code(403).send({ error: "forbidden" });
    }
    const key = event[brandingColumn[params.data.kind]];
    if (!key) {
      return reply.code(404).send({ error: "not_found" });
    }
    const stored = await options.objectStore.get(key);
    if (!stored) {
      return reply.code(404).send({ error: "not_stored" });
    }
    return reply.type(stored.contentType).send(stored.body);
  });

  app.put("/events/:event_id/welcome-screen", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const body = welcomeScreenBody.safeParse(request.body);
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
    const data = body.data;
    const terms =
      data.guest_terms_link === "" || data.guest_terms_link === null ? null : (data.guest_terms_link ?? null);
    await options.pool.query(
      `update event
       set welcome_title = case when $2::boolean then $3 else welcome_title end,
           welcome_description = coalesce($4, welcome_description),
           welcome_submit = coalesce($5, welcome_submit),
           guest_consent_message = coalesce($6, guest_consent_message),
           guest_terms_link = case when $7::boolean then $8 else guest_terms_link end,
           guest_require_consent = case when $9::boolean then $10 else guest_require_consent end,
           updated_at = now()
       where event_uuid = $1`,
      [
        event.event_uuid,
        data.welcome_title !== undefined,
        data.welcome_title ?? null,
        data.welcome_description ?? null,
        data.welcome_submit ?? null,
        data.guest_consent_message ?? null,
        data.guest_terms_link !== undefined,
        terms,
        data.guest_require_consent !== undefined,
        data.guest_require_consent ?? false,
      ],
    );
    const saved = await loadEvent(options.pool, event.event_id, member.id);
    return saved === "missing" || saved === "forbidden" ? { event_id: event.event_id } : presentEvent(saved);
  });

  app.get("/guest/:event_id/csv", async (request, reply) => {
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
    const guests = await options.pool.query<{
      id: string;
      name: string;
      email: string;
      marketing_opt_in: boolean;
      custom_data: unknown;
      created_at: string;
    }>(
      `select id, name, email, marketing_opt_in, custom_data, created_at
       from event_guest where event_uuid = $1 order by created_at`,
      [event.event_uuid],
    );
    const lines = [
      csvLine(["Name", "Email", "Marketing Opt-In", "Event ID", "Timestamp", "Guest ID", "Custom Data"]),
      ...guests.rows.map((guest) =>
        csvLine([
          guest.name,
          guest.email,
          guest.marketing_opt_in ? "true" : "false",
          event.event_id,
          guest.created_at,
          guest.id,
          JSON.stringify(guest.custom_data ?? {}),
        ]),
      ),
    ];
    return reply
      .header("content-disposition", `attachment; filename="guests-${event.event_id}.csv"`)
      .type("text/csv; charset=utf-8")
      .send(`${lines.join("\n")}\n`);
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
    const blocked = planForChange(event, body.data);
    if (blocked) {
      return reply.code(403).send({ error: "plan_required", plan: blocked });
    }
    const data = body.data;
    const updated = await options.pool.query(
      `update event
       set event_name = coalesce($2, event_name),
           event_date = case when $3::boolean then $4::date else event_date end,
           event_type = coalesce($5, event_type),
           locale = coalesce($6, locale),
           theme_colour = coalesce($7, theme_colour),
           theme_shade = case when $8::boolean then $9 else theme_shade end,
           image_seconds = coalesce($10, image_seconds),
           video_seconds = coalesce($11, video_seconds),
           side_images = case when $12::boolean then $13 else side_images end,
           qr_code = case when $14::boolean then $15 else qr_code end,
           video_sound = case when $16::boolean then $17 else video_sound end,
           captions = case when $18::boolean then $19 else captions end,
           approval_needed = case when $20::boolean then $21 else approval_needed end,
           photos_allowed = case when $22::boolean then $23 else photos_allowed end,
           videos_allowed = case when $24::boolean then $25 else videos_allowed end,
           text_posts_allowed = case when $26::boolean then $27 else text_posts_allowed end,
           album_rights = coalesce($28, album_rights),
           guest_download = case when $29::boolean then $30 else guest_download end,
           public_upload = case when $31::boolean then $32 else public_upload end,
           wall_opacity = coalesce($33, wall_opacity),
           wall_blur = coalesce($34, wall_blur),
           remove_branding = case when $35::boolean then $36 else remove_branding end,
           custom_datafields = case when $37::boolean then $38::jsonb else custom_datafields end,
           updated_at = now()
       where event_uuid = $1
       returning event_uuid, event_id, event_name, event_date, event_level`,
      [
        event.event_uuid,
        data.event_name ?? null,
        data.event_date !== undefined,
        data.event_date ?? null,
        data.event_type ?? null,
        data.locale ?? null,
        data.theme_colour ?? null,
        data.theme_shade !== undefined,
        data.theme_shade ?? false,
        data.image_seconds ?? null,
        data.video_seconds ?? null,
        data.side_images !== undefined,
        data.side_images ?? false,
        data.qr_code !== undefined,
        data.qr_code ?? false,
        data.video_sound !== undefined,
        data.video_sound ?? false,
        data.captions !== undefined,
        data.captions ?? false,
        data.approval_needed !== undefined,
        data.approval_needed ?? false,
        data.photos_allowed !== undefined,
        data.photos_allowed ?? false,
        data.videos_allowed !== undefined,
        data.videos_allowed ?? false,
        data.text_posts_allowed !== undefined,
        data.text_posts_allowed ?? false,
        data.album_rights ?? null,
        data.guest_download !== undefined,
        data.guest_download ?? false,
        data.public_upload !== undefined,
        data.public_upload ?? false,
        data.wall_opacity ?? null,
        data.wall_blur ?? null,
        data.remove_branding !== undefined,
        data.remove_branding ?? false,
        data.custom_datafields !== undefined,
        data.custom_datafields !== undefined ? JSON.stringify(data.custom_datafields) : null,
      ],
    );
    const saved = await loadEvent(options.pool, event.event_id, member.id);
    return saved === "missing" || saved === "forbidden" ? updated.rows[0] : presentEvent(saved);
  });

  app.get("/events/:event_id/editors", async (request, reply) => {
    const event = await editableEvent(options, request, reply);
    if (!event) {
      return;
    }
    const editors = await options.pool.query<{ account_id: string; account_name: string; role: string }>(
      `select account.id as account_id, account.account_name, 'editor' as role
       from event_editor editor
       join account on account.id = editor.account_id
       where editor.event_uuid = $1
       order by account.account_name`,
      [event.event_uuid],
    );
    const owner = await options.pool.query<{ account_id: string; account_name: string }>(
      `select id as account_id, account_name from account where id = $1`,
      [event.owner_uuid],
    );
    return {
      items: [
        { ...owner.rows[0], role: "owner" },
        ...editors.rows,
      ],
    };
  });

  app.delete("/events/:event_id/editors/:editor_id", async (request, reply) => {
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
    const params = z.object({ editor_id: z.uuid() }).safeParse(request.params);
    if (!params.success || params.data.editor_id === event.owner_uuid) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const removed = await options.pool.query(
      `delete from event_editor where event_uuid = $1 and account_id = $2 returning account_id`,
      [event.event_uuid, params.data.editor_id],
    );
    if (!removed.rows[0]) {
      return reply.code(404).send({ error: "not_found" });
    }
    await writeAudit(options.pool, event.event_uuid, member.id, "remove_editor", params.data.editor_id, "editor", "removed");
    return reply.code(204).send();
  });

  app.get("/events/:event_id/invites", async (request, reply) => {
    const event = await editableEvent(options, request, reply);
    if (!event) {
      return;
    }
    const invites = await options.pool.query<{
      id: string;
      email: string;
      phone: string;
      status: string;
      email_delivery: DeliveryStatus;
      sms_delivery: DeliveryStatus;
      last_sent_at: string | null;
      created_at: string;
    }>(
      `select id, email, phone, status, email_delivery, sms_delivery, last_sent_at, created_at
       from event_invite where event_uuid = $1 order by created_at`,
      [event.event_uuid],
    );
    return { items: invites.rows };
  });

  app.post("/events/:event_id/invites", async (request, reply) => {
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
    const body = z.object({ email: z.email(), phone: z.string().min(1) }).safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const id = crypto.randomUUID();
    await options.pool.query(
      `insert into event_invite (id, event_uuid, email, phone) values ($1, $2, $3, $4)`,
      [id, event.event_uuid, body.data.email, body.data.phone],
    );
    await writeAudit(options.pool, event.event_uuid, member.id, "create_invite", body.data.email, null, "pending");
    const delivery = await sendInviteChannels(options, {
      inviteId: id,
      email: body.data.email,
      phone: body.data.phone,
      eventName: event.event_name,
      eventId: event.event_id,
      attemptKey: id,
    });
    return reply.code(201).send({
      id,
      email: body.data.email,
      phone: body.data.phone,
      status: "pending",
      email_delivery: delivery.email.status,
      sms_delivery: delivery.sms.status,
      delivery: summarizeDelivery(delivery.email.status, delivery.sms.status),
    });
  });

  app.post("/events/:event_id/invites/:invite_id/send", async (request, reply) => {
    const event = await editableEvent(options, request, reply);
    if (!event) {
      return;
    }
    const params = z.object({ invite_id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const found = await options.pool.query<{
      id: string;
      email: string;
      phone: string;
      status: string;
    }>(
      `select id, email, phone, status from event_invite where id = $1 and event_uuid = $2`,
      [params.data.invite_id, event.event_uuid],
    );
    const invite = found.rows[0];
    if (!invite) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (invite.status !== "pending") {
      return reply.code(400).send({ error: "invite_not_pending" });
    }
    const delivery = await sendInviteChannels(options, {
      inviteId: invite.id,
      email: invite.email,
      phone: invite.phone,
      eventName: event.event_name,
      eventId: event.event_id,
      attemptKey: `${invite.id}/resend/${crypto.randomUUID()}`,
    });
    return {
      id: invite.id,
      email: invite.email,
      phone: invite.phone,
      status: invite.status,
      email_delivery: delivery.email.status,
      sms_delivery: delivery.sms.status,
      delivery: summarizeDelivery(delivery.email.status, delivery.sms.status),
    };
  });

  app.delete("/events/:event_id/invites/:invite_id", async (request, reply) => {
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
    const params = z.object({ invite_id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const updated = await options.pool.query<{ id: string; email: string; status: string }>(
      `update event_invite
       set status = 'revoked'
       where id = $1 and event_uuid = $2 and status = 'pending'
       returning id, email, status`,
      [params.data.invite_id, event.event_uuid],
    );
    const invite = updated.rows[0];
    if (!invite) {
      return reply.code(404).send({ error: "not_found" });
    }
    await writeAudit(options.pool, event.event_uuid, member.id, "revoke_invite", invite.email, "pending", "revoked");
    return reply.code(204).send();
  });

  app.get("/invites/:invite_id", async (request, reply) => {
    const params = z.object({ invite_id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const found = await loadInvite(options.pool, params.data.invite_id);
    if (!found) {
      return reply.code(404).send({ error: "not_found" });
    }
    const memberId = await resolveAccountId({
      cookieHeader: request.headers.cookie,
      sessionSecret: options.sessionSecret,
      auth: options.auth,
    });
    let signedIn = false;
    let emailMatch = false;
    let alreadyEditor = false;
    let isOwner = false;
    if (memberId) {
      signedIn = true;
      const account = await options.pool.query<{ email: string | null }>(
        `select email from account where id = $1`,
        [memberId],
      );
      emailMatch = emailsMatch(account.rows[0]?.email, found.email);
      isOwner = memberId === found.owner_uuid;
      const editor = await options.pool.query(
        `select 1 from event_editor where event_uuid = $1 and account_id = $2`,
        [found.event_uuid, memberId],
      );
      alreadyEditor = Boolean(editor.rows[0]);
    }
    return {
      id: found.id,
      status: found.status,
      email: found.email,
      event_id: found.event_id,
      event_name: found.event_name,
      signed_in: signedIn,
      email_match: emailMatch,
      already_editor: alreadyEditor,
      is_owner: isOwner,
      can_accept: signedIn && found.status === "pending" && emailMatch && !isOwner,
    };
  });

  app.post("/invites/:invite_id/accept", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const params = z.object({ invite_id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const client = await options.pool.connect();
    try {
      await client.query("begin");
      const found = await client.query<{
        id: string;
        email: string;
        status: string;
        event_uuid: string;
        event_id: string;
        event_name: string;
        owner_uuid: string;
      }>(
        `select invite.id, invite.email, invite.status, event.event_uuid, event.event_id, event.event_name, event.owner_uuid
         from event_invite invite
         join event on event.event_uuid = invite.event_uuid
         where invite.id = $1
         for update of invite`,
        [params.data.invite_id],
      );
      const invite = found.rows[0];
      if (!invite) {
        await client.query("rollback");
        return reply.code(404).send({ error: "not_found" });
      }
      if (invite.status === "revoked") {
        await client.query("rollback");
        return reply.code(400).send({ error: "invite_revoked" });
      }
      if (invite.owner_uuid === member.id) {
        await client.query("rollback");
        return reply.code(400).send({ error: "cannot_accept_own_event" });
      }
      const account = await client.query<{ email: string | null }>(
        `select email from account where id = $1`,
        [member.id],
      );
      if (!emailsMatch(account.rows[0]?.email, invite.email)) {
        await client.query("rollback");
        return reply.code(403).send({ error: "email_mismatch" });
      }
      const alreadyEditor = await client.query(
        `select 1 from event_editor where event_uuid = $1 and account_id = $2`,
        [invite.event_uuid, member.id],
      );
      if (invite.status === "accepted") {
        await client.query("rollback");
        if (alreadyEditor.rows[0]) {
          return {
            id: invite.id,
            status: "accepted",
            event_id: invite.event_id,
            event_name: invite.event_name,
            role: "editor" as const,
          };
        }
        return reply.code(400).send({ error: "invite_not_pending" });
      }
      if (invite.status !== "pending") {
        await client.query("rollback");
        return reply.code(400).send({ error: "invite_not_pending" });
      }
      await client.query(
        `insert into event_editor (event_uuid, account_id) values ($1, $2)
         on conflict (event_uuid, account_id) do nothing`,
        [invite.event_uuid, member.id],
      );
      await client.query(`update event_invite set status = 'accepted' where id = $1`, [invite.id]);
      await client.query(
        `insert into event_audit (id, event_uuid, actor_id, action, subject, before_status, after_status)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [crypto.randomUUID(), invite.event_uuid, member.id, "accept_invite", invite.email, "pending", "accepted"],
      );
      await client.query("commit");
      return {
        id: invite.id,
        status: "accepted",
        event_id: invite.event_id,
        event_name: invite.event_name,
        role: "editor" as const,
      };
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  });

  app.get("/events/:event_id/audit", async (request, reply) => {
    const event = await editableEvent(options, request, reply);
    if (!event) {
      return;
    }
    const rows = await options.pool.query(
      `select id, actor_id, action, subject, before_status, after_status, created_at
       from event_audit where event_uuid = $1 order by created_at`,
      [event.event_uuid],
    );
    return { items: rows.rows };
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
        if (!options.enqueueVideo) {
          return reply.code(400).send({ error: "video_processing_unavailable" });
        }
        const limits = options.plans?.[event.event_level] ?? limitsFor(event.event_level);
        if (input.length > limits.videoBytes) {
          return reply.code(400).send({ error: "video_too_large" });
        }
        const saved = await saveAsset(options, event, {
          folderId,
          filename: form.file.filename ?? null,
          contentType: "video",
          mimeType,
          body: input,
        });
        if ("error" in saved) {
          return reply.code(saved.error === "not_found" ? 404 : 400).send({ error: saved.error });
        }
        return reply.code(201).send(saved);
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
      note: string | null;
      approved: number;
      asset_visible: number;
      deleted: number;
    }>(
      `select a.id, a.content_type, a.filename, a.bytes, a.folder_id, f.name as folder, a.thumbnail_key,
              a.note, a.approved, a.asset_visible, a.deleted
       from user_asset a
       left join event_folder f on f.id = a.folder_id
       where a.event_uuid = $1
       order by a.created_at desc`,
      [event.event_uuid],
    );
    return {
      captions: event.captions,
      items: assets.rows.map((asset) => ({
        id: asset.id,
        content_type: asset.content_type,
        filename: asset.filename,
        bytes: asset.bytes,
        folder_id: asset.folder_id,
        folder: asset.folder,
        note: asset.note,
        approved: asset.approved,
        asset_visible: asset.asset_visible,
        deleted: asset.deleted,
        group: mediaGroup(asset),
        thumbnail_path: asset.thumbnail_key ? `/file/${asset.id}/thumbnail` : null,
        content_path: `/file/${asset.id}/bytes`,
      })),
    };
  });

  app.put("/file", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const body = updateFileBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const updated = await options.pool.query<{
      id: string;
      note: string | null;
      event_id: string;
    }>(
      `update user_asset asset
       set note = $2, updated_at = now()
       from event
       where asset.id = $1
         and asset.event_uuid = event.event_uuid
         and (event.owner_uuid = $3 or exists (
           select 1 from event_editor editor
           where editor.event_uuid = event.event_uuid and editor.account_id = $3
         ))
       returning asset.id, asset.note, asset.event_id`,
      [body.data.id, body.data.note, member.id],
    );
    const asset = updated.rows[0];
    if (!asset) {
      return reply.code(404).send({ error: "not_found" });
    }
    return { id: asset.id, note: asset.note };
  });

  app.put("/file/status", async (request, reply) => {
    const member = await requireMember(options, request, reply);
    if (!member) {
      return;
    }
    const body = fileStatusBody.safeParse(request.body);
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
    if (body.data.approve_all) {
      const waiting = await options.pool.query<{ id: string }>(
        `update user_asset
         set approved = 1, updated_at = now()
         where event_uuid = $1 and approved = 0 and deleted = 0
         returning id`,
        [event.event_uuid],
      );
      return { updated: waiting.rows.map((row) => row.id) };
    }
    const updated = await options.pool.query<{ id: string }>(
      `update user_asset
       set approved = coalesce($3, approved),
           asset_visible = coalesce($4, asset_visible),
           deleted = coalesce($5, deleted),
           updated_at = now()
       where event_uuid = $1 and id = any($2::uuid[])
       returning id`,
      [
        event.event_uuid,
        body.data.ids ?? [],
        body.data.approved ?? null,
        body.data.asset_visible ?? null,
        body.data.deleted ?? null,
      ],
    );
    return { updated: updated.rows.map((row) => row.id) };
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
    // Soft-delete only. Retention worker hard-purges objects after TTL (O-4 / W-1).
    const assets = await options.pool.query<{ id: string }>(
      `update user_asset asset
       set deleted = 1, updated_at = now()
       from event
       where asset.id = any($1::uuid[])
         and asset.event_uuid = event.event_uuid
         and (event.owner_uuid = $2 or exists (
           select 1 from event_editor editor
           where editor.event_uuid = event.event_uuid and editor.account_id = $2
         ))
       returning asset.id`,
      [body.data.ids, member.id],
    );
    return { deleted: assets.rows.map((asset) => asset.id) };
  });
}

async function saveAsset(
  options: ProductOptions,
  event: EventRole,
  asset: {
    folderId?: string | null;
    filename: string | null;
    contentType: "photo" | "text_post" | "video";
    mimeType: string;
    body: Buffer;
  },
): Promise<
  | { id: string; content_type: string; bytes: number; object_key: string | null; status?: string }
  | { error: string }
> {
  const limits = options.plans?.[event.event_level] ?? limitsFor(event.event_level);
  const assetId = crypto.randomUUID();
  const key =
    asset.contentType === "video"
      ? sourceKey(event.owner_uuid, event.event_uuid, assetId)
      : objectKey(event.owner_uuid, event.event_uuid, assetId);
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
    if (asset.contentType === "video") {
      await client.query(
        `insert into user_asset (
           id, account_id, event_uuid, event_id, folder_id, filename, content_type, mime_type, bytes, source_key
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
    } else {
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
      // The photo is already stored. A later delivery can write the thumbnail.
    }
  }
  if (asset.contentType === "video") {
    try {
      await options.enqueueVideo?.(assetId);
    } catch {
      // Source is stored. A later worker delivery can finish the MP4.
    }
    return {
      id: assetId,
      content_type: asset.contentType,
      bytes: asset.body.length,
      object_key: null,
      status: "processing",
    };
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
  const accountId = await resolveAccountId({
    cookieHeader: request.headers.cookie,
    sessionSecret: options.sessionSecret,
    auth: options.auth,
  });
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
  const found = await pool.query<Omit<EventRole, "role">>(
    `select event_uuid, owner_uuid, event_id, event_name, event_date, event_type, event_level,
            event_status, event_start_at, event_end_at, locale,
            theme_colour, theme_shade, image_seconds, video_seconds, side_images, qr_code, video_sound,
            captions, approval_needed, photos_allowed, videos_allowed, text_posts_allowed, album_rights,
            guest_download, public_upload, wall_opacity, wall_blur, remove_branding,
            event_logo, album_background, wall_background, welcome_background,
            welcome_title, welcome_description, welcome_submit, guest_consent_message, guest_terms_link,
            guest_require_consent, custom_datafields
     from event where event_id = $1`,
    [eventId],
  );
  const event = found.rows[0];
  if (!event) {
    return "missing";
  }
  const custom_datafields = normalizeFields(event.custom_datafields);
  if (event.owner_uuid === accountId) {
    return { ...event, custom_datafields, role: "owner" };
  }
  const editor = await pool.query(
    `select 1 from event_editor where event_uuid = $1 and account_id = $2`,
    [event.event_uuid, accountId],
  );
  if (!editor.rows[0]) {
    return "forbidden";
  }
  return { ...event, custom_datafields, role: "editor" };
}

function normalizeFields(value: unknown): GuestField[] {
  const parsed = guestFieldsSchema.safeParse(value ?? []);
  return parsed.success ? parsed.data : [];
}

function publicId(request: FastifyRequest): string {
  const params = request.params as { event_id?: string };
  return params.event_id ?? "";
}

function emailsMatch(left: string | null | undefined, right: string): boolean {
  return Boolean(left && left.trim().toLowerCase() === right.trim().toLowerCase());
}

async function loadInvite(pool: Pool, inviteId: string) {
  const found = await pool.query<{
    id: string;
    email: string;
    status: string;
    event_uuid: string;
    event_id: string;
    event_name: string;
    owner_uuid: string;
  }>(
    `select invite.id, invite.email, invite.status, event.event_uuid, event.event_id, event.event_name, event.owner_uuid
     from event_invite invite
     join event on event.event_uuid = invite.event_uuid
     where invite.id = $1`,
    [inviteId],
  );
  return found.rows[0] ?? null;
}

function newPublicId(): string {
  return Array.from(randomBytes(8), (byte) => alphabet[byte % alphabet.length]).join("");
}

async function writeAudit(
  pool: Pool,
  eventUuid: string,
  actorId: string,
  action: string,
  subject: string,
  beforeStatus: string | null,
  afterStatus: string | null,
) {
  await pool.query(
    `insert into event_audit (id, event_uuid, actor_id, action, subject, before_status, after_status)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [crypto.randomUUID(), eventUuid, actorId, action, subject, beforeStatus, afterStatus],
  );
}

async function sendInviteChannels(
  options: ProductOptions,
  input: {
    inviteId: string;
    email: string;
    phone: string;
    eventName: string;
    eventId: string;
    attemptKey: string;
  },
) {
  const webUrl = options.webUrl ?? process.env.WEB_URL ?? "http://127.0.0.1:3000";
  const mailer = options.inviteMailer ?? createInviteMailerFromEnv();
  const sms = options.inviteSms ?? createInviteSmsFromEnv();
  const delivery = await deliverInvite(
    {
      inviteId: input.inviteId,
      email: input.email,
      phone: input.phone,
      eventName: input.eventName,
      eventId: input.eventId,
      inviteUrl: inviteUrlFor(webUrl, input.inviteId),
      attemptKey: input.attemptKey,
    },
    mailer,
    sms,
  );
  await options.pool.query(
    `update event_invite
     set email_delivery = $2,
         sms_delivery = $3,
         last_sent_at = now()
     where id = $1`,
    [input.inviteId, delivery.email.status, delivery.sms.status],
  );
  return delivery;
}

function summarizeDelivery(email: DeliveryStatus, sms: DeliveryStatus): DeliveryStatus | "partial" {
  if (email === "sent" && sms === "sent") {
    return "sent";
  }
  if (email === "not_configured" && sms === "not_configured") {
    return "not_configured";
  }
  if (email === "failed" || sms === "failed") {
    return email === "failed" && sms === "failed" ? "failed" : "partial";
  }
  return "partial";
}

function csvLine(values: string[]): string {
  return values
    .map((value) => {
      if (/[",\n\r]/.test(value)) {
        return `"${value.replaceAll('"', '""')}"`;
      }
      return value;
    })
    .join(",");
}

function planForChange(event: EventRole, patch: z.infer<typeof updateEventBody>): "plus" | "pro" | null {
  const rank = event.event_level === "pro" ? 2 : event.event_level === "plus" ? 1 : 0;
  const changed = (key: keyof typeof patch) => patch[key] !== undefined && patch[key] !== event[key];
  if ((changed("approval_needed") || changed("album_rights") || changed("guest_download") || changed("remove_branding")) && rank < 2) {
    return "pro";
  }
  if (
    (changed("photos_allowed") ||
      changed("videos_allowed") ||
      changed("text_posts_allowed") ||
      patch.custom_datafields !== undefined) &&
    rank < 1
  ) {
    return "plus";
  }
  return null;
}

function planForBranding(level: string, kind: (typeof brandingKinds)[number]): "plus" | "pro" | null {
  const rank = level === "pro" ? 2 : level === "plus" ? 1 : 0;
  if (kind === "logo" && rank < 2) {
    return "pro";
  }
  if (kind !== "logo" && rank < 1) {
    return "plus";
  }
  return null;
}

function presentEvent(event: EventRole) {
  return {
    ...event,
    event_logo: event.event_logo ? `/events/${event.event_id}/assets/logo` : null,
    album_background: event.album_background ? `/events/${event.event_id}/assets/album_background` : null,
    wall_background: event.wall_background ? `/events/${event.event_id}/assets/wall_background` : null,
    welcome_background: event.welcome_background
      ? `/events/${event.event_id}/assets/welcome_background`
      : null,
  };
}

function mediaGroup(asset: { approved: number; asset_visible: number; deleted: number }) {
  if (asset.deleted === 1) {
    return "deleted";
  }
  if (asset.approved === 0) {
    return "needs_approval";
  }
  if (asset.asset_visible === 0) {
    return "hidden";
  }
  return "published";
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
    `select object_key, thumbnail_key, event_id from user_asset where id = $1`,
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
