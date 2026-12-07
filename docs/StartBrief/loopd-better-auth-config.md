# Authory Better Auth configuration (reference for Loopd)

**Audience:** Loopd builders who want to set up their own auth the way Authory does.
**Scope:** how Authory configures Better Auth today: email and password, sign-in links, email and SMS codes, sessions, cookies, password rules and the related settings. Loopd keeps its **own** auth, users and database (see [`loopd-integration-briefing.md`](loopd-integration-briefing.md)); nothing here links the two user tables. The Authory-to-Loopd link is OAuth with Loopd as the authorisation server, which is a separate concern from user sign-in.
**Source of truth:** `packages/auth/src/create-auth.ts`, `packages/auth/src/env.ts`, `apps/api/src/auth/*`, `packages/domain/src/auth.ts`, migration `007` (`auth_*` tables). Better Auth version pinned at **1.7.23**.

---

## 1. Shape of the setup

| Piece | Where | Role |
| --- | --- | --- |
| `createAuth({ pool, messaging, env? })` | `packages/auth` | The single `betterAuth({...})` config. Used by the api (all auth flows) and by sync (only `getSession`). |
| `/auth/*` REST routes | `apps/api/src/auth/routes.ts` | The **public contract** (OpenAPI). Each route validates with zod, then calls `auth.api.*` server-side. |
| zod DTOs | `packages/domain/src/auth.ts` | Request bodies, password length, code formats. |
| Messaging | `@authory/messaging` | Every email and SMS Better Auth sends goes through it (templates `auth.*`). |

Better Auth's own HTTP handler (`/api/auth/*`) is **not mounted**. Clients only see Authory's `/auth/*` routes. This keeps the API contract stable across Better Auth upgrades, lets every request go through zod, and lets Authory shape responses (for example the session body with the active account).

**Recommendation for Loopd:** the same pattern works well. If Loopd instead mounts Better Auth's handler directly, Better Auth's built-in rate limiter applies (see §9), but its default route names and response shapes become your API contract.

---

## 2. Environment

Validated with zod at start-up (`packages/auth/src/env.ts`). Names only; never commit values.

| Variable | Rule | Use |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | string, **min 32 chars** | Signing / encryption secret. Same value on every service that reads sessions (api and sync). |
| `BETTER_AUTH_URL` | URL | Better Auth `baseURL` (the api origin, e.g. `http://localhost:3001`). Also decides the cookie `secure` flag. |
| `DATABASE_URL` | non-empty | Postgres for the `auth_*` tables. |
| `WEB_URL` | URL, optional | Web origin used in email links; falls back to `BETTER_AUTH_URL`. |

`trustedOrigins` = `BETTER_AUTH_URL` and `WEB_URL` (de-duplicated). API CORS is configured separately in `apps/api` (`WEB_URL` always allowed plus a comma-separated extra-origins list).

SMS and email providers come from the messaging env (`RESEND_API_KEY`, `TWILIO_*`, Mailpit locally), not from Better Auth.

---

## 3. Database and identity

- Better Auth tables live in `public.auth_user`, `auth_session`, `auth_account`, `auth_verification` (`modelName` overrides). They are prefixed `auth_` because Authory already has a business table called `account`. Note: Better Auth's `auth_account` stores **credential / provider rows**, not Authory accounts.
- `advanced.database.generateId` = UUIDv7 (`newId()`). `auth_verification.id` is `text`, because Better Auth 1.7 also writes deterministic base64url ids there for magic-link / email-proof rows (Authory hit this as DEF-010).
- Unique indexes on `auth_user.email` and on `auth_user.phoneNumber`.
- **Application identity is separate.** On sign-up the api calls Better Auth `signUpEmail`, then in one transaction creates `core.user` (same id as `auth_user.id`), a default `core.account`, the owner membership, and terms / privacy acceptance rows. Email and phone verification are mirrored from Better Auth onto `core.user` after each verify step.
- Session has one extra field, `activeAccountId` (string, optional): the account the user is working in. Sign-in falls back to `core.user.default_account_id`; `POST /auth/account-switch` changes it after a permission check. **Loopd carries `activeAccountId` the same way** for the signed-in member's active Loopd account (including agency sub-accounts).

---

## 4. Email and password

```ts
emailAndPassword: {
  enabled: true,
  requireEmailVerification: true, // Loopd decision; Authory will match
  sendResetPassword: /* emails template auth.reset_password with { url, user_name? } */,
},
emailVerification: {
  sendOnSignUp: true,
  sendVerificationEmail: /* emails template auth.verify_email with { url, user_name? } */,
},
```

| Behaviour | Setting / value |
| --- | --- |
| Sign-up | `POST /auth/sign-up` → `signUpEmail`. Name stored as `given_name family_name`. Duplicate email → **409**. Returns the session (201) and sets the cookie. |
| Email at sign-up | **Mandatory.** Mobile optional (decision 60). |
| Verification email | Sent on sign-up. Sign-in is **blocked until the email is verified** (`requireEmailVerification: true`). Authory historically allowed unverified sign-in with an in-product nag; both products will block until verified. |
| Verification link lifetime | Better Auth default **1 hour**. |
| Sign-in | `POST /auth/sign-in/password` → `signInEmail`. Wrong credentials → 401. Unverified email → rejected until verify succeeds. |
| Forgot password | `POST /auth/forgot-password` → `requestPasswordReset` with `redirectTo: /auth/reset-password`. **Always 200**, whether or not the email exists. |
| Reset password | `POST /auth/reset-password { token, password }` → `resetPassword`. Reset token lifetime: Better Auth default **1 hour**. |
| Password hashing | Better Auth default (**scrypt** via `node:crypto`). Not overridden. |

### Password rules

| Layer | Rule |
| --- | --- |
| API (zod, `packages/domain`) | `z.string().min(8).max(128)` on sign-up, sign-in and reset. |
| Better Auth | Defaults `minPasswordLength: 8`, `maxPasswordLength: 128` (not overridden; same as zod). |
| Web (advice only) | Strength meter on register / reset (`apps/web/src/lib/password-strength.ts`). One point each for: length ≥ 8, length ≥ 12, mixed upper and lower case, a digit, a symbol. Score ≥ 4 = strong, ≥ 2 = fair, else weak. **Not enforced** server-side. |

There is no composition rule (required symbols etc.), no breached-password check, no password history and no expiry. If Loopd wants stronger rules, enforce them in the zod DTO and/or set `minPasswordLength` in Better Auth, and keep the client meter as advice only.

---

## 5. Sign-in links (magic link)

```ts
magicLink({
  disableSignUp: true,
  sendMagicLink: /* emails template auth.sign_in_link with { url } */,
}),
```

| Behaviour | Value |
| --- | --- |
| Request | `POST /auth/sign-in/link { email }` → `signInMagicLink`. **Always 202**, including for unknown emails and errors. |
| Sign-up via link | **Disabled.** Links only work for existing users. |
| Confirm | `POST /auth/sign-in/link/confirm { token }` → `magicLinkVerify`; sets the session cookie and marks the email verified (mirrored to `core.user`). |
| Lifetime / uses | Better Auth defaults: **5 minutes**, **single use**. |

---

## 6. Email codes (email OTP)

```ts
emailOTP({
  otpLength: 6,
  sendVerificationOTP: /* type 'email-verification' → auth.verify_email { url, code };
                          type 'forget-password'   → auth.reset_password { url with ?code= } */,
}),
```

| Behaviour | Value |
| --- | --- |
| Code | **6 digits**; lifetime **5 minutes**; **3 attempts** (Better Auth defaults). |
| Verify | `POST /auth/verify-email` accepts **either** `{ token }` (link from the sign-up email) **or** `{ email, code }` for the OTP path (4 to 8 digits in the DTO). |
| Resend | `POST /auth/verify-email/resend { email }` sends a new OTP; falls back to the link email. **Always 200**. |
| Password reset by code | The plugin supports it (`forget-password` type) but the public `/auth/forgot-password` route uses the **link** flow. |

**Loopd decision:** OTP verify uses `{ email, code }`, not `{ code }` alone. That avoids looking up the email from `auth_verification` by code value. Authory's current `{ code }`-only path is the historical shape; Loopd does not copy it.

---

## 7. SMS (mobile verification)

```ts
phoneNumber({
  otpLength: 6,
  sendOTP: /* SMS template auth.verify_mobile with { code } */,
  phoneNumberValidator: async (phone) => /^\+[1-9]\d{6,14}$/.test(phone),
}),
```

| Behaviour | Value |
| --- | --- |
| Purpose | **Verify** a mobile number for a signed-in user. Not a sign-in method. |
| Challenge | `POST /auth/sms/challenge { phone_e164 }` (session required) → `sendPhoneNumberOTP`. 202. |
| Confirm | `POST /auth/sms/confirm { phone_e164, code }` (session required) → `verifyPhoneNumber` with `updatePhoneNumber: true`, `disableSession: true`. Mirrors the verified phone to `core.user`. |
| Format | E.164 (`+` then 7 to 15 digits), checked by the validator and by the zod `phoneE164Schema`. |
| Code | 6 digits; lifetime **5 minutes**; **3 attempts** (defaults). |

---

## 8. Sessions and cookies

| Setting | Value |
| --- | --- |
| Session lifetime | Better Auth default **7 days**, refreshed when older than **1 day** (`updateAge`). Not overridden. |
| Cookie name | Authory: `authory.session`. Loopd: `loopd.session` (`advanced.cookies.session_token.name`). |
| Cookie attributes | `httpOnly`, `sameSite: lax`, `path: /`, `secure` when `BETTER_AUTH_URL` is https. `Domain=.myloopd.com` when the web and API hosts are different subdomains of that parent, so a sign-in on the web host is sent to authorize on the API host. Localhost stays host-only. |
| Sign-out | `POST /auth/sign-out` → `signOut`; 204. |
| Current session | `GET /auth/session` returns `{ user, account, session, accounts[] }`, after an access check on the active account. Loopd keeps `activeAccountId` on the session the same way Authory does. |
| Other services | Sync (Hocuspocus) builds the same `createAuth` and only calls `auth.api.getSession` on the WebSocket upgrade headers, so the cookie works for both api and sync when they share `BETTER_AUTH_SECRET` and the database. |

The api forwards Better Auth's `Set-Cookie` headers onto Fastify replies, and turns them into a `Cookie` header for follow-up `auth.api` calls in the same request (for example sign-up → `updateSession` → `getSession`).

---

## 9. Abuse and enumeration

- **No enumeration:** sign-in link request, verify-email resend and forgot-password always return success.
- **Attempt limits:** email and SMS codes allow 3 tries; magic links are single use.
- **Rate limiting:** Authory does **not** rate-limit `/auth/*` today. Better Auth's built-in limiter only guards its own HTTP handler, which Authory does not mount, and server-side `auth.api.*` calls bypass it. Authory uses `@fastify/rate-limit` only on public guest-upload routes. Loopd should add per-IP and per-email limits on sign-in, link, code and reset routes from the start.
- **Logging:** the logger redacts passwords, tokens, cookies and auth query parameters (`code`, `otp`, `token` and so on).

---

## 10. Email and SMS delivery

| Template | Channel | Payload | When |
| --- | --- | --- | --- |
| `auth.verify_email` | email | `url`, optional `user_name`, `code` (OTP path) | sign-up; resend |
| `auth.reset_password` | email | `url`, optional `user_name` | forgot password |
| `auth.sign_in_link` | email | `url` | sign-in link |
| `auth.verify_mobile` | sms | `code` | SMS challenge |

All four are **transactional** (always sent, not subject to notification preferences). Every send is **awaited** inside the Better Auth callback. Firing without `await` made Better Auth treat the send as done while SMTP was still in flight and hid validation errors (Authory DEF-047: reset and link emails missing in Mailpit).

---

## 11. Not configured (planned or out of scope)

| Feature | Status at Authory |
| --- | --- |
| Social sign-in (Google, Apple) | Later phase (01 §7, 05 §13). Planned as Better Auth providers linked to the existing user. No `socialProviders` today. |
| Two-factor login, passkeys | In requirements (01 §2, 06 Security settings) but **not configured**. |
| Phone sign-in | Not offered; SMS verifies a number only. |
| Account deletion | Handled by Authory privacy / GDPR routes, not Better Auth. |
| Better Auth admin / organisation plugins | Not used; accounts and roles are Authory tables plus `can()`. |

---

## 12. Copy checklist for Loopd

1. Own `BETTER_AUTH_SECRET` (≥ 32 chars), `BETTER_AUTH_URL`, `WEB_URL`; own database. Different cookie name (for example `loopd.session`) so the two products never collide when they share a parent domain.
2. Prefix Better Auth tables (`auth_*`) if Loopd also has an `account` table; make `auth_verification.id` text.
3. Keep business identity in your own tables with `auth_user.id` as the key; provision it in the sign-up handler.
4. Await every email and SMS send in Better Auth callbacks.
5. Return the same response for known and unknown emails on link, resend and reset.
6. Add rate limiting on auth routes from day one.
7. Set `requireEmailVerification: true`. Sign-in is blocked until the email is verified. Authory will make the same change.
8. Pin Better Auth to **1.7.23**, the same version as Authory. Re-check defaults (lifetimes, attempts, password lengths) on any upgrade.
9. OTP verify body is `{ email, code }` (plus `{ token }` for the link path).
10. Carry `activeAccountId` on the session the same way Authory does, for the active Loopd account.
