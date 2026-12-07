import { createHmac, timingSafeEqual } from "node:crypto";
import type { LoopdAuth } from "./auth/create-auth";
import { sharedCookieDomain } from "./auth/cookie-domain";
import { requestHeaders } from "./auth/cookies";

const legacyCookieName = "loopd_account";
const betterAuthCookieName = "loopd.session";
const twelveHoursMs = 12 * 60 * 60 * 1000;

/** Better Auth prefixes the configured name when the base URL is https. */
const betterAuthCookieNames = [
  betterAuthCookieName,
  `__Secure-${betterAuthCookieName}`,
  `__Host-${betterAuthCookieName}`,
];

type SessionPayload = {
  accountId: string;
  exp: number;
};

export function hasSessionCookie(cookieHeader: string | undefined): boolean {
  return (
    hasBetterAuthCookie(cookieHeader) || readCookie(cookieHeader, legacyCookieName) !== null
  );
}

export function signSession(
  accountId: string,
  secret: string,
  now = Date.now(),
): string {
  const payload = Buffer.from(
    JSON.stringify({ accountId, exp: now + twelveHoursMs } satisfies SessionPayload),
  ).toString("base64url");
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function readSession(
  cookieHeader: string | undefined,
  secret: string,
  now = Date.now(),
): string | null {
  const cookie = readCookie(cookieHeader, legacyCookieName);
  if (!cookie) {
    return null;
  }
  const separator = cookie.lastIndexOf(".");
  if (separator <= 0) {
    return null;
  }
  const payload = cookie.slice(0, separator);
  const signature = cookie.slice(separator + 1);
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    actualBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as SessionPayload;
    if (typeof parsed.accountId !== "string" || parsed.exp <= now) {
      return null;
    }
    return parsed.accountId;
  } catch {
    return null;
  }
}

/** Prefer Better Auth `loopd.session`, then the legacy HMAC `loopd_account` cookie. */
export async function resolveAccountId(options: {
  cookieHeader: string | undefined;
  sessionSecret: string;
  auth?: LoopdAuth;
}): Promise<string | null> {
  if (options.auth && hasBetterAuthCookie(options.cookieHeader)) {
    const session = await options.auth.api.getSession({
      headers: requestHeaders(options.cookieHeader),
    });
    if (session?.session) {
      const active = (session.session as { activeAccountId?: string | null }).activeAccountId;
      return active ?? session.user.id;
    }
  }
  return readSession(options.cookieHeader, options.sessionSecret);
}

export function sessionCookie(token: string): string {
  return `${legacyCookieName}=${token}; HttpOnly; Path=/; SameSite=Lax`;
}

export function clearSessionCookie(): string {
  return `${legacyCookieName}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`;
}

export function clearBetterAuthCookie(): string[] {
  const domain = sharedCookieDomain(
    process.env.WEB_URL ?? "",
    process.env.PUBLIC_API_URL || process.env.BETTER_AUTH_URL || "",
  );
  const scope = domain ? `; Domain=${domain}` : "";
  const expired = `HttpOnly; Path=/; SameSite=Lax; Max-Age=0${scope}`;
  return [
    `${betterAuthCookieName}=; ${expired}`,
    `__Secure-${betterAuthCookieName}=; ${expired}; Secure`,
  ];
}

function hasBetterAuthCookie(header: string | undefined): boolean {
  return betterAuthCookieNames.some((name) => readCookie(header, name) !== null);
}

function readCookie(header: string | undefined, name: string): string | null {
  if (!header) {
    return null;
  }
  for (const part of header.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === name) {
      return rest.join("=");
    }
  }
  return null;
}
