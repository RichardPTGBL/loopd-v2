# Loopd v2 — project start briefing

**Purpose:** Kick off the Loopd replatform / rebuild in Cursor: what Authory already produced, how to structure the repo, how agents work, and how to go fast without redesigning the UI.

**Audience:** Richard + Loopd orchestrator session on day one.

---

## 1. Strategy (summary)

| Principle | Practice |
| --- | --- |
| Speed | Multi-agent fan-out + **one** merge queue; lean review; test once per WP + one end-of-train smoke |
| UI | **Keep Loopd v1 screens** — port, don’t redesign |
| Integration | Authory is a separate product; implement Authory’s consumer OpenAPI early |
| Isolation | Separate DB, auth, account UUIDs; optional shared Docker host / R2 bucket with prefixes |
| Stack | Next.js, Fastify, Postgres, BullMQ on Valkey, shadcn, Storybook. Loopd’s own database and Better Auth |

Full rationale: prior planning discussion; ops/co-host in [`loopd-authory-platform-foundation.md`](loopd-authory-platform-foundation.md).

---

## 2. Documents produced so far (Authory handoff)

Copy into the Loopd repo under `docs/StartBrief/` (see [`loopd-handoff-pack.md`](loopd-handoff-pack.md)).

### Integration & contracts

| Document | What it is |
| --- | --- |
| [`loopd-integration-briefing.md`](loopd-integration-briefing.md) | Normative product link: OAuth, storage 12-B, lifecycle, scopes, non-goals |
| [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml) | **Must-implement** Authory←Loopd HTTP (OAuth + events/media + thumbs) |
| [`loopd-import-candidate-excerpt.md`](loopd-import-candidate-excerpt.md) | Field map wire → Authory `ImportCandidate` |
| [`S-367.md`](S-367.md) | Authory consumer acceptance (live Connect on Authory side) |

### Platform & ops

| Document | What it is |
| --- | --- |
| [`loopd-authory-platform-foundation.md`](loopd-authory-platform-foundation.md) | Authory stack/patterns + same-Docker co-hosting |
| [`loopd-ops-env-checklist.md`](loopd-ops-env-checklist.md) | Hostnames, Compose/Kamal, R2, `LOOPD_*`, token TTLs |
| [`loopd-AGENTS.template.md`](loopd-AGENTS.template.md) | Root `AGENTS.md` starter for Loopd |
| [`loopd-agent-non-goals.md`](loopd-agent-non-goals.md) | **Stop-list** — top of every agent context |

### How to run the build (this pack)

| Document | What it is |
| --- | --- |
| **This file** | Project start: structure + working practices |
| [`loopd-agents-setup.md`](loopd-agents-setup.md) | Install agents, merge queue, day-one prompt |
| [`loopd-agents/*.md`](loopd-agents/) | Role files → `.claude/agents/` |
| [`loopd-frontend-brief.md`](loopd-frontend-brief.md) | Frontend port strategy: shadcn, Tailwind, parent/child, hydration, Storybook, component list |

### Not in this copy

`loopd-agents/` and `S-367.md` are not in this folder. Setup uses [`loopd-agents-setup.md`](loopd-agents-setup.md) and [`loopd-integration-briefing.md`](loopd-integration-briefing.md). [`messaging-dual-path.md`](messaging-dual-path.md) is Authory’s messaging train and is not a Loopd requirement.

The numbered documents in `docs/` are the v1 product brief. Stack pins are settled: Next.js, Fastify, Postgres, BullMQ on Valkey, shadcn, and Storybook.

---

## 3. Recommended project structure

```
loopd/
  AGENTS.md                 # from loopd-AGENTS.template.md
  CLAUDE.md                 # optional @AGENTS.md
  .claude/agents/           # from docs/work/loopd-agents/*.md
  apps/
    web/                    # v1 UI port (shadcn + Tailwind + Storybook)
    api/                    # OAuth AS + product API + Authory /v1
    worker/                 # ingest, thumbnails, retention
  packages/
    domain/                 # zod schemas
    api-client/             # generated from OpenAPI
    ui/                     # shadcn primitives + theme
    i18n/                   # en fr es de ru vi it hi ar pl tr; early en de ar
  db/migrations/
  openapi/
    loopd-authory-api.openapi.yaml   # copy from Authory (freeze / CR to change)
    loopd-product.openapi.yaml       # Loopd-owned full surface
  docs/
    StartBrief/             # handoff pack copies
    work/                   # WP briefs, dependencies.yaml, mr-queue.yaml
    status.md
  infra/                    # Terraform/Kamal as needed
  compose.yaml              # co-host friendly
  .env.example
```

Reference (read-only): `~/dev/reference/loopd-*` v1 prototypes.

---

## 4. Working practices

### 4.1 Agents

- **Orchestrator** = main Cursor chat.  
- Specialists: **api**, **worker**, **frontend**, **infra**, **reviewer**.  
- Setup steps: [`loopd-agents-setup.md`](loopd-agents-setup.md).  
- Every prompt starts with non-goals.

### 4.2 Work packages

- One WP = one branch `ws/<ID>-<slug>` = one worktree = one MR.  
- Brief from WP template; fill acceptance + lean tests.  
- `dependencies.yaml` gates start order.  
- Frontend brief: [`loopd-frontend-brief.md`](loopd-frontend-brief.md).

### 4.3 Merge queue

- **Max one open feature MR.**  
- Builders: local commit → **ready-for-review** → reviewer → orchestrator lands.  
- Board/queue updates on `main` only.

### 4.4 Testing (lean)

| Layer | When |
| --- | --- |
| Unit / contract (Authory OpenAPI) | Every api WP |
| Worker unit (thumb/ingest) | Every worker WP |
| Storybook | Every new shared/feature component |
| Playwright | Few smokes; prefer **one** journey pass at train end |
| Visual | Human compare to v1; optional screenshots |

Avoid re-running full matrices on every tiny WP.

### 4.5 Contracts

- Authory-facing YAML is **normative**; changes need agreement with Authory (CR).  
- Loopd product API can grow freely **without** breaking Authory paths/fields.  
- Generate `api-client`; no hand-rolled drift.

### 4.6 UI

- Match v1.  
- shadcn + Tailwind; parent→child; hydration-safe islands; Storybook — see frontend brief.  
- Media grids use **`thumbnail_url`**, not full assets.

### 4.7 Co-hosting

- Sibling containers; separate Postgres; R2 prefix `loopd/accounts/{id}/events/…`.  
- Checklist: [`loopd-ops-env-checklist.md`](loopd-ops-env-checklist.md).

### 4.8 Handoff to Authory

When Authory OpenAPI is live on staging, deliver `LOOPD_API_URL` + `LOOPD_OAUTH_CLIENT_ID` / `LOOPD_OAUTH_CLIENT_SECRET` → Authory **S-367**.

---

## 5. Day-one checklist

1. Create Loopd repo; protect `main`.  
2. Copy handoff pack → `docs/StartBrief/`.  
3. Install `.claude/agents/` from [`loopd-agents/`](loopd-agents/).  
4. Write root `AGENTS.md` from template; paste stack pins.  
5. Clone v1 references read-only; draft parity inventory (even a rough screen list).  
6. Orchestrator runs day-one prompt in [`loopd-agents-setup.md`](loopd-agents-setup.md) §7.  
7. Wave 0: scaffold monorepo + Compose + Storybook + shadcn.  
8. Wave 1: implement Authory OpenAPI (unblocks Authory in parallel).

---

## 6. Success criteria (first milestone)

- [ ] Authory consumer OpenAPI green on staging (OAuth + events + media + thumbs)  
- [ ] Credentials handed to Authory for S-367  
- [ ] At least home + event detail + upload ported from v1 and Storybook-covered for grid/upload  
- [ ] Co-host Compose path documented  
- [ ] Non-goals never violated in merged code  

---

## Document control

| | |
| --- | --- |
| Created | 2 Dec 2026 |
| Owner | Authory orchestrator (template); Loopd maintains after copy |
| Index | [`loopd-handoff-pack.md`](loopd-handoff-pack.md) |
