import * as Sentry from "@sentry/node";
import type { ErrorEvent, EventHint } from "@sentry/node";

const sensitiveHeaderNames = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
]);

const sensitiveKeyPattern =
  /^(authorization|cookie|set-cookie|x-api-key|stripe(_|-)?(secret|webhook)|oauth.*secret|client_secret|better_auth_secret|session(_|-)?token|refresh(_|-)?token|access(_|-)?token|password|csv)$/i;

const sensitiveValuePattern =
  /(sk_live_|sk_test_|whsec_|Bearer\s+[A-Za-z0-9._~+/=-]+|BETTER_AUTH_SECRET|loopd\.session=|loopd_account=)/i;

/**
 * Init Sentry when SENTRY_DSN is set. Empty DSN is a no-op.
 * Scrubs cookies, Authorization, Stripe/OAuth secrets, guest CSV bodies,
 * BETTER_AUTH_SECRET, and session tokens before send.
 */
export function initSentry(): boolean {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) {
    return false;
  }
  Sentry.init({
    dsn,
    environment:
      process.env.SENTRY_ENVIRONMENT?.trim() || process.env.NODE_ENV || "development",
    release: process.env.SENTRY_RELEASE?.trim() || undefined,
    beforeSend(event, hint) {
      return scrubEvent(event, hint);
    },
  });
  return true;
}

export function captureException(error: unknown): void {
  if (!process.env.SENTRY_DSN?.trim()) {
    return;
  }
  Sentry.captureException(error);
}

export function scrubEvent(event: ErrorEvent, _hint?: EventHint): ErrorEvent | null {
  if (event.request) {
    if (event.request.headers) {
      event.request.headers = scrubRecord(event.request.headers);
    }
    if (event.request.cookies) {
      event.request.cookies = {};
    }
    if (typeof event.request.data === "string" && looksLikeGuestCsv(event.request.data)) {
      event.request.data = "[redacted guest csv]";
    } else if (event.request.data && typeof event.request.data === "object") {
      event.request.data = scrubDeep(event.request.data);
    }
    if (event.request.query_string && sensitiveValuePattern.test(String(event.request.query_string))) {
      event.request.query_string = "[redacted]";
    }
  }

  if (event.extra) {
    event.extra = scrubDeep(event.extra) as Record<string, unknown>;
  }
  if (event.contexts) {
    event.contexts = scrubDeep(event.contexts) as typeof event.contexts;
  }
  if (event.tags) {
    const scrubbed = scrubDeep(event.tags) as Record<string, string>;
    event.tags = scrubbed;
  }
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.map((crumb) => {
      if (crumb.data) {
        crumb.data = scrubDeep(crumb.data) as Record<string, unknown>;
      }
      if (typeof crumb.message === "string" && sensitiveValuePattern.test(crumb.message)) {
        crumb.message = "[redacted]";
      }
      return crumb;
    });
  }
  return event;
}

function scrubRecord(input: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (sensitiveHeaderNames.has(key.toLowerCase()) || sensitiveKeyPattern.test(key)) {
      out[key] = "[redacted]";
      continue;
    }
    out[key] = sensitiveValuePattern.test(value) ? "[redacted]" : value;
  }
  return out;
}

function scrubDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => scrubDeep(item));
  }
  if (!value || typeof value !== "object") {
    if (typeof value === "string" && (sensitiveValuePattern.test(value) || looksLikeGuestCsv(value))) {
      return "[redacted]";
    }
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (sensitiveKeyPattern.test(key) || /csv/i.test(key)) {
      out[key] = "[redacted]";
      continue;
    }
    out[key] = scrubDeep(nested);
  }
  return out;
}

function looksLikeGuestCsv(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed.includes(",") || !trimmed.includes("\n")) {
    return false;
  }
  const firstLine = trimmed.split(/\r?\n/, 1)[0]?.toLowerCase() ?? "";
  return /email|guest|name/.test(firstLine) && firstLine.includes(",");
}
