import { z } from "zod";

export const guestFieldTypes = ["text", "number", "email", "phone", "list"] as const;
export type GuestFieldType = (typeof guestFieldTypes)[number];

const attachToSchema = z
  .object({
    caption_title: z.boolean().optional(),
    caption_subtitle: z.boolean().optional(),
    file_name: z.boolean().optional(),
  })
  .strict()
  .optional();

export const guestFieldSchema = z
  .object({
    id: z.uuid(),
    position: z.number().int().min(0),
    title: z.string().min(1).max(200),
    type: z.enum(guestFieldTypes),
    prompt: z.string().max(500).optional(),
    required: z.boolean().optional(),
    min_length: z.number().int().min(0).optional(),
    max_length: z.number().int().min(1).optional(),
    pattern: z.string().max(200).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().positive().optional(),
    list_options: z.array(z.string().min(1).max(200)).max(50).optional(),
    allow_other: z.boolean().optional(),
    attach_to: attachToSchema,
  })
  .strict()
  .superRefine((field, ctx) => {
    if (field.type === "text") {
      if (field.min_length !== undefined && field.max_length !== undefined && field.min_length > field.max_length) {
        ctx.addIssue({ code: "custom", message: "invalid_text_length", path: ["max_length"] });
      }
      if (field.pattern) {
        try {
          new RegExp(field.pattern);
        } catch {
          ctx.addIssue({ code: "custom", message: "invalid_pattern", path: ["pattern"] });
        }
      }
    }
    if (field.type === "number") {
      if (field.min !== undefined && field.max !== undefined && field.min > field.max) {
        ctx.addIssue({ code: "custom", message: "invalid_number_range", path: ["max"] });
      }
    }
    if (field.type === "list") {
      if (!field.list_options || field.list_options.length === 0) {
        ctx.addIssue({ code: "custom", message: "list_options_required", path: ["list_options"] });
      }
    }
  });

export const guestFieldsSchema = z.array(guestFieldSchema).max(30);

export type GuestField = z.infer<typeof guestFieldSchema>;

export type GuestAnswers = Record<string, string | number>;

export function parseGuestFields(value: unknown): GuestField[] | null {
  const parsed = guestFieldsSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function validateGuestAnswers(
  fields: GuestField[],
  answers: GuestAnswers | null | undefined,
): { ok: true; data: GuestAnswers } | { ok: false; error: string } {
  const incoming = answers ?? {};
  const known = new Set(fields.map((field) => field.id));
  for (const key of Object.keys(incoming)) {
    if (!known.has(key)) {
      return { ok: false, error: "unknown_field" };
    }
  }
  const data: GuestAnswers = {};
  const sorted = [...fields].sort((a, b) => a.position - b.position);
  for (const field of sorted) {
    const raw = incoming[field.id];
    const missing = raw === undefined || raw === null || raw === "";
    if (missing) {
      if (field.required) {
        return { ok: false, error: "field_required" };
      }
      continue;
    }
    if (field.type === "number") {
      const value = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(value)) {
        return { ok: false, error: "invalid_number" };
      }
      if (field.min !== undefined && value < field.min) {
        return { ok: false, error: "invalid_number" };
      }
      if (field.max !== undefined && value > field.max) {
        return { ok: false, error: "invalid_number" };
      }
      if (field.step !== undefined && field.min !== undefined) {
        const steps = (value - field.min) / field.step;
        if (Math.abs(steps - Math.round(steps)) > 1e-9) {
          return { ok: false, error: "invalid_number" };
        }
      }
      data[field.id] = value;
      continue;
    }
    if (typeof raw !== "string") {
      return { ok: false, error: "invalid_answer" };
    }
    const value = raw.trim();
    if (field.type === "text") {
      if (field.min_length !== undefined && value.length < field.min_length) {
        return { ok: false, error: "invalid_text" };
      }
      if (field.max_length !== undefined && value.length > field.max_length) {
        return { ok: false, error: "invalid_text" };
      }
      if (field.pattern && !new RegExp(field.pattern).test(value)) {
        return { ok: false, error: "invalid_text" };
      }
      data[field.id] = value;
      continue;
    }
    if (field.type === "email") {
      if (!z.email().safeParse(value).success) {
        return { ok: false, error: "invalid_email" };
      }
      data[field.id] = value;
      continue;
    }
    if (field.type === "phone") {
      if (!/^\+?[0-9][0-9\s().-]{5,}$/.test(value)) {
        return { ok: false, error: "invalid_phone" };
      }
      data[field.id] = value;
      continue;
    }
    if (field.type === "list") {
      const options = field.list_options ?? [];
      if (!options.includes(value) && !field.allow_other) {
        return { ok: false, error: "invalid_list" };
      }
      data[field.id] = value;
    }
  }
  return { ok: true, data };
}
