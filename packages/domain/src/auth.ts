import { z } from "zod";

export const passwordSchema = z.string().min(8).max(128);

export const phoneE164Schema = z
  .string()
  .regex(/^\+[1-9]\d{6,14}$/, "phone_e164");

export const signUpBodySchema = z.object({
  email: z.email(),
  password: passwordSchema,
  given_name: z.string().min(1).max(100),
  family_name: z.string().min(1).max(100),
  phone_e164: phoneE164Schema.optional(),
});

export const signInPasswordBodySchema = z.object({
  email: z.email(),
  password: passwordSchema,
});

export const signInLinkBodySchema = z.object({
  email: z.email(),
});

export const signInLinkConfirmBodySchema = z.object({
  token: z.string().min(1),
});

export const verifyEmailBodySchema = z.union([
  z.object({ token: z.string().min(1) }),
  z.object({
    email: z.email(),
    code: z.string().min(4).max(8),
  }),
]);

export const verifyEmailResendBodySchema = z.object({
  email: z.email(),
});

export const forgotPasswordBodySchema = z.object({
  email: z.email(),
});

export const resetPasswordBodySchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});

export const smsChallengeBodySchema = z.object({
  phone_e164: phoneE164Schema,
});

export const smsConfirmBodySchema = z.object({
  phone_e164: phoneE164Schema,
  code: z.string().min(4).max(8),
});

export const accountSwitchBodySchema = z.object({
  account_id: z.uuid(),
});
