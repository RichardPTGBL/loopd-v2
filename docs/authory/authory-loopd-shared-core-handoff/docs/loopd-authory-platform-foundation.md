# Authory platform foundation for the Loopd build

**Audience:** Loopd Cursor / engineering project.  
**Purpose:** Explain Authory’s tech stack and architectural patterns so Loopd can be designed to coexist and integrate cleanly — especially when both products run on the **same Docker hosting layout**.  
**Normative integration contract:** [`loopd-integration-briefing.md`](loopd-integration-briefing.md) (Richard, 1 Dec 2026). This document does **not** replace that briefing; it supplies Authory context and co-hosting guidance.

**Companion Authory delivery:** Phase 7 **S-367** — live Connect Loopd on Authory ([`docs/work/S-367.md`](../work/S-367.md)).

---

## 1. What Authory is (in one page)

Authory is a collaborative **photo-book** platform: accounts own books (products), members edit in real time, media lives in an account library, and print orders go through partners. Rebuild is a greenfield TypeScript monorepo; docs under `docs/` are the source of truth.

| Concern | Authory approach |
| --- | --- |
| Product unit | **Book** (generic product/surface/block model) |
| Tenancy | Every row and object key scoped by **`account_id`** |
| Auth | **Better Auth** (sessions); API and sync validate the same secret/URL |
| Authz | Single policy: **`can()`** from `@authory/permissions` — no role strings elsewhere |
| Contracts | OpenAPI + zod domain schemas; generated `@authory/api-client` |
| Real-time | One **Yjs** doc per book; **Hocuspocus** sync service |
| Jobs | **BullMQ** on **Valkey** (media, thumbnails, print, imports, retention) |
| Files | **Cloudflare R2** (+ CDN); local **MinIO** stand-in |
| Deploy | Same **Docker images** locally (Compose), staging, and production (**Kamal**) |

Loopd is a **separate product** (events / gathering media) with its **own** auth and account UUIDs. The products link only via **OAuth** and optional shared object-store **infrastructure** with **separate key prefixes** — see the [integration briefing](loopd-integration-briefing.md).

---

## 2. Monorepo layout (Authory)

```
apps/web          Next.js UI (shell, library, editor chrome, settings, checkout, admin)
apps/api          Fastify REST + Better Auth; migrations
apps/sync         Hocuspocus / Yjs
apps/worker       BullMQ consumers (media, imports, archive, orders, …)
apps/worker/render  Chromium render pool (print / soft-proof rasters)

packages/domain           zod schemas (HTTP / jobs / entities)
packages/product-model    Yjs / book document shape
packages/api-client       generated from openapi/openapi.yaml
packages/permissions      can() matrix
packages/auth             Better Auth wiring helpers
packages/ui               shadcn-based design system
packages/i18n             11 languages + RTL
packages/renderer         shared Surface / BlockView (canvas, thumbs, print)
packages/print-spec       spine, bleed, covers, page rules
packages/integrations/*   Stripe, Novu/Resend, Pexels, Pintura, imports (Loopd stub/memory), …
packages/config           shared TS/ESLint/etc.

infra/            Terraform, Dockerfiles, Kamal, Compose helpers
tests/            e2e, visual, a11y, contract, integration, load, print
docs/             plan, data model, UI architecture, work packages
```

**Tooling:** pnpm + Turborepo, Node **24.18**, TypeScript strict, Prettier, GitLab CI.

---

## 3. Tech stack (pinned / current)

| Layer | Choice |
| --- | --- |
| Web | Next.js **16.4**, React, Tiptap, react-moveable, dnd-kit |
| API | Fastify, zod validation at boundaries |
| Auth | Better Auth |
| Sync | Hocuspocus + Yjs (+ Valkey coordination across nodes) |
| DB | PostgreSQL (Compose locally; Azure Flexible Server → later OVH) |
| Cache / queues | Valkey 8; BullMQ |
| Object storage | Cloudflare R2; MinIO in Compose |
| Email / SMS (interim) | Resend (+ Twilio); Novu for in-app later (Phase 7 messaging) |
| Payments | Stripe + Stripe Tax |
| Media | sharp; pdf-lib; Chromium render pool |
| Edge | Cloudflare DNS / CDN / WAF |
| Deploy | Docker + **Kamal**; Terraform for cloud layout |
| UI system | shadcn/ui → `@authory/ui`; Storybook first |

Full architecture narrative: `docs/01-plan-requirements-architecture.md`. Data model: `docs/05-data-model.md`. UI patterns: `docs/06-ui-component-architecture.md`.

---

## 4. Architectural design patterns (reuse these in Loopd)

### 4.1 Contracts first

- Shared shapes live in **zod** (`packages/domain`) and **OpenAPI**.
- Clients are **generated** (`packages/api-client`); do not hand-roll drift.
- Contract changes go through an orchestrator **change request**, not ad-hoc edits in feature apps.
- Loopd should publish a stable **HTTP + OAuth** contract Authory can adapter against (already sketched in the [briefing §6](loopd-integration-briefing.md#6-apis-loopd-must-publish-authory-contract)).

### 4.2 Tenancy and soft delete

- **`account_id` on every table and query.**
- Soft delete + retention schedules (05 §10); workers GC.
- Object keys include account (and product) prefixes so deletes and quotas stay tractable.

### 4.3 One permission policy

- All “who can do this?” checks go through **`can()`** (`packages/permissions`).
- Lint fails on role/status strings outside that package.
- Authory Connect Loopd is **owner-only**; agents may browse/import after Connect via normal library permissions ([briefing §3](loopd-integration-briefing.md#3-connection-model-oauth)).

### 4.4 Registries and one renderer (front end)

- Extend behaviour via **registries** (blocks, menus, inspector sections) — not copied components.
- **One renderer** per block type for canvas, thumbs, preview, and print (`packages/renderer`).
- Storybook catalogue + a11y; import boundaries between features (dependency-cruiser).

### 4.5 Adapter ports for integrations

- Third parties sit behind typed adapters in `packages/integrations/*` with **memory** doubles and **live** HTTP (or stubs until credentials exist).
- Import providers share one OAuth + job shape: Instagram, Google Photos, and **Loopd** as `import_provider` peers ([briefing §8](loopd-integration-briefing.md#8-uniform-import-product-rule-authory)).
- Tokens at rest: encrypted blobs on `integration_connection`; never logged.

### 4.6 Jobs and flows

- Side effects that can fail or retry use **BullMQ** (and Flows where needed), not inline fire-and-forget.
- Import of remote media → `import.assets` job → fetch → `core.asset` under Authory prefix → `media.process`.

### 4.7 Copy / COW for borrowed media

- Authory **copy-on-place** (or import) before a book depends on Loopd (or other provider) bytes.
- Edits (e.g. Pintura) are **copy-on-write** into Authory storage.
- Books must not hold live foreign-only object refs ([briefing §4](loopd-integration-briefing.md#4-storage-and-media-rules)).

### 4.8 Thumbnails and derivatives

| Stage | Owner |
| --- | --- |
| Event browse grid (pre-copy) | **Loopd** — each media item must expose **`thumbnail_url`** (+ optional `thumbnail_url_requires_auth`) on `GET /v1/events/{id}/media` ([briefing §6](loopd-integration-briefing.md#6-apis-loopd-must-publish-authory-contract)). Authory does not fetch full `source_url` for every tile. |
| After import / copy-on-place | **Authory** — `media.process` writes Authory-owned thumbs/derivatives under `accounts/{authory_account_id}/…`. Loopd need not match Authory sizes or formats. |
| Book canvas / print / soft-proof | **Authory** — `packages/renderer` + render pool; Loopd is out of path once bytes are copied. |

### 4.9 Portability

- Application code avoids cloud-provider SDKs beyond S3-compatible APIs.
- Same images in Compose, staging, and production; infra differs via Terraform/Kamal config.

---

## 5. Runtime services (Authory)

```mermaid
flowchart LR
  subgraph edge [Cloudflare]
    CDN[CDN_WAF_DNS]
  end
  subgraph hosts [App hosts Kamal or Compose]
    web[web_Next]
    api[api_Fastify]
    sync[sync_Hocuspocus]
    worker[worker_BullMQ]
    render[render_Chromium]
  end
  pg[(Postgres)]
  vk[(Valkey)]
  r2[(R2_or_MinIO)]
  CDN --> web
  CDN --> api
  CDN --> sync
  web --> api
  sync --> api
  sync --> vk
  sync --> pg
  api --> pg
  api --> vk
  api --> r2
  worker --> vk
  worker --> pg
  worker --> r2
  worker --> api
  render --> r2
```

| Service | Role | Typical port (local) |
| --- | --- | --- |
| `web` | Next.js UI | 3000 |
| `api` | REST, auth, presigns, import OAuth callbacks | 3001 |
| `sync` | Collaborative editing WebSockets | 3002 |
| `worker` | Async jobs | — |
| `render` | Print/soft-proof rasters (private) | — |
| `postgres` | System of record | 5432 |
| `valkey` | Locks, pub/sub, BullMQ | 6379 |
| `minio` | Local R2 stand-in | 9000 |
| `mailpit` | Local SMTP catcher | 1025 / 8025 |

Health: services expose `/health` (api/sync). Compose waits on healthy dependencies before apps.

---

## 6. Docker hosting: how Authory runs today

### 6.1 Local — Docker Compose

File: repo-root [`compose.yaml`](../../compose.yaml).

- **Infra always:** `postgres`, `valkey`, `minio`, `mailpit`.
- **Apps profile:** `docker compose --profile apps up` builds/runs `api`, `sync`, `worker`, `web` (and related) on the **same Compose network** (`name: authory`).
- Apps talk by **service DNS** (`postgres`, `valkey`, `minio`, `api`).
- Host binds are loopback-only (e.g. `127.0.0.1:3001`).
- Shared env pattern: `DATABASE_URL`, `VALKEY_URL`, `S3_*`, `BETTER_AUTH_*`, `API_INTERNAL_URL=http://api:3001`.

This is the mental model for “one Docker hosting instance”: **one Compose project / one private Docker network**, many containers.

### 6.2 Staging / production — Kamal on lean hosts

From `docs/01` §5.1 and `docs/09`:

- **Lean launch:** two small Linux VMs; each runs **web + api + sync + worker** containers; Valkey primary/replica across the pair; render pool on one host; managed Postgres; R2 outside the VMs.
- **Kamal** deploys the same images over SSH (Azure UK South while credits last → Hetzner later).
- **Cloudflare** terminates public HTTPS and routes hostnames to the load balancer / hosts.
- Private paths (render, internal cron) stay off the public internet (WAF / network rules).

Nothing in Authory requires Kubernetes at launch.

---

## 7. Co-hosting Loopd on the same Docker instance

### 7.1 Goals

1. Honour the [integration briefing](loopd-integration-briefing.md): **separate platforms**, separate auth/DB/account UUIDs, OAuth link, prefix-isolated storage, independent close/billing.
2. Share **ops cost** where safe: same VMs / same Compose project / same R2 **bucket** (optional), same edge account.
3. Avoid coupling process crashes, migrations, or dormancy jobs across products.

### 7.7 Shared Terraform core (decided 3 Dec 2026)

**Do not** pursue a jointly written mega-core. Authory already runs the lean hosts, edge, and co-host layout.

| Layer | Owner | Applies |
| --- | --- | --- |
| **Shared core** | **Authory** | Network, lean hosts, LB, baseline firewall, product-agnostic edge/bucket wiring; **stable outputs** |
| **Authory stack** | Authory | Authory Postgres, Authory hostnames/DNS, Authory Kamal + secrets |
| **Loopd stack** | Loopd (`infra/` in loopdv2) | Loopd DB, `loopd-*` Kamal, Loopd hostnames/secrets, prefix/IAM, Loopd CI |

Order: **Authory applies core first** → Authory and/or Loopd stacks on top. Loopd may document the consumer contract (Wave 4.5) so Authory’s core matches what Loopd expects — Loopd does **not** author the shared core.

Normative output names and share rules: [`loopd-core-outputs-contract.md`](loopd-core-outputs-contract.md). Authory delivery WP: **S-392**.

### 7.2 Recommended layout (Compose / single host cluster)

Treat Loopd as **sibling services** on the **same Docker network**, not processes inside Authory containers.

```mermaid
flowchart TB
  subgraph cf [Cloudflare]
    authory_host[authory.app]
    loopd_host[loopd.app_or_subdomain]
  end
  subgraph docker [Docker network authory_or_shared]
    subgraph authory_apps [Authory]
      a_web[authory-web]
      a_api[authory-api]
      a_sync[authory-sync]
      a_worker[authory-worker]
    end
    subgraph loopd_apps [Loopd]
      l_web[loopd-web]
      l_api[loopd-api]
      l_worker[loopd-worker_optional]
    end
    a_pg[(postgres_authory_db)]
    l_pg[(postgres_loopd_db)]
    vk[(valkey_shared_or_split)]
    minio[(minio_or_R2_gateway)]
  end
  authory_host --> a_web
  authory_host --> a_api
  authory_host --> a_sync
  loopd_host --> l_web
  loopd_host --> l_api
  a_api --> a_pg
  l_api --> l_pg
  a_api --> vk
  l_api --> vk
  a_worker --> minio
  l_worker --> minio
  a_api -->|"OAuth_and_HTTPS_events_API"| l_api
```

| Resource | Share? | Rule |
| --- | --- | --- |
| Docker network / VMs | **Yes** | Same Compose project or Kamal host roles |
| Container images / processes | **No** | Separate `loopd-*` services; independent deploys |
| Postgres **instance** | Optional | Prefer **separate database** (or cluster) named for Loopd; never share Authory `core` schemas |
| Valkey | Optional | Separate instance **or** shared with **hard key prefixes** (`loopd:` vs Authory queues); do not share BullMQ queue names |
| Object store bucket | Optional | Same R2/MinIO bucket OK; **prefixes** `accounts/{authory_account_id}/…` vs `loopd/accounts/{loopd_account_id}/events/…` ([briefing §4](loopd-integration-briefing.md#4-storage-and-media-rules)) |
| Edge / TLS | **Yes** | Different hostnames → different origin services |
| Better Auth / Cognito | **No** | Separate IdPs; OAuth between apps only |
| Secrets | Split | Per-product env files / Kamal secrets; Authory holds `LOOPD_CLIENT_*` as OAuth **client** |

### 7.3 Network paths that matter for integration

1. **Browser OAuth (public):** Authory web → Loopd authorize URL → redirect → Authory `POST /imports/connections/callback` (Authory is OAuth **client**; Loopd is **AS**) — [briefing §3](loopd-integration-briefing.md#3-connection-model-oauth).
2. **Server-to-server (Authory → Loopd):** Authory api/worker calls Loopd `GET /v1/events` and media APIs with the stored access token. Prefer **public Loopd API hostname** (same as production) even in Compose, or an internal alias `http://loopd-api:PORT` **only** if TLS and host verification are designed for it. Do not mount Loopd DB into Authory.
3. **Media bytes:** Authory worker fetches `source_url` (Bearer if required) and **writes copies** under Authory prefixes. Loopd never needs write access to Authory prefixes.
4. **No Authory → Loopd writes** to event storage at launch ([briefing](loopd-integration-briefing.md)).

### 7.4 Example Compose sketch (illustrative)

Not checked into Authory yet — for the Loopd repo / a shared ops overlay:

```yaml
# Conceptual — Loopd services join the existing network
services:
  loopd-api:
    image: loopd-api:local
    networks: [authory_default]   # or external: name: authory_default
    environment:
      DATABASE_URL: postgres://…@loopd-postgres:5432/loopd
      # optional shared minio:
      S3_ENDPOINT: http://minio:9000
      S3_BUCKET: authory   # same bucket, different key prefix
  loopd-web:
    image: loopd-web:local
    networks: [authory_default]
  loopd-postgres:
    image: postgres:17-alpine
    networks: [authory_default]
```

Authory’s existing `api` / `worker` gain env such as `LOOPD_API_URL`, `LOOPD_CLIENT_ID`, `LOOPD_CLIENT_SECRET` (already named in Authory `.env.example`; live client lands in **S-367**).

### 7.5 Kamal / lean VM sketch

On each lean app server (or a dedicated Loopd role once load grows):

| Container | Product |
| --- | --- |
| `authory-web`, `authory-api`, `authory-sync`, `authory-worker` | Authory |
| `loopd-web`, `loopd-api`, (`loopd-worker`) | Loopd |

- Deploy pipelines stay **independent** (Authory GitLab vs Loopd repo) so a Loopd release does not require Authory CI green and vice versa.
- Health checks and Kamal `proxy` / labels route by **hostname**.
- Scale Loopd workers separately when event upload volume spikes — without scaling Authory sync nodes.

### 7.6 Failure and lifecycle isolation

Align with [briefing §5](loopd-integration-briefing.md#5-account-lifecycle-and-revocation):

- Authory dormancy/delete must **not** DROP Loopd databases or `loopd/accounts/…` prefixes.
- Loopd paid-event retention must **not** depend on Authory account staying open.
- OAuth revoke / disconnect only clears Authory’s grant and Event browse; **copied** Authory assets remain.

---

## 8. How the products operate together (runtime story)

1. User works in **Authory** (Better Auth session, `account_id` A).
2. Owner **Connect Loopd** → Loopd login/consent → Authory stores `integration_connection` (+ optional foreign `loopd_account_id`).
3. Authory Event scope lists events via Loopd API (cache in `loopd_event_cache`); live events use poll `added_since`.
4. Placing media in a book or importing runs Authory **worker** copy into `accounts/A/…` with `source=loopd`.
5. User may keep using **Loopd** alone for events; Authory may later go dormant — Loopd billing unchanged.
6. Disconnect stops cross-read; books already using copies stay valid.

Detailed rules, scopes, and API field lists: **[`loopd-integration-briefing.md`](loopd-integration-briefing.md)**.

---

## 9. Patterns Loopd should mirror (and what not to copy)

| Mirror | Why |
| --- | --- |
| TypeScript + zod at HTTP boundaries | Same adapters Authory already expects |
| Account-scoped data + prefix object keys | Tenancy and independent delete |
| Docker images + Compose/Kamal | Co-host on Authory’s lean layout |
| OAuth AS with refresh + revoke | Matches Authory import connector interface |
| Job queue for heavy media work | Avoid blocking API on uploads/transcodes |

| Do not assume | Why |
| --- | --- |
| Shared Better Auth user table | Briefing: separate identity stores |
| Shared `account.id` | Different UUIDs always |
| Authory `can()` for Loopd UI | Loopd has its own roles/product |
| Writing into Authory Yjs from Loopd | Out of scope; books own copies |
| One Postgres schema for both | Independent migrations and dormancy |

---

## 10. Authory touchpoints for Loopd engineers

| Path | Notes |
| --- | --- |
| [`loopd-integration-briefing.md`](loopd-integration-briefing.md) | Product / identity / storage / lifecycle decisions |
| [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml) | **Normative** Authory←Loopd HTTP contract (OAuth + events/media) |
| [`loopd-import-candidate-excerpt.md`](loopd-import-candidate-excerpt.md) | Wire → ImportCandidate / event cache field map |
| [`loopd-handoff-pack.md`](loopd-handoff-pack.md) | Full pack index for the Loopd repo |
| [`loopd-AGENTS.template.md`](loopd-AGENTS.template.md) | Loopd `AGENTS.md` starter |
| [`loopd-agent-non-goals.md`](loopd-agent-non-goals.md) | Agent stop-list |
| [`loopd-ops-env-checklist.md`](loopd-ops-env-checklist.md) | Hostnames, Compose/Kamal, R2, OAuth env, TTLs |
| [`docs/work/S-367.md`](../work/S-367.md) | Authory WP that consumes the OpenAPI (consumer acceptance) |
| `packages/integrations/imports/src/loopd.ts` | Stub/memory adapter Authory will replace |
| `apps/api/src/imports/` | OAuth start/callback/revoke, events list, import enqueue |
| `apps/worker/src/imports/` | Fetch + insert `source=loopd` assets |
| `compose.yaml` | Local multi-container pattern to extend |
| `docs/01-…`, `docs/05-…`, `docs/09-…` | Architecture, data model, hosting costs |

---

## 11. Suggested Loopd build alignment

1. Wait for Authory **S-392** shared core outputs ([`loopd-core-outputs-contract.md`](loopd-core-outputs-contract.md)); implement **Loopd stack only** on those outputs (do not rewrite Authory core).
2. Ship Loopd as its own repo/services with Docker images that run on Authory’s Compose network / Kamal hosts.
3. Implement [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml) (OAuth AS + events/media + thumbs) per the briefing — including member sign-in and media bytes for live Connect.
4. Use separate Postgres database; optional shared R2 with `loopd/accounts/{id}/events/…`.
5. Hand `LOOPD_API_URL` + client credentials to Authory for **S-367**.
6. Only later: reverse Connect Authory, push updates, agency/white-label ([briefing §9–10](loopd-integration-briefing.md)).

---

## Document control

| | |
| --- | --- |
| Created | 2 Dec 2026 |
| Updated | 3 Dec 2026 — §7.7 shared core ownership; S-392 |
| Owner | Authory orchestrator (docs); Loopd project consumes |
| Supersedes | Informal “shared UUID” drafts — use briefing instead |
| Related | Phase 7 messaging is separate from Loopd live connect |
