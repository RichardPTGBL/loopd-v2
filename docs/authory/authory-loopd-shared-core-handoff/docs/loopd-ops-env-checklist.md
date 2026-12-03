# Loopd × Authory — ops / env checklist

**Audience:** Loopd + Authory ops when co-hosting and wiring live Connect (**S-367**).  
**Related:** [`loopd-authory-platform-foundation.md`](loopd-authory-platform-foundation.md) §6–7, [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml), [`loopd-integration-briefing.md`](loopd-integration-briefing.md).

---

## 1. Hostnames (fill per environment)

| Role | Local (example) | Staging | Production |
| --- | --- | --- | --- |
| Loopd web | `http://127.0.0.1:3xxx` | `https://…` | `https://…` |
| Loopd API (public) | `http://127.0.0.1:3yyy` or `http://loopd-api:PORT` | `https://api.…` | `https://api.…` |
| Loopd OAuth authorize | `{LOOPD_WEB or API}/oauth/authorize` | | |
| Authory web | `http://127.0.0.1:3000` | Authory staging | Authory prod |
| Authory API | `http://127.0.0.1:3001` | | |
| Authory OAuth **redirect_uri** | Authory imports callback URL (see Authory OpenAPI `/imports/connections/callback`) | Must be pre-registered on Loopd client | |

Cloudflare (or local hosts): **different hostnames** → Loopd vs Authory origin containers. Do not path-route both apps under one hostname without an explicit edge design.

---

## 2. Docker / Compose co-host

- [ ] Loopd services join Authory Compose network (or shared overlay) as **sibling** containers (`loopd-web`, `loopd-api`, optional `loopd-worker`, `loopd-postgres`)
- [ ] Loopd **not** processes inside Authory images
- [ ] Separate Postgres database (or instance): e.g. `loopd` DB, not Authory `core` schema
- [ ] Valkey: separate instance **or** shared with hard prefix `loopd:` and **no** shared BullMQ queue names
- [ ] Independent deploy pipeline (Loopd CI ≠ Authory CI green)

Illustrative service names: see foundation §7.4.

---

## 3. Kamal / lean VM co-host

- [ ] Same host pair may run `loopd-*` next to `authory-*` containers
- [ ] Proxy / labels route by **hostname**
- [ ] Health checks per product
- [ ] Scale Loopd workers independently of Authory sync nodes

---

## 4. Object storage (R2 / MinIO)

| | Authory | Loopd |
| --- | --- | --- |
| Bucket | Optional **same** bucket | Optional **same** bucket |
| Prefix | `accounts/{authory_account_id}/…` | `loopd/accounts/{loopd_account_id}/events/{event_id}/…` |
| Write from Authory | Authory prefixes only | **Never** |
| Write from Loopd | **Never** into Authory prefixes | Loopd prefixes only |

- [ ] Confirm bucket name + credentials per env
- [ ] Confirm CDN / signed URL behaviour for `source_url` and `thumbnail_url`
- [ ] If `*_requires_auth: true`, Loopd accepts `Authorization: Bearer <access_token>` on those URLs

---

## 5. OAuth client registration (Loopd AS → Authory client)

Loopd registers Authory as a confidential client:

| Field | Value |
| --- | --- |
| `client_id` | Issued by Loopd → Authory env `LOOPD_CLIENT_ID` |
| `client_secret` | Issued by Loopd → Authory env `LOOPD_CLIENT_SECRET` (secret store / Kamal secrets; never git) |
| Grant types | `authorization_code`, `refresh_token` |
| Redirect URIs | Authory callback only (per env) |
| Scopes | `events.read` `media.read` |
| Access token TTL | **~24 hours** (`expires_in` ≈ 86400) |
| Refresh / max link life | Until revoke or **~90 days**, then re-consent |
| Token response | Must include `loopd_account_id` (uuid) |

Authory env (already in Authory `.env.example`):

```bash
LOOPD_API_URL=https://api.loopd.example   # or http://loopd-api:PORT in Compose
LOOPD_CLIENT_ID=
LOOPD_CLIENT_SECRET=
```

- [ ] Staging credentials handed to Authory for **S-367**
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
PUBLIC_WEB_URL=
PUBLIC_API_URL=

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

## 8. Shared core Terraform (Authory first)

**Decided 3 Dec 2026:** Authory owns and applies shared core; Loopd applies Loopd stack on top. Contract: [`loopd-core-outputs-contract.md`](loopd-core-outputs-contract.md). Authory WP **S-392**.

- [ ] Authory **S-392** landed (core outputs + state address published)
- [ ] Loopd Wave 4.5 / `infra/` consumes outputs only (no second mega-core)
- [ ] Loopd stack: DB, Kamal `loopd-*`, hostnames, prefix/IAM, CI

## 9. Handoff to Authory S-367

Deliver to Authory (after Loopd stack + OpenAPI are reachable):

1. `LOOPD_API_URL` (staging)
2. `LOOPD_CLIENT_ID` / `LOOPD_CLIENT_SECRET`
3. Registered redirect URI confirmation
4. Confirmation OpenAPI surface is live (events + media + thumbs + OAuth), including member sign-in and media bytes
5. Optional: smoke user + sample event with media for RT-style checks

---

## Document control

| | |
| --- | --- |
| Created | 2 Dec 2026 |
| Updated | 3 Dec 2026 — §8 shared core; §9 S-367 handoff |
| Update when | Hostnames, TTL, or env var names change |
