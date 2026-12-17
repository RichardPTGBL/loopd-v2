import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { agencyBundleFor, localeCodes } from "@loopd/domain";
import { z } from "zod";
import type { Pool } from "./db";
import { avatarKey, type ObjectStore } from "./objects";
import { storePhoto } from "./photos";
import { grantAdminFromOpenInvite } from "./admin-role";
import type { LoopdAuth } from "./auth/create-auth";
import type { AuthMessaging } from "./auth/messaging";
import { escapeHtml } from "./auth/messaging";
import { newId } from "./auth/id";
import { requestHeaders } from "./auth/cookies";
import type { StripeBilling } from "./billing";
import { purgeAccountResources } from "./retention";
import {
  clearBetterAuthCookie,
  clearSessionCookie,
  hasSessionCookie,
  resolveAccountId,
} from "./session";

const profileBody = z.object({
  given_name: z.string().min(1).max(100),
  family_name: z.string().min(1).max(100),
  locale: z.enum(localeCodes),
});

const themeBody = z.object({ theme: z.enum(["light", "dark"]) });

const createSubAccountBody = z.object({
  account_name: z.string().min(1).max(200),
});

type AccountRow = {
  id: string;
  account_name: string;
  given_name: string;
  family_name: string;
  email: string | null;
  locale: string;
  avatar_key: string | null;
  kind: "owner" | "agency";
  parent_account_id: string | null;
  bundle_size: number | null;
  bundle_interval: string | null;
  bundle_period_start: Date | null;
  bundle_period_end: Date | null;
  suspended: boolean;
  suspension_reason: string | null;
  billing_past_due_at: Date | null;
  billing_suspended_at: Date | null;
  billing_delete_marked_at: Date | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  role: "user" | "admin" | "designer";
  closed_at: Date | null;
  theme: "light" | "dark" | null;
};

export type AccountOptions = {
  pool: Pool;
  sessionSecret: string;
  objectStore: ObjectStore;
  auth?: LoopdAuth;
  stripe?: StripeBilling | null;
  messaging?: AuthMessaging;
  webUrl?: string;
};

export function registerAccount(app: FastifyInstance, options: AccountOptions) {
  app.get("/account", async (request, reply) => {
    const account = await requireAccount(options, request, reply, { allowSuspended: true });
    if (!account) {
      return;
    }
    // Billing-suspended agencies need the payment screen. A voluntarily
    // suspended agency needs the restore screen. Other suspensions stay closed.
    if (
      account.suspended &&
      account.suspension_reason !== "billing" &&
      !(account.kind === "agency" && account.suspension_reason === "voluntary")
    ) {
      return reply.code(403).send({
        error: "account_suspended",
        kind: account.kind,
        suspension_reason: account.suspension_reason,
      });
    }
    return presentAccount(account);
  });

  app.put("/users/profile", async (request, reply) => {
    const account = await requireAccount(options, request, reply);
    if (!account) {
      return;
    }
    const body = profileBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const name = `${body.data.given_name} ${body.data.family_name}`.trim();
    const updated = await options.pool.query<AccountRow>(
      `update account
       set given_name = $2,
           family_name = $3,
           locale = $4,
           account_name = $5,
           updated_at = now()
       where id = $1
       returning id, account_name, given_name, family_name, email, locale, avatar_key, kind,
                 parent_account_id, bundle_size, bundle_interval, bundle_period_start,
                 bundle_period_end, suspended, suspension_reason, billing_past_due_at,
                 billing_suspended_at, billing_delete_marked_at, stripe_customer_id, stripe_subscription_id, role, closed_at, theme`,
      [account.id, body.data.given_name, body.data.family_name, body.data.locale, name],
    );
    return presentAccount(updated.rows[0]);
  });

  app.put("/users/theme", async (request, reply) => {
    const accountId = await requireMemberAccountId(options, request, reply);
    if (!accountId) {
      return;
    }
    const body = themeBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    await options.pool.query("update account set theme = $2, updated_at = now() where id = $1", [accountId, body.data.theme]);
    return { theme: body.data.theme };
  });

  app.delete("/users", async (request, reply) => {
    const accountId = await requireMemberAccountId(options, request, reply);
    if (!accountId) {
      return;
    }
    const account = await options.pool.query<AccountRow>(
      `select id, account_name, given_name, family_name, email, locale, avatar_key, kind,
              parent_account_id, bundle_size, bundle_interval, bundle_period_start,
              bundle_period_end, suspended, suspension_reason, billing_past_due_at,
              billing_suspended_at, billing_delete_marked_at, stripe_customer_id, stripe_subscription_id, role, closed_at, theme
       from account where id = $1`,
      [accountId],
    );
    if (!account.rows[0] || account.rows[0].closed_at) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (options.auth) {
      try {
        await options.auth.api.signOut({
          headers: requestHeaders(request.headers.cookie),
        });
      } catch {
        /* already signed out of Better Auth */
      }
    }
    await purgeAccountResources({
      pool: options.pool,
      objectStore: options.objectStore,
      accountId,
    });
    return reply
      .header("set-cookie", [clearSessionCookie(), ...clearBetterAuthCookie()])
      .code(204)
      .send();
  });

  app.post("/account/avatar", async (request, reply) => {
    const account = await requireAccount(options, request, reply);
    if (!account) {
      return;
    }
    if (!request.isMultipart()) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const form = request.body as {
      file?: { filename?: string; mimetype?: string; toBuffer?: () => Promise<Buffer> };
    };
    if (!form.file?.toBuffer) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const input = await form.file.toBuffer();
    const mimeType = form.file.mimetype ?? "application/octet-stream";
    if (!mimeType.startsWith("image/")) {
      return reply.code(400).send({ error: "invalid_image" });
    }
    let stored: { body: Buffer; mimeType: string };
    try {
      stored = await storePhoto(input, "plus", undefined, mimeType);
    } catch {
      return reply.code(400).send({ error: "invalid_image" });
    }
    const key = avatarKey(account.id);
    await options.objectStore.put(key, stored.body, stored.mimeType);
    await options.pool.query(`update account set avatar_key = $2, updated_at = now() where id = $1`, [
      account.id,
      key,
    ]);
    return reply.code(201).send({ avatar_path: "/account/avatar", bytes: stored.body.length });
  });

  app.get("/account/avatar", async (request, reply) => {
    const account = await requireAccount(options, request, reply);
    if (!account) {
      return;
    }
    if (!account.avatar_key) {
      return reply.code(404).send({ error: "not_found" });
    }
    const stored = await options.objectStore.get(account.avatar_key);
    if (!stored) {
      return reply.code(404).send({ error: "not_stored" });
    }
    return reply.type(stored.contentType).send(stored.body);
  });

  app.post("/session/sign-out", async (request, reply) => {
    if (!hasSessionCookie(request.headers.cookie)) {
      return reply.code(401).send({ error: "no_authorization" });
    }
    const accountId = await resolveAccountId({
      cookieHeader: request.headers.cookie,
      sessionSecret: options.sessionSecret,
      auth: options.auth,
    });
    if (!accountId) {
      return reply
        .header("set-cookie", [clearSessionCookie(), ...clearBetterAuthCookie()])
        .code(403)
        .send({ error: "token_invalid" });
    }
    if (options.auth) {
      try {
        await options.auth.api.signOut({
          headers: requestHeaders(request.headers.cookie),
        });
      } catch {
        /* already signed out of Better Auth */
      }
    }
    return reply
      .header("set-cookie", [clearSessionCookie(), ...clearBetterAuthCookie()])
      .code(204)
      .send();
  });

  app.get("/account/sub-accounts", async (request, reply) => {
    const account = await requireAccount(options, request, reply);
    if (!account) {
      return;
    }
    if (account.kind !== "agency") {
      return reply.code(403).send({ error: "forbidden" });
    }
    const rows = await options.pool.query<{
      id: string;
      account_name: string;
      suspended: boolean;
      closed_at: Date | null;
      created_at: Date;
    }>(
      `select id, account_name, suspended, closed_at, created_at
       from account
       where parent_account_id = $1 and closed_at is null
       order by created_at`,
      [account.id],
    );
    const bundle = agencyBundleFor(account.bundle_size ?? 0);
    return {
      bundle_size: account.bundle_size,
      billing_interval: account.bundle_interval,
      bundle_period_start: account.bundle_period_start,
      bundle_period_end: account.bundle_period_end,
      seats: bundle?.seats ?? 0,
      used: rows.rows.length,
      items: rows.rows.map((row) => ({
        id: row.id,
        account_name: row.account_name,
        suspended: row.suspended,
        created_at: row.created_at,
      })),
    };
  });

  app.post("/account/sub-accounts", async (request, reply) => {
    const account = await requireAccount(options, request, reply);
    if (!account) {
      return;
    }
    if (account.kind !== "agency") {
      return reply.code(403).send({ error: "forbidden" });
    }
    const body = createSubAccountBody.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const bundle = agencyBundleFor(account.bundle_size ?? 0);
    if (!bundle) {
      return reply.code(400).send({ error: "invalid_bundle" });
    }
    const client = await options.pool.connect();
    try {
      await client.query("begin");
      await client.query(`select id from account where id = $1 for update`, [account.id]);
      const used = await client.query<{ count: number }>(
        `select count(*)::int as count from account
         where parent_account_id = $1 and closed_at is null`,
        [account.id],
      );
      if ((used.rows[0]?.count ?? 0) >= bundle.seats) {
        await client.query("rollback");
        return reply.code(400).send({ error: "bundle_full" });
      }
      const created = await client.query<{ id: string; account_name: string; suspended: boolean }>(
        `insert into account (id, account_name, kind, parent_account_id, given_name, family_name)
         values ($1, $2, 'owner', $3, $2, '')
         returning id, account_name, suspended`,
        [crypto.randomUUID(), body.data.account_name, account.id],
      );
      await client.query("commit");
      return reply.code(201).send(created.rows[0]);
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  });

  app.post("/account/sub-accounts/:account_id/suspend", async (request, reply) => {
    return setSubAccountSuspended(options, request, reply, true);
  });

  app.post("/account/sub-accounts/:account_id/restore", async (request, reply) => {
    return setSubAccountSuspended(options, request, reply, false);
  });

  app.post("/account/sub-accounts/:account_id/close", async (request, reply) => {
    const account = await requireAccount(options, request, reply);
    if (!account) {
      return;
    }
    if (account.kind !== "agency") {
      return reply.code(403).send({ error: "forbidden" });
    }
    const params = z.object({ account_id: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const updated = await options.pool.query<{ id: string }>(
      `update account
       set closed_at = now(), suspended = true, updated_at = now()
       where id = $1 and parent_account_id = $2 and closed_at is null
       returning id`,
      [params.data.account_id, account.id],
    );
    if (!updated.rows[0]) {
      return reply.code(404).send({ error: "not_found" });
    }
    return reply.code(204).send();
  });

  app.post("/account/suspend", async (request, reply) => {
    const account = await requireAccount(options, request, reply, { allowSuspended: true });
    if (!account) {
      return;
    }
    if (account.kind !== "agency" || account.parent_account_id) {
      return reply.code(403).send({ error: "forbidden" });
    }
    if (account.closed_at) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (account.suspended && account.suspension_reason === "billing") {
      return reply.code(409).send({ error: "billing_suspended" });
    }
    if (account.suspended && account.suspension_reason === "voluntary") {
      return presentAccount(account);
    }
    const client = await options.pool.connect();
    try {
      await client.query("begin");
      const updated = await client.query<AccountRow>(
        `update account
         set suspended = true, suspension_reason = 'voluntary', updated_at = now()
         where id = $1 and closed_at is null and kind = 'agency'
         returning id, account_name, given_name, family_name, email, locale, avatar_key, kind,
                   parent_account_id, bundle_size, bundle_interval, bundle_period_start,
                   bundle_period_end, suspended, suspension_reason, billing_past_due_at,
                   billing_suspended_at, billing_delete_marked_at, stripe_customer_id, stripe_subscription_id, role, closed_at, theme`,
        [account.id],
      );
      await client.query(
        `update account
         set suspended = true, suspension_reason = 'parent', updated_at = now()
         where parent_account_id = $1 and closed_at is null and suspended = false`,
        [account.id],
      );
      await client.query("commit");
      return presentAccount(updated.rows[0]);
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  });

  app.post("/account/restore", async (request, reply) => {
    const account = await requireAccount(options, request, reply, { allowSuspended: true });
    if (!account) {
      return;
    }
    if (account.kind !== "agency" || account.parent_account_id) {
      return reply.code(403).send({ error: "forbidden" });
    }
    if (!account.suspended || account.suspension_reason !== "voluntary") {
      return reply.code(409).send({ error: "not_suspended" });
    }
    const client = await options.pool.connect();
    try {
      await client.query("begin");
      const updated = await client.query<AccountRow>(
        `update account
         set suspended = false, suspension_reason = null, updated_at = now()
         where id = $1 and suspension_reason = 'voluntary'
         returning id, account_name, given_name, family_name, email, locale, avatar_key, kind,
                   parent_account_id, bundle_size, bundle_interval, bundle_period_start,
                   bundle_period_end, suspended, suspension_reason, billing_past_due_at,
                   billing_suspended_at, billing_delete_marked_at, stripe_customer_id, stripe_subscription_id, role, closed_at, theme`,
        [account.id],
      );
      await client.query(
        `update account
         set suspended = false, suspension_reason = null, updated_at = now()
         where parent_account_id = $1 and closed_at is null and suspension_reason = 'parent'`,
        [account.id],
      );
      await client.query("commit");
      return presentAccount(updated.rows[0]);
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  });

  app.post("/account/close", async (request, reply) => {
    const account = await requireAccount(options, request, reply, { allowSuspended: true });
    if (!account) {
      return;
    }
    if (account.kind !== "agency" || account.parent_account_id) {
      return reply.code(403).send({ error: "forbidden" });
    }
    const closed = await closeAgencyAccount(options, account);
    if (closed === "not_found") {
      return reply.code(404).send({ error: "not_found" });
    }
    if (closed === "stripe_cancel_failed") {
      return reply.code(502).send({ error: "stripe_cancel_failed" });
    }
    if (options.auth) {
      try {
        await options.auth.api.signOut({
          headers: requestHeaders(request.headers.cookie),
        });
      } catch {
        /* already signed out of Better Auth */
      }
    }
    return reply
      .header("set-cookie", [clearSessionCookie(), ...clearBetterAuthCookie()])
      .code(204)
      .send();
  });

  app.get("/admin/failed-payments", async (request, reply) => {
    const admin = await requireAdmin(options, request, reply);
    if (!admin) {
      return;
    }
    const rows = await options.pool.query<{
      id: string;
      account_name: string;
      email: string | null;
      suspended: boolean;
      suspension_reason: string | null;
      billing_past_due_at: Date | null;
      billing_suspended_at: Date | null;
    }>(
      `select id, account_name, email, suspended, suspension_reason,
              billing_past_due_at, billing_suspended_at
       from account
       where kind = 'agency'
         and parent_account_id is null
         and closed_at is null
         and (billing_past_due_at is not null or suspension_reason = 'billing')
       order by billing_past_due_at`,
    );
    return { items: rows.rows };
  });

  app.post("/admin/failed-payments/:accountId/close", async (request, reply) => {
    const admin = await requireAdmin(options, request, reply);
    if (!admin) {
      return;
    }
    const params = z.object({ accountId: z.uuid() }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const found = await options.pool.query<AccountRow>(
      `select id, account_name, given_name, family_name, email, locale, avatar_key, kind,
              parent_account_id, bundle_size, bundle_interval, bundle_period_start,
              bundle_period_end, suspended, suspension_reason, billing_past_due_at,
              billing_suspended_at, billing_delete_marked_at, stripe_customer_id,
              stripe_subscription_id, role, closed_at, theme
       from account
       where id = $1 and kind = 'agency' and parent_account_id is null
         and closed_at is null
         and (billing_past_due_at is not null or suspension_reason = 'billing')`,
      [params.data.accountId],
    );
    const target = found.rows[0];
    if (!target) {
      return reply.code(404).send({ error: "not_found" });
    }
    const closed = await closeAgencyAccount(options, target);
    if (closed === "stripe_cancel_failed") {
      return reply.code(502).send({ error: "stripe_cancel_failed" });
    }
    return reply.code(204).send();
  });

  app.post("/admin/invites", async (request, reply) => {
    const admin = await requireAdmin(options, request, reply);
    if (!admin) {
      return;
    }
    const body = z.object({ email: z.email() }).safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const email = body.data.email.toLowerCase();
    const existingAdmin = await options.pool.query<{ id: string }>(
      `select id from account where lower(email) = $1 and role = 'admin' and closed_at is null`,
      [email],
    );
    if (existingAdmin.rows[0]) {
      return reply.code(409).send({ error: "already_admin" });
    }
    const inserted = await options.pool.query<{ id: string }>(
      `insert into admin_invite (id, email, invited_by)
       values ($1::uuid, $2, $3::uuid)
       on conflict (email) where accepted_at is null do nothing
       returning id`,
      [newId(), email, admin.id],
    );
    const open = inserted.rows[0]
      ? inserted.rows[0]
      : (
          await options.pool.query<{ id: string }>(
            `select id from admin_invite where email = $1 and accepted_at is null`,
            [email],
          )
        ).rows[0];
    if (!open) {
      return reply.code(500).send({ error: "internal_error" });
    }
    const link = `${(options.webUrl ?? "http://127.0.0.1:3000").replace(/\/$/, "")}/admin/invite`;
    if (options.messaging) {
      await options.messaging.sendEmail({
        to: email,
        subject: "You are invited to Loopd admin",
        html: `<p><a href="${escapeHtml(link)}">Accept your Loopd admin invite</a></p>`,
        text: `Accept your Loopd admin invite: ${link}`,
      });
    }
    return reply.code(201).send({ id: open.id, email });
  });

  app.post("/admin/invites/accept", async (request, reply) => {
    const accountId = await requireMemberAccountId(options, request, reply);
    if (!accountId) {
      return;
    }
    const member = await options.pool.query<{
      id: string;
      email: string | null;
      role: AccountRow["role"];
    }>(`select a.id, a.email, a.role from account a where a.id = $1::uuid and a.closed_at is null`, [
      accountId,
    ]);
    const row = member.rows[0];
    if (!row?.email) {
      return reply.code(404).send({ error: "not_found" });
    }
    if (row.role === "admin") {
      return { role: "admin", home: "/admin" };
    }
    const verified = await options.pool.query<{ verified: boolean }>(
      `select "emailVerified" as verified from auth_user where id = $1`,
      [accountId],
    );
    if (!verified.rows[0]?.verified) {
      return reply.code(403).send({ error: "email_not_verified" });
    }
    const granted = await grantAdminFromOpenInvite(options.pool, row.email);
    if (!granted) {
      return reply.code(404).send({ error: "not_found" });
    }
    return { role: "admin", home: "/admin" };
  });
}

export type AgencyCloseAccount = {
  id: string;
  closed_at: Date | null;
  stripe_subscription_id: string | null;
  suspension_reason: string | null;
  bundle_period_end: Date | null;
};

export async function closeAgencyAccount(
  options: AccountOptions,
  account: AgencyCloseAccount,
): Promise<"closed" | "not_found" | "stripe_cancel_failed"> {
  if (account.closed_at) {
    return "not_found";
  }
  if (account.stripe_subscription_id && options.stripe) {
    try {
      await options.stripe.cancelSubscriptionAtPeriodEnd(account.stripe_subscription_id);
    } catch {
      return "stripe_cancel_failed";
    }
  }
  const periodExpired =
    account.suspension_reason === "billing" ||
    (account.bundle_period_end !== null && account.bundle_period_end.getTime() <= Date.now());
  const client = await options.pool.connect();
  try {
    await client.query("begin");
    await client.query(
      `update account
       set parent_account_id = null,
           suspended = case
             when closed_at is not null then suspended
             when suspended and suspension_reason is null then true
             when $2::boolean then suspended
             else false
           end,
           suspension_reason = case
             when closed_at is not null then suspension_reason
             when suspended and suspension_reason is null then suspension_reason
             when $2::boolean then suspension_reason
             else null
           end,
           updated_at = now()
       where parent_account_id = $1`,
      [account.id, periodExpired],
    );
    const updated = await client.query(
      `update account
       set closed_at = now(), suspended = true, updated_at = now()
       where id = $1 and closed_at is null`,
      [account.id],
    );
    await client.query("commit");
    return updated.rowCount === 1 ? "closed" : "not_found";
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function requireAdmin(
  options: AccountOptions,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<AccountRow | null> {
  const account = await requireAccount(options, request, reply);
  if (!account) {
    return null;
  }
  if (account.role !== "admin") {
    await reply.code(403).send({ error: "forbidden" });
    return null;
  }
  return account;
}

async function setSubAccountSuspended(
  options: AccountOptions,
  request: FastifyRequest,
  reply: FastifyReply,
  suspended: boolean,
) {
  const account = await requireAccount(options, request, reply);
  if (!account) {
    return;
  }
  if (account.kind !== "agency") {
    return reply.code(403).send({ error: "forbidden" });
  }
  const params = z.object({ account_id: z.uuid() }).safeParse(request.params);
  if (!params.success) {
    return reply.code(400).send({ error: "invalid_request" });
  }
  const updated = await options.pool.query<{ id: string; suspended: boolean; account_name: string }>(
    `update account
     set suspended = $3, updated_at = now()
     where id = $1 and parent_account_id = $2 and closed_at is null
     returning id, suspended, account_name`,
    [params.data.account_id, account.id, suspended],
  );
  if (!updated.rows[0]) {
    return reply.code(404).send({ error: "not_found" });
  }
  return updated.rows[0];
}

async function requireAccount(
  options: AccountOptions,
  request: FastifyRequest,
  reply: FastifyReply,
  flags: { allowSuspended?: boolean } = {},
): Promise<AccountRow | null> {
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
  const found = await options.pool.query<AccountRow>(
    `select id, account_name, given_name, family_name, email, locale, avatar_key, kind,
            parent_account_id, bundle_size, bundle_interval, bundle_period_start,
            bundle_period_end, suspended, suspension_reason, billing_past_due_at,
            billing_suspended_at, billing_delete_marked_at, stripe_customer_id, stripe_subscription_id, role, closed_at, theme
     from account where id = $1`,
    [accountId],
  );
  const account = found.rows[0];
  if (!account) {
    await reply.code(403).send({ error: "token_invalid" });
    return null;
  }
  if (account.closed_at) {
    await reply.code(403).send({ error: "account_closed" });
    return null;
  }
  if (account.suspended && !flags.allowSuspended) {
    await reply.code(403).send({ error: "account_suspended" });
    return null;
  }
  return account;
}

/** Primary member account id (Better Auth user id), not a switched agency sub-account. */
async function requireMemberAccountId(
  options: AccountOptions,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<string | null> {
  if (!hasSessionCookie(request.headers.cookie)) {
    await reply.code(401).send({ error: "no_authorization" });
    return null;
  }
  if (options.auth) {
    const session = await options.auth.api.getSession({
      headers: requestHeaders(request.headers.cookie),
    });
    if (session?.user?.id) {
      return session.user.id;
    }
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
  return accountId;
}

function presentAccount(account: AccountRow) {
  return {
    id: account.id,
    account_name: account.account_name,
    given_name: account.given_name,
    family_name: account.family_name,
    email: account.email,
    locale: account.locale,
    kind: account.kind,
    bundle_size: account.bundle_size,
    billing_interval: account.bundle_interval,
    bundle_period_start: account.bundle_period_start,
    bundle_period_end: account.bundle_period_end,
    suspended: account.suspended,
    suspension_reason: account.suspension_reason,
    billing_past_due_at: account.billing_past_due_at,
    billing_suspended_at: account.billing_suspended_at,
    billing_delete_marked_at: account.billing_delete_marked_at,
    avatar_path: account.avatar_key ? "/account/avatar" : null,
    role: account.role,
    theme: account.theme,
  };
}
