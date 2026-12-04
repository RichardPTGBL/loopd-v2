import {
  accountSwitchBodySchema,
  forgotPasswordBodySchema,
  resetPasswordBodySchema,
  signInLinkBodySchema,
  signInLinkConfirmBodySchema,
  signInPasswordBodySchema,
  signUpBodySchema,
  smsChallengeBodySchema,
  smsConfirmBodySchema,
  verifyEmailBodySchema,
  verifyEmailResendBodySchema,
} from "@loopd/domain";
import { APIError } from "better-auth/api";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { grantAdminFromOpenInvite, homeForRole } from "../admin-role";
import type { Pool } from "../db";
import { clearSessionCookie } from "../session";
import { forwardSetCookies, mergeCookies, requestHeaders } from "./cookies";
import type { LoopdAuth } from "./create-auth";
import { consumeRateLimit } from "./rate-limit";

export type AuthRouteOptions = {
  pool: Pool;
  auth: LoopdAuth;
  webUrl: string;
};

type AccountRow = {
  id: string;
  account_name: string;
  given_name: string;
  family_name: string;
  email: string | null;
  locale: string;
  kind: "owner" | "agency";
  parent_account_id: string | null;
  suspended: boolean;
  closed_at: Date | null;
};

const windowFiveMinutes = 5 * 60 * 1000;

export function registerAuthRoutes(app: FastifyInstance, options: AuthRouteOptions) {
  const { auth, pool, webUrl } = options;

  app.post("/auth/sign-up", async (request, reply) => {
    if (!rateOk(request, reply, "sign-up", 10)) {
      return;
    }
    const body = signUpBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const name = `${body.data.given_name} ${body.data.family_name}`.trim();
    try {
      const { headers, response } = await auth.api.signUpEmail({
        returnHeaders: true,
        body: {
          email: body.data.email,
          password: body.data.password,
          name,
        },
      });
      const userId = response.user.id;
      await pool.query(
        `insert into account (id, account_name, given_name, family_name, email)
         values ($1::uuid, $2, $3, $4, $5)
         on conflict (id) do update set
           account_name = excluded.account_name,
           given_name = excluded.given_name,
           family_name = excluded.family_name,
           email = excluded.email,
           updated_at = now()`,
        [userId, name, body.data.given_name, body.data.family_name, body.data.email],
      );
      // requireEmailVerification: true means sign-up may not issue a session cookie.
      const cookie = mergeCookies(request.headers.cookie, headers);
      let session = await auth.api.getSession({ headers: requestHeaders(cookie) });
      if (session) {
        await auth.api.updateSession({
          headers: requestHeaders(cookie),
          body: { activeAccountId: userId },
        });
        session = await auth.api.getSession({ headers: requestHeaders(cookie) });
      }
      forwardSetCookies(reply, headers);
      if (session) {
        return reply.code(201).send(await presentSession(pool, session));
      }
      const account = await pool.query<{
        id: string;
        account_name: string;
        given_name: string;
        family_name: string;
        email: string | null;
        locale: string;
        kind: "owner" | "agency";
      }>(
        `select id, account_name, given_name, family_name, email, locale, kind
         from account where id = $1::uuid`,
        [userId],
      );
      const row = account.rows[0];
      return reply.code(201).send({
        user: {
          id: userId,
          email: response.user.email,
          name: response.user.name,
          email_verified: response.user.emailVerified,
        },
        account: row
          ? {
              id: row.id,
              account_name: row.account_name,
              given_name: row.given_name,
              family_name: row.family_name,
              email: row.email,
              locale: row.locale,
              kind: row.kind,
            }
          : null,
        session: null,
        accounts: row
          ? [{ id: row.id, account_name: row.account_name, kind: row.kind, suspended: false }]
          : [],
      });
    } catch (error) {
      return sendAuthError(reply, error, { duplicate: 409 });
    }
  });

  app.post("/auth/sign-in/password", async (request, reply) => {
    if (!rateOk(request, reply, "sign-in", 20)) {
      return;
    }
    const body = signInPasswordBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    try {
      const { headers, response } = await auth.api.signInEmail({
        returnHeaders: true,
        body: {
          email: body.data.email,
          password: body.data.password,
        },
      });
      let cookie = mergeCookies(request.headers.cookie, headers);
      const userId = response.user.id;
      const { headers: updateHeaders } = await auth.api.updateSession({
        returnHeaders: true,
        headers: requestHeaders(cookie),
        body: { activeAccountId: userId },
      });
      cookie = mergeCookies(cookie, updateHeaders);
      const session = await auth.api.getSession({ headers: requestHeaders(cookie) });
      forwardSetCookies(reply, headers);
      forwardSetCookies(reply, updateHeaders);
      return reply.send(await presentSession(pool, session));
    } catch (error) {
      return sendAuthError(reply, error, { defaultStatus: 401 });
    }
  });

  app.post("/auth/sign-out", async (request, reply) => {
    try {
      const { headers } = await auth.api.signOut({
        returnHeaders: true,
        headers: requestHeaders(request.headers.cookie),
      });
      forwardSetCookies(reply, headers);
    } catch {
      /* already signed out */
    }
    return reply.header("set-cookie", clearSessionCookie()).code(204).send();
  });

  app.get("/auth/session", async (request, reply) => {
    const session = await auth.api.getSession({
      headers: requestHeaders(request.headers.cookie),
    });
    if (!session) {
      return reply.code(401).send({ error: "no_authorization" });
    }
    return presentSession(pool, session);
  });

  app.post("/auth/verify-email", async (request, reply) => {
    if (!rateOk(request, reply, "verify-email", 20)) {
      return;
    }
    const body = verifyEmailBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    try {
      if ("token" in body.data) {
        const verified = await auth.api.verifyEmail({
          returnHeaders: true,
          query: { token: body.data.token },
        });
        forwardSetCookies(reply, verified.headers);
        const email = emailFromVerify(verified.response);
        if (email) {
          await grantAdminFromOpenInvite(pool, email);
        }
        return reply.send({ ok: true });
      }
      const { headers } = await auth.api.verifyEmailOTP({
        returnHeaders: true,
        body: { email: body.data.email, otp: body.data.code },
      });
      forwardSetCookies(reply, headers);
      await grantAdminFromOpenInvite(pool, body.data.email);
      return reply.send({ ok: true });
    } catch (error) {
      return sendAuthError(reply, error, { defaultStatus: 400 });
    }
  });

  app.post("/auth/verify-email/resend", async (request, reply) => {
    if (!rateOk(request, reply, "verify-resend", 10)) {
      return;
    }
    const body = verifyEmailResendBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    try {
      await auth.api.sendVerificationOTP({
        body: { email: body.data.email, type: "email-verification" },
      });
    } catch {
      try {
        await auth.api.sendVerificationEmail({
          body: { email: body.data.email, callbackURL: `${webUrl}/verify-email` },
        });
      } catch {
        /* no enumeration */
      }
    }
    return reply.send({ ok: true });
  });

  app.post("/auth/forgot-password", async (request, reply) => {
    if (!rateOk(request, reply, "forgot", 10)) {
      return;
    }
    const body = forgotPasswordBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    try {
      await auth.api.requestPasswordReset({
        body: {
          email: body.data.email,
          redirectTo: `${webUrl}/reset-password`,
        },
      });
    } catch {
      /* no enumeration */
    }
    return reply.send({ ok: true });
  });

  app.post("/auth/reset-password", async (request, reply) => {
    if (!rateOk(request, reply, "reset", 10)) {
      return;
    }
    const body = resetPasswordBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    try {
      await auth.api.resetPassword({
        body: {
          token: body.data.token,
          newPassword: body.data.password,
        },
      });
      return reply.send({ ok: true });
    } catch (error) {
      return sendAuthError(reply, error, { defaultStatus: 400 });
    }
  });

  app.post("/auth/sign-in/link", async (request, reply) => {
    if (!rateOk(request, reply, "sign-in-link", 10)) {
      return;
    }
    const body = signInLinkBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    try {
      await auth.api.signInMagicLink({
        headers: requestHeaders(request.headers.cookie),
        body: {
          email: body.data.email,
          callbackURL: `${webUrl}/sign-in`,
        },
      });
    } catch {
      /* no enumeration */
    }
    return reply.code(202).send({ ok: true });
  });

  app.post("/auth/sign-in/link/confirm", async (request, reply) => {
    if (!rateOk(request, reply, "link-confirm", 20)) {
      return;
    }
    const body = signInLinkConfirmBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    try {
      const { headers } = await auth.api.magicLinkVerify({
        returnHeaders: true,
        headers: requestHeaders(request.headers.cookie),
        query: { token: body.data.token },
      });
      const cookie = mergeCookies(request.headers.cookie, headers);
      const session = await auth.api.getSession({ headers: requestHeaders(cookie) });
      if (session?.user.id) {
        await auth.api.updateSession({
          headers: requestHeaders(cookie),
          body: { activeAccountId: session.user.id },
        });
      }
      const refreshed = await auth.api.getSession({ headers: requestHeaders(cookie) });
      forwardSetCookies(reply, headers);
      return reply.send(await presentSession(pool, refreshed));
    } catch (error) {
      return sendAuthError(reply, error, { defaultStatus: 401 });
    }
  });

  app.post("/auth/sms/challenge", async (request, reply) => {
    if (!rateOk(request, reply, "sms-challenge", 10)) {
      return;
    }
    const body = smsChallengeBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const session = await auth.api.getSession({
      headers: requestHeaders(request.headers.cookie),
    });
    if (!session) {
      return reply.code(401).send({ error: "no_authorization" });
    }
    try {
      await auth.api.sendPhoneNumberOTP({
        headers: requestHeaders(request.headers.cookie),
        body: { phoneNumber: body.data.phone_e164 },
      });
      return reply.code(202).send({ ok: true });
    } catch (error) {
      return sendAuthError(reply, error, { defaultStatus: 400 });
    }
  });

  app.post("/auth/sms/confirm", async (request, reply) => {
    if (!rateOk(request, reply, "sms-confirm", 20)) {
      return;
    }
    const body = smsConfirmBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const session = await auth.api.getSession({
      headers: requestHeaders(request.headers.cookie),
    });
    if (!session) {
      return reply.code(401).send({ error: "no_authorization" });
    }
    try {
      await auth.api.verifyPhoneNumber({
        headers: requestHeaders(request.headers.cookie),
        body: {
          phoneNumber: body.data.phone_e164,
          code: body.data.code,
          updatePhoneNumber: true,
          disableSession: true,
        },
      });
      return reply.send({ ok: true });
    } catch (error) {
      return sendAuthError(reply, error, { defaultStatus: 400 });
    }
  });

  app.post("/auth/account-switch", async (request, reply) => {
    const body = accountSwitchBodySchema.safeParse(request.body);
    if (!body.success) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const session = await auth.api.getSession({
      headers: requestHeaders(request.headers.cookie),
    });
    if (!session) {
      return reply.code(401).send({ error: "no_authorization" });
    }
    const allowed = await pool.query<{ id: string }>(
      `select id from account
       where closed_at is null
         and id = $2::uuid
         and (id = $1::uuid or parent_account_id = $1::uuid)`,
      [session.user.id, body.data.account_id],
    );
    if (!allowed.rows[0]) {
      return reply.code(403).send({ error: "forbidden" });
    }
    try {
      const { headers } = await auth.api.updateSession({
        returnHeaders: true,
        headers: requestHeaders(request.headers.cookie),
        body: { activeAccountId: body.data.account_id },
      });
      const cookie = mergeCookies(request.headers.cookie, headers);
      const refreshed = await auth.api.getSession({ headers: requestHeaders(cookie) });
      forwardSetCookies(reply, headers);
      return reply.send(await presentSession(pool, refreshed));
    } catch (error) {
      return sendAuthError(reply, error, { defaultStatus: 400 });
    }
  });
}

function rateOk(
  request: FastifyRequest,
  reply: FastifyReply,
  action: string,
  limit: number,
): boolean {
  const ip = request.ip || "unknown";
  if (!consumeRateLimit(`auth:${action}:${ip}`, limit, windowFiveMinutes)) {
    void reply.code(429).send({ error: "rate_limited" });
    return false;
  }
  return true;
}

function emailFromVerify(response: unknown): string | null {
  if (!response || typeof response !== "object") {
    return null;
  }
  const record = response as { user?: { email?: string }; email?: string };
  if (typeof record.user?.email === "string") {
    return record.user.email;
  }
  if (typeof record.email === "string") {
    return record.email;
  }
  return null;
}

function sendAuthError(
  reply: FastifyReply,
  error: unknown,
  opts: { defaultStatus?: number; duplicate?: number } = {},
) {
  if (error instanceof APIError) {
    const status = error.statusCode;
    const message = String(error.body?.message ?? error.message ?? "auth_error");
    if (/already exists|USER_ALREADY_EXISTS|duplicate/i.test(message) && opts.duplicate) {
      return reply.code(opts.duplicate).send({ error: "email_taken" });
    }
    if (/not verified|EMAIL_NOT_VERIFIED/i.test(message)) {
      return reply.code(403).send({ error: "email_not_verified" });
    }
    if (status === 401 || /invalid|credentials|UNAUTHORIZED/i.test(message)) {
      return reply.code(401).send({ error: "invalid_credentials" });
    }
    return reply.code(status >= 400 && status < 600 ? status : (opts.defaultStatus ?? 400)).send({
      error: "auth_error",
      message,
    });
  }
  const message = error instanceof Error ? error.message : "auth_error";
  if (/already exists|USER_ALREADY_EXISTS|duplicate/i.test(message) && opts.duplicate) {
    return reply.code(opts.duplicate).send({ error: "email_taken" });
  }
  if (/not verified|EMAIL_NOT_VERIFIED/i.test(message)) {
    return reply.code(403).send({ error: "email_not_verified" });
  }
  return reply.code(opts.defaultStatus ?? 500).send({ error: "auth_error" });
}

async function presentSession(
  pool: Pool,
  session: Awaited<ReturnType<LoopdAuth["api"]["getSession"]>>,
) {
  if (!session) {
    return { user: null, account: null, session: null, accounts: [] as unknown[] };
  }
  const activeId =
    (session.session as { activeAccountId?: string | null }).activeAccountId ?? session.user.id;
  const accounts = await pool.query<AccountRow>(
    `select id, account_name, given_name, family_name, email, locale, kind,
            parent_account_id, suspended, closed_at
     from account
     where closed_at is null
       and (id = $1::uuid or parent_account_id = $1::uuid)
     order by case when id = $1::uuid then 0 else 1 end, created_at`,
    [session.user.id],
  );
  const active =
    accounts.rows.find((row) => row.id === activeId) ??
    accounts.rows.find((row) => row.id === session.user.id) ??
    null;
  const member = await pool.query<{ role: string }>(
    `select role from account where id = $1::uuid`,
    [session.user.id],
  );
  const home = homeForRole(member.rows[0]?.role);
  return {
    home,
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      email_verified: session.user.emailVerified,
      role: member.rows[0]?.role ?? "user",
    },
    account: active
      ? {
          id: active.id,
          account_name: active.account_name,
          given_name: active.given_name,
          family_name: active.family_name,
          email: active.email,
          locale: active.locale,
          kind: active.kind,
        }
      : null,
    session: {
      id: session.session.id,
      active_account_id: activeId,
      expires_at: session.session.expiresAt,
    },
    accounts: accounts.rows.map((row) => ({
      id: row.id,
      account_name: row.account_name,
      kind: row.kind,
      suspended: row.suspended,
    })),
  };
}
