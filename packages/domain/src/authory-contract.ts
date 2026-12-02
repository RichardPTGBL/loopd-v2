import { z } from "zod";

export const authoryScopes = "events.read media.read";

export const loopdFolderSchema = z.object({
  name: z.string().min(1),
  count: z.number().int().nonnegative(),
});

export const loopdEventSchema = z.object({
  event_id: z.uuid(),
  name: z.string().min(1),
  event_date: z.string().nullable(),
  media_count: z.number().int().nonnegative(),
  folders: z.array(loopdFolderSchema),
});

export const eventListResponseSchema = z.object({
  items: z.array(loopdEventSchema),
});

export const loopdMediaItemSchema = z.object({
  external_id: z.string().min(1),
  kind: z.enum(["photo", "video", "text_post"]),
  filename: z.string().nullable(),
  mime_type: z.string().min(1),
  bytes: z.number().int().positive().nullable(),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
  taken_at: z.string().nullable(),
  contributor_name: z.string().nullable(),
  folder: z.string().nullable(),
  source_url: z.url(),
  source_url_requires_auth: z.boolean(),
  thumbnail_url: z.url(),
  thumbnail_url_requires_auth: z.boolean(),
});

export const mediaListResponseSchema = z.object({
  items: z.array(loopdMediaItemSchema),
  next_cursor: z.string().nullable(),
});

export const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.literal("Bearer"),
  expires_in: z.number().int().positive(),
  refresh_token: z.string().min(1),
  scope: z.string().min(1),
  loopd_account_id: z.uuid(),
});

export const errorBodySchema = z.object({
  error: z.string().min(1),
  error_description: z.string().optional(),
});
