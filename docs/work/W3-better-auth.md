# W3 Better Auth (member sign-in)

## Goal

Loopd member Better Auth 1.7.23: `/auth/*`, `auth_*` tables, cookie `loopd.session`, block until verified, OTP `{ email, code }`, session `activeAccountId`. Replaces `POST /dev/session`.

## Brief

Mirror Authory’s createAuth pattern from `docs/StartBrief/loopd-better-auth-config.md`. Do not mount Better Auth’s `/api/auth/*`. Zod-validate public `/auth/*` routes, then call `auth.api.*`. Provision `account` with the same UUID as `auth_user` on sign-up. Rate-limit auth routes. Legacy `loopd_account` cookie remains a read fallback for existing tests and OAuth helpers until those move over.

## Touches

`apps/api` auth package and routes, `packages/domain` auth DTOs, `db/migrations/010_better_auth.sql`, `apps/web` sign-in/up/verify, `.env.example`, status

## Done when

- Sign-up / sign-in / verify / session / sign-out / forgot / reset / magic link / SMS challenge / account-switch work through `/auth/*`
- Unverified email cannot sign in
- Product routes accept `loopd.session`
- `/dev/session` is gone
- Web has `/sign-in`, `/sign-up`, `/verify-email`
