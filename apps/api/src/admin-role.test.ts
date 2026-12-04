import assert from "node:assert/strict";
import test from "node:test";
import { homeForRole, seedStaffAdmin, staffAdminEmail } from "./admin-role";
import { createAuth } from "./auth/create-auth";
import { createMemoryAuthMessaging, type AuthEmailMessage } from "./auth/messaging";
import { createPool, migrate } from "./db";
import { createServer } from "./server";
import { signSession } from "./session";

const databaseUrl = process.env.DATABASE_URL ?? "postgres://loopd:loopd@localhost:5432/loopd";
const pool = createPool(databaseUrl);
const sessionSecret = "test-session";
const adminId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";
const memberId = "11111111-1111-4111-8111-111111111111";

test.before(async () => {
  await migrate(pool);
});

test.beforeEach(async () => {
  await pool.query(
    `truncate table admin_invite, event_guest, event_audit, event_invite, oauth_access_token, oauth_grant, oauth_code, oauth_client, event_editor, user_asset, event_folder, event, account, auth_session, auth_account, auth_verification, auth_user cascade`,
  );
});

test.after(async () => {
  await pool.end();
});

test("homeForRole sends only admin to /admin", () => {
  assert.equal(homeForRole("admin"), "/admin");
  assert.equal(homeForRole("user"), "/events");
  assert.equal(homeForRole("designer"), "/events");
});

test("the seed admin is verified and a second seed keeps the same account", async () => {
  const messaging = createMemoryAuthMessaging();
  const auth = createAuth({ pool, messaging });
  const app = await createServer({ pool, sessionSecret, authMessaging: messaging });
  const first = await seedStaffAdmin({ pool, auth, password: "Password1!" });
  const row = await pool.query<{ role: string; verified: boolean }>(
    `select a.role, u."emailVerified" as verified
     from account a
     join auth_user u on u.id = a.id::text
     where lower(a.email) = lower($1)`,
    [staffAdminEmail],
  );
  assert.equal(row.rows[0]?.role, "admin");
  assert.equal(row.rows[0]?.verified, true);
  const signedIn = await app.inject({
    method: "POST",
    url: "/auth/sign-in/password",
    payload: { email: staffAdminEmail, password: "Password1!" },
  });
  assert.equal(signedIn.statusCode, 200);
  assert.equal(signedIn.json().home, "/admin");
  assert.equal(signedIn.json().user.role, "admin");
  const second = await seedStaffAdmin({ pool, auth, password: "Password1!" });
  assert.equal(second.created, false);
  assert.equal(second.id, first.id);
  await app.close();
});

test("an invited new address stays user until email verification, then becomes admin", async () => {
  await pool.query(
    `insert into account (id, account_name, given_name, family_name, email, role)
     values ($1, 'Staff', 'Loopd', 'Admin', 'staff@example.com', 'admin')`,
    [adminId],
  );
  const messaging = createMemoryAuthMessaging();
  const app = await createServer({ pool, sessionSecret, authMessaging: messaging });
  const invited = await app.inject({
    method: "POST",
    url: "/admin/invites",
    headers: { cookie: cookie(adminId) },
    payload: { email: "New.Admin@example.com" },
  });
  assert.equal(invited.statusCode, 201);
  await pool.query(
    `insert into account (id, account_name, given_name, family_name, email, role)
     values ($1, 'Member', 'Mem', 'Ber', 'member@example.com', 'user')`,
    [memberId],
  );
  const denied = await app.inject({
    method: "POST",
    url: "/admin/invites",
    headers: { cookie: cookie(memberId) },
    payload: { email: "other@example.com" },
  });
  assert.equal(denied.statusCode, 403);

  const signedUp = await app.inject({
    method: "POST",
    url: "/auth/sign-up",
    payload: {
      email: "new.admin@example.com",
      password: "Password1!",
      given_name: "New",
      family_name: "Admin",
    },
  });
  assert.equal(signedUp.statusCode, 201);
  const pending = await pool.query<{ role: string }>(
    `select role from account where lower(email) = 'new.admin@example.com'`,
  );
  assert.equal(pending.rows[0]?.role, "user");

  const verified = await app.inject({
    method: "POST",
    url: "/auth/verify-email",
    payload: { email: "new.admin@example.com", code: verificationCode(messaging.emails, "new.admin@example.com") },
  });
  assert.equal(verified.statusCode, 200);
  const finished = await pool.query<{ role: string }>(
    `select role from account where lower(email) = 'new.admin@example.com'`,
  );
  assert.equal(finished.rows[0]?.role, "admin");
  await app.close();
});

test("a normal signup stays role user after verification", async () => {
  const messaging = createMemoryAuthMessaging();
  const app = await createServer({ pool, sessionSecret, authMessaging: messaging });
  const signedUp = await app.inject({
    method: "POST",
    url: "/auth/sign-up",
    payload: {
      email: "member@example.com",
      password: "Password1!",
      given_name: "Mem",
      family_name: "Ber",
    },
  });
  assert.equal(signedUp.statusCode, 201);
  const verified = await app.inject({
    method: "POST",
    url: "/auth/verify-email",
    payload: { email: "member@example.com", code: verificationCode(messaging.emails, "member@example.com") },
  });
  assert.equal(verified.statusCode, 200);
  const row = await pool.query<{ role: string }>(
    `select role from account where lower(email) = 'member@example.com'`,
  );
  assert.equal(row.rows[0]?.role, "user");
  const signedIn = await app.inject({
    method: "POST",
    url: "/auth/sign-in/password",
    payload: { email: "member@example.com", password: "Password1!" },
  });
  assert.equal(signedIn.statusCode, 200);
  assert.equal(signedIn.json().home, "/events");
  await app.close();
});

test("an existing verified account accepts an admin invite", async () => {
  await pool.query(
    `insert into account (id, account_name, given_name, family_name, email, role)
     values ($1, 'Staff', 'Loopd', 'Admin', 'staff@example.com', 'admin')`,
    [adminId],
  );
  await pool.query(
    `insert into auth_user (id, name, email, "emailVerified", "createdAt", "updatedAt")
     values ($1, 'Member', 'member@example.com', true, now(), now())`,
    [memberId],
  );
  await pool.query(
    `insert into account (id, account_name, given_name, family_name, email, role)
     values ($1, 'Member', 'Mem', 'Ber', 'member@example.com', 'user')`,
    [memberId],
  );
  const app = await createServer({ pool, sessionSecret });
  const invited = await app.inject({
    method: "POST",
    url: "/admin/invites",
    headers: { cookie: cookie(adminId) },
    payload: { email: "member@example.com" },
  });
  assert.equal(invited.statusCode, 201);
  const accepted = await app.inject({
    method: "POST",
    url: "/admin/invites/accept",
    headers: { cookie: cookie(memberId) },
  });
  assert.equal(accepted.statusCode, 200);
  assert.equal(accepted.json().role, "admin");
  const row = await pool.query<{ role: string }>(`select role from account where id = $1`, [memberId]);
  assert.equal(row.rows[0]?.role, "admin");
  await app.close();
});

function cookie(accountId: string): string {
  return `loopd_account=${signSession(accountId, sessionSecret)}`;
}

function verificationCode(emails: AuthEmailMessage[], email: string): string {
  const message = [...emails]
    .reverse()
    .find((item) => item.to === email && item.text.includes("verification code is"));
  const code = message?.text.match(/verification code is (\d{6})/)?.[1];
  assert.ok(code, `no verification code for ${email}`);
  return code;
}
