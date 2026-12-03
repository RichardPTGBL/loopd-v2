# Loopd — AGENTS.md (template for the Loopd repo)

**Copy this file to the Loopd repository root as `AGENTS.md` (or merge into an existing one).**  
It is a **starter**, not a mandate to use Authory’s monorepo. Mirror Authory patterns where useful; choose Loopd’s own stack for product code.

Keep **[`loopd-agent-non-goals.md`](loopd-agent-non-goals.md)** (or its content) at the **top** of agent rules so sessions do not rebuild shared-UUID / write-into-Authory / Connect Authory.

---

## Non-goals (read first)

See **[`loopd-agent-non-goals.md`](loopd-agent-non-goals.md)**. Short version:

- Separate platforms; **different** account UUIDs; link only via OAuth.
- Do not write Authory books/Yjs/storage; do not merge user tables; no email auto-link.
- Do not build “Connect Authory” or white-label of both products in this replatform. Loopd agency seats are in the numbered product.
- Authory-facing surface = [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml) only (plus Loopd’s own product APIs).

---

## What Loopd is

Event / gathering media product: accounts own **events**, contributors upload media, folders organize, paid per-event storage/features. Authory (photo books) is a **separate** product that can **Connect Loopd** as an import source.

Replatform from v1 prototype repos → like-for-like functional parity, modern stack, Authory consumer contract first-class.

---

## Recommended stack direction (fill in concrete pins)

Authory’s foundation suggests patterns, not packages. Loopd chooses versions.

| Layer | Direction | Notes |
| --- | --- | --- |
| Language | TypeScript | Matches Authory adapters / OpenAPI codegen ease |
| Web | Next.js, shadcn, Tailwind, Storybook | Loopd UI only — not Authory `apps/web` |
| Mobile / upload | As needed for v1 parity (PWA / native / QR upload) | From prototype |
| API | Fastify | Must implement Authory OpenAPI paths |
| Auth (users) | Loopd’s own Better Auth | Same sign-in methods as Authory. **Not** Authory’s user table |
| Auth (Authory link) | OAuth **AS** (authorize / token / refresh / revoke) | Authory is the **client** |
| DB | PostgreSQL — **Loopd database** | Never Authory `core` schema |
| Jobs | BullMQ on Valkey | Prefix `loopd:` when Valkey is shared. Media ingest, thumbs, retention |
| Object storage | S3-compatible (R2 / MinIO) | Prefix `loopd/accounts/{loopd_account_id}/events/…` |
| Validation | zod at HTTP boundaries | Align media/event fields with Authory excerpt. `kind` includes `text_post` |
| Deploy | Docker images; Compose local; Kamal or sibling on Authory hosts | See ops checklist |

---

## Repo layout (suggested)

```
apps/web          Loopd product UI
apps/api          REST + OAuth AS + Authory-facing /v1/*
apps/worker       media ingest, thumbnail generation, retention (optional split)
packages/domain   event/media/account schemas
docs/             product + Authory handoff copies
openapi/          Loopd product OpenAPI (may be larger than Authory consumer)
```

Authory consumer + build pack (copy into Loopd `docs/StartBrief/`): see **`loopd-handoff-pack.md`**.

Critical:

| Doc | Role |
| --- | --- |
| `loopd-project-start-briefing.md` | Day-one structure + practices |
| `loopd-agents-setup.md` + `.claude/agents/*` | Multi-agent + merge queue |
| `loopd-frontend-brief.md` | v1 UI port / shadcn / Storybook |
| `loopd-integration-briefing.md` | Product / identity / storage / lifecycle |
| `loopd-authory-api.openapi.yaml` | **Must implement** for Authory S-367 |
| `loopd-agent-non-goals.md` | Agent stop-list |
| `S-367.md` | Authory consumer acceptance |

---

## Agent rules (Loopd)

1. **Non-goals first** — do not implement anything on the stop-list without an explicit decision doc change.
2. **Contracts** — Authory-facing routes match `loopd-authory-api.openapi.yaml`. Breaking changes need Authory agreement (CR against that file).
3. **Tenancy** — every row and object key scoped by Loopd `account_id` (uuid). Never use Authory account ids as Loopd primary keys.
4. **Thumbnails** — Loopd generates browse `thumbnail_url` for Event grids; Authory generates its own derivatives after copy (`media.process`).
5. **Secrets** — never commit client secrets or tokens; Authory gets `LOOPD_OAUTH_CLIENT_*` via secure handoff only.
6. **Parity** — v1 prototype defines product behaviour; Authory docs define the **integration** surface only.
7. **Co-host** — sibling containers on a shared Docker network; separate DB; optional shared bucket with prefix isolation ([ops checklist](loopd-ops-env-checklist.md)).

---

## Definition of done (Authory handoff slice)

- [ ] OAuth AS + Authory client registered
- [ ] `/v1/events` + `/v1/events/{id}/media` (+ thumbs) match OpenAPI
- [ ] Staging base URL + `LOOPD_OAUTH_CLIENT_ID` / `LOOPD_OAUTH_CLIENT_SECRET` delivered for Authory `LOOPD_*` env
- [ ] Token TTL: access ~24h; refresh until revoke / ~90d max link life
- [ ] Revoke invalidates subsequent Authory calls (401)

Full Authory wiring is Authory **S-367**, not this repo.

---

## Document control

| | |
| --- | --- |
| Created | 2 Dec 2026 |
| Location when live | Loopd repo root `AGENTS.md` |
| Maintainer | Loopd project; Authory keeps this template in sync with briefing when integration rules change |
