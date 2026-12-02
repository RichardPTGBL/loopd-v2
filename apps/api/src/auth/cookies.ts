import type { FastifyReply } from "fastify";

export function requestHeaders(
  cookieHeader: string | undefined,
  extra?: Record<string, string>,
): Headers {
  const headers = new Headers(extra);
  if (cookieHeader) {
    headers.set("cookie", cookieHeader);
  }
  return headers;
}

export function forwardSetCookies(reply: FastifyReply, headers: Headers): void {
  const list =
    typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];
  if (list.length > 0) {
    reply.header("set-cookie", list);
    return;
  }
  const single = headers.get("set-cookie");
  if (single) {
    reply.header("set-cookie", single);
  }
}

export function mergeCookies(
  requestCookie: string | undefined,
  responseHeaders: Headers,
): string {
  const jar = new Map<string, string>();
  for (const part of (requestCookie ?? "").split(";")) {
    const trimmed = part.trim();
    if (!trimmed) {
      continue;
    }
    const eq = trimmed.indexOf("=");
    if (eq <= 0) {
      continue;
    }
    jar.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  const setCookies =
    typeof responseHeaders.getSetCookie === "function"
      ? responseHeaders.getSetCookie()
      : [];
  for (const setCookie of setCookies) {
    const pair = setCookie.split(";")[0] ?? "";
    const eq = pair.indexOf("=");
    if (eq <= 0) {
      continue;
    }
    jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1));
  }
  return [...jar.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
}
