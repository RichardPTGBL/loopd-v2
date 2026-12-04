# Loopd × Authory — ops / env checklist

**Audience:** Loopd + Authory ops when co-hosting and wiring live Connect (**S-367**).  
**Related:** [`loopd-authory-platform-foundation.md`](loopd-authory-platform-foundation.md) §6–7, [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml), [`loopd-integration-briefing.md`](loopd-integration-briefing.md).

---

## 1. Hostnames (fill per environment)

| Role | Local (example) | Staging | Production |
| --- | --- | --- | --- |
| Loopd web | `http://127.0.0.1:3xxx` | `https://app2.myloopd.com` | `https://…` |
| Loopd API (public) | `http://127.0.0.1:3yyy` or `http://loopd-api:PORT` | `https://apiv2.myloopd.com` | `https://api.…` |
| Loopd OAuth authorize | `{LOOPD_WEB or API}/oauth/authorize` | `https://apiv2.myloopd.com/oauth/authorize` | |
| Authory web | `http://127.0.0.1:3000` | `https://staging.authory.app` | Authory prod |
| Authory API | `http://127.0.0.1:3001` | `https://staging-api.authory.app` | |
| Authory OAuth **redirect_uri** | Authory imports callback URL (see Authory OpenAPI `/imports/connections/callback`) | `https://staging.authory.app/imports/callback` | Must be pre-registered on Loopd client |

Cloudflare (or local hosts): **different hostnames** → Loopd vs Authory origin containers. Do not path-route both apps under one hostname without an explicit edge design.

---

## 2. Docker / Compose co-host

- [ ] Loopd services join Authory Compose network (or shared overlay) as **sibling** containers (`loopd-web`, `loopd-api`, optional `loopd-worker`, `loopd-postgres`)
- [ ] Loopd **not** processes inside Authory images
- [ ] Separate Postgres database (or instance): e.g. `loopd` DB, not Authory `core` schema
- [ ] Valkey: separate instance **or** shared with hard prefix `loopd:` and **no** shared BullMQ queue names. The ffmpeg service is the exception that consumes two prefixed queues, `loopd` / `ffmpeg` and `authory` / `ffmpeg`. See [`loopd-ffmpeg-handover.md`](loopd-ffmpeg-handover.md)
- [ ] Independent deploy pipeline (Loopd CI ≠ Authory CI green)

Illustrative service names: see foundation §7.4.

---

## 3. Kamal / lean VM (Loopd-owned first)

Shared core first (Authory **S-392**), then Loopd stack (Wave 4.5 — `docs/work/W4.5-standalone-infra.md`):

- [x] Authory applies shared core TF and publishes outputs + state address (`loopd-core-outputs-contract.md`)
- [x] Loopd Terraform consumes core only — Postgres DB, Kamal join, Loopd hostnames, prefix/IAM — no mega-core in `loopdv2`
- [x] Kamal deploys `loopd-web`, `loopd-api`, `loopd-worker` from this repo’s images
- [x] Proxy / labels route by **Loopd** hostname; health checks per Loopd service
- [x] Secrets live in Loopd’s Kamal/secret store only
- [ ] Independent deploy pipeline (Loopd CI ≠ Authory CI). GitLab `build:*` jobs publish images; staging deploy is still manual Kamal
- [x] Scale Loopd workers independently of Authory sync nodes

---

## 4. Object storage (R2 / MinIO)

| | Authory | Loopd |
| --- | --- | --- |
| Bucket | Optional **same** bucket | Optional **same** bucket |
| Prefix | `accounts/{authory_account_id}/…` | `loopd/accounts/{loopd_account_id}/events/{event_id}/…` |
| Write from Authory | Authory prefixes only | **Never** |
| Write from Loopd | **Never** into Authory prefixes | Loopd prefixes only |

- [x] Confirm bucket name + credentials per env. Staging uses the shared core bucket `authory-staging-media` with Loopd writes under `loopd/accounts/…`
- [ ] Confirm CDN / signed URL behaviour for `source_url` and `thumbnail_url`
- [ ] If `*_requires_auth: true`, Loopd accepts `Authorization: Bearer <access_token>` on those URLs

---

## 5. OAuth client registration (Loopd AS → Authory client)

Loopd registers Authory as a confidential client:

| Field | Value |
| --- | --- |
| `client_id` | Issued by Loopd → Authory env `LOOPD_OAUTH_CLIENT_ID` |
| `client_secret` | Issued by Loopd → Authory env `LOOPD_OAUTH_CLIENT_SECRET` (secret store / Kamal secrets; never git) |
| Grant types | `authorization_code`, `refresh_token` |
| Redirect URIs | Authory callback only (per env) |
| Scopes | `events.read` `media.read` |
| Access token TTL | **~24 hours** (`expires_in` ≈ 86400) |
| Refresh / max link life | Until revoke or **~90 days**, then re-consent |
| Token response | Must include `loopd_account_id` (uuid) |

Authory env (already in Authory `.env.example`):

```bash
LOOPD_API_URL=https://api.loopd.example   # or http://loopd-api:PORT in Compose
LOOPD_OAUTH_CLIENT_ID=
LOOPD_OAUTH_CLIENT_SECRET=
```

- [x] Staging credentials handed to Authory for **S-367** (4 Dec 2026). Authory testing is in progress
- [ ] Prod credentials rotated into Authory secrets when going live
- [ ] Revoke endpoint tested (Authory Disconnect + Loopd-side revoke)

---

## 6. Loopd service env (minimum)

```bash
# Identity / DB
DATABASE_URL=postgres://…@loopd-postgres:5432/loopd

# Object store
S3_ENDPOINT=          # MinIO or R2
S3_BUCKET=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_REGION=
# Optional: public CDN base for signed or public thumbs

# OAuth AS
LOOPD_OAUTH_ISSUER=https://…
# Authory client row stored in Loopd DB (id/secret/redirects) — not Authory's LOOPD_* names

# App
PORT=
WEB_URL=
PUBLIC_API_URL=
# Agency invite gate (Loopd web). Plaintext; support sends
# {WEB_URL}/agency/signup?code=<base64url(AGENCY_SIGNUP_CODE)>. Empty/wrong → invite-required page.
AGENCY_SIGNUP_CODE=

# Queue (if used)
VALKEY_URL=redis://…   # prefix keys with loopd: if shared
```

Exact names are Loopd’s choice; keep Authory’s `LOOPD_*` names stable for the **client** side.

---

## 7. Token / security checklist

- [ ] Access ~24h; refresh rotation policy documented
- [ ] Max OAuth link lifetime ~90 days then re-consent
- [ ] Revoked grant → all resource routes 401
- [ ] No tokens in logs; Authory encrypts `token_blob` at rest
- [ ] CORS / cookie rules: browser hits Loopd authorize; Authory server holds secrets

---

## 8. Handoff to Authory S-367

Pre-staging (Wave 3.5): local dry-run and template live in-repo.

- Local dry-run: [`docs/work/S367-local-dry-run.md`](../work/S367-local-dry-run.md) + `pnpm seed:s367`
- Handoff template: [`docs/work/S367-handoff-template.md`](../work/S367-handoff-template.md)

Delivered to Authory on 4 Dec 2026. Authory S-367 testing is in progress. Staging values:

1. `LOOPD_API_URL` (staging)
2. `LOOPD_OAUTH_CLIENT_ID` / `LOOPD_OAUTH_CLIENT_SECRET`
3. Registered redirect URI confirmation
4. Confirmation OpenAPI surface is live (events + media + thumbs + OAuth)
5. Smoke user + sample event with media (`pnpm seed:s367` shape)

---

## Document control

| | |
| --- | --- |
| Created | 2 Dec 2026 |
| Updated | 4 Dec 2026 — staging handoff delivered; Authory S-367 testing in progress |
| Update when | Hostnames, TTL, or env var names change |
