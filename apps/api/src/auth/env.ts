import { z } from "zod";

const authEnvSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  WEB_URL: z.url().optional(),
});

export type AuthEnv = {
  betterAuthSecret: string;
  betterAuthUrl: string;
  webUrl: string;
  trustedOrigins: string[];
};

export function resolveAuthEnv(
  env: NodeJS.ProcessEnv = process.env,
  overrides: {
    betterAuthSecret?: string;
    betterAuthUrl?: string;
    webUrl?: string;
  } = {},
): AuthEnv {
  const betterAuthSecret =
    overrides.betterAuthSecret ??
    env.BETTER_AUTH_SECRET?.trim() ??
    (env.NODE_ENV === "production" ? "" : "local-dev-better-auth-secret-32chars");
  const betterAuthUrl = (
    overrides.betterAuthUrl ??
    env.BETTER_AUTH_URL ??
    env.PUBLIC_API_URL ??
    "http://127.0.0.1:3001"
  ).replace(/\/$/, "");
  const webUrl = (overrides.webUrl ?? env.WEB_URL ?? betterAuthUrl).replace(/\/$/, "");

  const parsed = authEnvSchema.safeParse({
    BETTER_AUTH_SECRET: betterAuthSecret,
    BETTER_AUTH_URL: betterAuthUrl,
    WEB_URL: webUrl,
  });
  if (!parsed.success) {
    throw new Error(`invalid Better Auth env: ${parsed.error.message}`);
  }

  const resolvedWebUrl = parsed.data.WEB_URL ?? parsed.data.BETTER_AUTH_URL;
  const trustedOrigins = [...new Set([parsed.data.BETTER_AUTH_URL, resolvedWebUrl])];
  return {
    betterAuthSecret: parsed.data.BETTER_AUTH_SECRET,
    betterAuthUrl: parsed.data.BETTER_AUTH_URL,
    webUrl: resolvedWebUrl,
    trustedOrigins,
  };
}
