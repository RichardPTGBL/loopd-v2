import assert from "node:assert/strict";
import test from "node:test";
import { createMemoryAuthMessaging } from "./auth/messaging";
import { resetRateLimits } from "./auth/rate-limit";
import { createPool, migrate } from "./db";
import { createMemoryStore } from "./objects";
import { createServer } from "./server";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd";
const pool = createPool(databaseUrl);
const betterAuthSecret = "test-better-auth-secret-32-chars!!";

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  resetRateLimits();
  await pool.query(
    `truncate table event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code,
      oauth_client, event_editor, user_asset, event_folder, event, account,
      auth_session, auth_account, auth_verification, auth_user cascade`,
  );
});

test.after(async () => {
  await pool.end();
});

test("sign-up provisions the account, blocks sign-in until verified, then session works", async () => {
  const messaging = createMemoryAuthMessaging();
  const app = await createServer({
    pool,
    objectStore: createMemoryStore(),
    betterAuthSecret,
    betterAuthUrl: "http://127.0.0.1:3001",
    webUrl: "http://127.0.0.1:3000",
    authMessaging: messaging,
  });

  const signedUp = await app.inject({
    method: "POST",
    url: "/auth/sign-up",
    payload: {
      email: "alex@example.com",
      password: "password1",
      given_name: "Alex",
      family_name: "River",
    },
  });
  assert.equal(signedUp.statusCode, 201, signedUp.body);
  assert.equal(signedUp.json().user.email, "alex@example.com");
  assert.equal(signedUp.json().account.account_name, "Alex River");
  assert.equal(signedUp.json().session, null);

  const blocked = await app.inject({
    method: "POST",
    url: "/auth/sign-in/password",
    payload: { email: "alex@example.com", password: "password1" },
  });
  assert.equal(blocked.statusCode, 403);
  assert.equal(blocked.json().error, "email_not_verified");

  assert.ok(messaging.emails.length >= 1, `emails=${messaging.emails.map((e) => e.subject).join(",")}`);
  const codeMatch = messaging.emails
    .map((email) => email.text.match(/\b(\d{6})\b/)?.[1])
    .find(Boolean);
  assert.ok(codeMatch, `expected a 6-digit code; subjects=${messaging.emails.map((e) => e.subject).join(",")}`);

  const verified = await app.inject({
    method: "POST",
    url: "/auth/verify-email",
    payload: { email: "alex@example.com", code: codeMatch },
  });
  assert.equal(verified.statusCode, 200, verified.body);

  const signedIn = await app.inject({
    method: "POST",
    url: "/auth/sign-in/password",
    payload: { email: "alex@example.com", password: "password1" },
  });
  assert.equal(signedIn.statusCode, 200, signedIn.body);
  const cookie = pickCookie(signedIn.headers["set-cookie"], "loopd.session");
  assert.ok(cookie);

  const session = await app.inject({
    method: "GET",
    url: "/auth/session",
    headers: { cookie },
  });
  assert.equal(session.statusCode, 200);
  assert.equal(session.json().user.email_verified, true);

  const events = await app.inject({
    method: "GET",
    url: "/events",
    headers: { cookie },
  });
  assert.equal(events.statusCode, 200);

  const duplicate = await app.inject({
    method: "POST",
    url: "/auth/sign-up",
    payload: {
      email: "alex@example.com",
      password: "password1",
      given_name: "Alex",
      family_name: "River",
    },
  });
  assert.equal(duplicate.statusCode, 409);

  await app.close();
});

test("forgot-password always returns ok and /dev/session is gone", async () => {
  const messaging = createMemoryAuthMessaging();
  const app = await createServer({
    pool,
    objectStore: createMemoryStore(),
    betterAuthSecret,
    authMessaging: messaging,
  });
  const forgot = await app.inject({
    method: "POST",
    url: "/auth/forgot-password",
    payload: { email: "missing@example.com" },
  });
  assert.equal(forgot.statusCode, 200);
  assert.equal(forgot.json().ok, true);

  const gone = await app.inject({ method: "POST", url: "/dev/session" });
  assert.equal(gone.statusCode, 404);
  await app.close();
});

function pickCookie(
  header: string | string[] | undefined,
  name: string,
): string | null {
  const values = Array.isArray(header) ? header : header ? [header] : [];
  for (const value of values) {
    const match = value.match(new RegExp(`(?:^|,\\s*)(${name}=[^;]+)`));
    if (match?.[1]) {
      return match[1];
    }
  }
  return null;
}
