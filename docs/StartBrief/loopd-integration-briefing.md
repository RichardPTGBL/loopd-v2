# Loopd × Authory integration briefing

**Audience:** Loopd Cursor / engineering project building Loopd and the Authory-facing APIs.  
**Companion Authory WP:** [`S-367.md`](S-367.md) (Phase 7 — live Connect Loopd on Authory).  
**Platform foundation (stack, patterns, same-Docker co-hosting):** [`loopd-authory-platform-foundation.md`](loopd-authory-platform-foundation.md).  
**Authory-facing OpenAPI (normative HTTP):** [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml).  
**Field mapping excerpt:** [`loopd-import-candidate-excerpt.md`](loopd-import-candidate-excerpt.md).  
**Handoff pack index:** [`loopd-handoff-pack.md`](loopd-handoff-pack.md).  
**Project start (agents, structure, practices):** [`loopd-project-start-briefing.md`](loopd-project-start-briefing.md).  
**Status:** Decided with Richard 1 Dec 2026. Supersedes earlier “shared account UUID / rewrite Loopd id” drafts.

---

## 1. Product relationship

| | Authory | Loopd |
| --- | --- | --- |
| Product | Photo books / print | Events / media gathering |
| Revenue | Primarily when a **book is ordered** | Free tier + **paid per-event** (storage/features; ~**300%** markup, timed) |
| Dormancy / close | Tight Authory storage and account close rules | Independent; paid events may outlive an Authory account |
| Identity | Better Auth + Authory `user` / `account` | **Loopd’s own** auth + accounts |
| Account UUID | Authory `account.id` | **Different** Loopd `account.id` always |

They are **two platforms**. Do **not** merge user tables or force one UUID. Link only via **OAuth**. One side can close without deleting the other.

White-label of both products, and “Connect Authory” inside Loopd, are later. Loopd agency seats of 5, 10, or 20 are in this build. The agency does not own the events inside a sub-account.

---

## 2. What is shared vs separate

### Shared (optional infrastructure)

- Same **object-store provider/bucket** is allowed for ops convenience.
- Keys must use **separate prefixes per product account UUID** (no shared folder that assumes one id).

### Separate

- User/auth databases and sessions
- Billing, quotas, dormancy
- Event metadata and Authory library/book metadata
- Product UIs

### Authory must not

- Write into Loopd’s event object store
- Rely on live Loopd URLs inside book Yjs / print
- Auto-link by email

---

## 3. Connection model (OAuth)

Follow the **same pattern Authory uses for Instagram / Google Photos** (and planned Dropbox / OneDrive): standard OAuth connect → encrypted tokens → list/import → copy into Authory → disconnect.

### Launch direction

**Authory is the OAuth client; Loopd is the authorization server.**

1. Owner in Authory clicks **Connect Loopd**.
2. Browser redirects to Loopd authorize URL (user must sign in to Loopd if needed).
3. User consents to scopes for the **Loopd account bound to that Loopd login**.
4. Authory exchanges `code` → tokens; stores on `integration_connection` (`provider=loopd`, `external_account_id` = Loopd account UUID, encrypted `token_blob`, scopes, expiry).
5. Optionally mirror foreign id on Authory `account.loopd_account_id` (**foreign key only**, not storage primary).

**No email matching.** Reverse “Connect Authory” in Loopd = later phase.

### Scopes (launch)

- `events.read`
- `media.read`

No Authory→Loopd write scopes at launch.

### Tokens

- Short-lived access (~24 hours).
- Refresh tokens allowed until **revoke** or **max link lifetime (~90 days)** then re-consent.
- Disconnect from Authory or revoke on Loopd invalidates the grant.

### Who may Connect / Disconnect (Authory)

**Account owner only.** Agents do not Connect or Disconnect.

### After Connect

Agents with normal Authory library/`can()` rights may **browse Event media and copy-on-place**. They do not manage the link.

---

## 4. Storage and media rules

### Layout

```
# Loopd-owned (example)
loopd/accounts/{loopd_account_id}/events/{event_id}/...

# Authory-owned (existing pattern)
accounts/{authory_account_id}/...
```

Same bucket optional; **prefixes never share account UUID namespaces across products**.

### Browse vs book use

| Action | Behaviour |
| --- | --- |
| Event browse in Authory | While OAuth valid, Authory calls Loopd APIs and loads **`thumbnail_url`** (and signed/Bearer URLs as needed) for grids |
| Use in a book / keep in Authory library | **Copy-on-place (or import job)** into Authory library: new `core.asset` with `source=loopd`, `source_event_id`, full bytes from `source_url` under Authory prefix; Authory then runs **`media.process`** for its own derivatives/thumbs |
| Edit in Authory (e.g. Pintura) | **Copy-on-write**: new Authory object + asset; do not mutate Loopd bytes |

Books must **never** hold live Loopd-only object refs.

---

## 5. Account lifecycle and revocation

| Event | Loopd | Authory |
| --- | --- | --- |
| **Disconnect / token expiry** | Account + events unchanged | Cross-read stops; `integration_connection` revoked; event cache unused; **copied assets remain** |
| **Loopd deletes event/media** | Metadata + Loopd objects removed | Authory **copies unchanged**; books that already copied stay valid |
| **Loopd account closed** | Loopd gone | Connection revoked; Authory account + copies unchanged |
| **Authory account deleted** (retention path) | Untouched | Authory prefix, books, copies gone |
| **Authory ownership transfer** | Untouched | Copies stay on account; **new owner must Connect again** (user-scoped connection) |

Independent close is intentional: paid Loopd events can remain after Authory dormancy/close, and vice versa.

---

## 6. APIs Loopd must publish (Authory contract)

**Normative OpenAPI (paths, schemas, examples):** [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml).  
Authory **S-367** codes the live adapter against that file. Loopd must implement **at least** that surface; Loopd’s own product API may be larger.

Summary (details and examples live in the YAML):

### OAuth

- `GET /oauth/authorize`, `POST /oauth/token`, `POST /oauth/revoke` (Authorization Code + refresh + revoke).
- Consent UI lists scopes and which Loopd account is linked.
- Token response includes `loopd_account_id` (uuid). Access ~24h; refresh until revoke / ~90-day max link life.

### Data (Bearer access token)

1. **`GET /v1/events`** — list events for the token’s Loopd account.
2. **`GET /v1/events/{event_id}/media`** — page of media (`folder?`, `added_since?`, `cursor?`, `limit?`), including required **`thumbnail_url`** and **`thumbnail_url_requires_auth`**.
3. Media / thumbnail download: honour Bearer when `*_requires_auth` is true.

### Live updates (v1)

Authory **polls** `added_since` while an event is open. Push/SSE = later.

### Errors

- `401` → Authory treats as `ImportAuthError` (refresh or reconnect).
- Revoked grant → subsequent API calls fail closed.

---

## 7. Authory surfaces (for Loopd awareness)

Already scaffolded; live path blocked on this API:

- `POST /imports/connections` + `/callback` + `DELETE …/{id}`
- `GET /imports/loopd/events` + `loopd_event_cache`
- `POST /imports/assets` → worker `import.assets` (`source=loopd`)
- Library **Event** scope UI (enable in **S-367**)
- Notifications catalogue: `loopd.connected` / `loopd.disconnected` (wire when Connect ships)

Memory/stub only today (`IMPORTS_DRIVER`; live Loopd = stub until API exists). Residual tracked historically as **S-046**; Authory delivery = **S-367**.

---

## 8. Uniform import product rule (Authory)

All cloud image sources use the **same Connect flow** in Authory:

- Personal: Google Photos, Dropbox, OneDrive, Apple Photos, Instagram
- Events: **Loopd**

Apple may remain a **device picker** for some paths; Dropbox/OneDrive follow this OAuth pattern when scheduled. Loopd must still behave like Instagram/Google Photos from Authory’s import adapter perspective.

---

## 9. Non-goals (this briefing)

- Shared single account UUID / rewriting Loopd UUID to Authory’s
- Shared content-addressed blobs across products with dual close
- Email-based auto linking
- Authory writing Loopd events
- “Connect Authory” inside Loopd
- Full white-label of both products. Loopd agency seats are in scope
- Novu/inbox work (Phase 7 messaging is separate)

---

## 10. Suggested Loopd build order

1. OAuth AS (clients, scopes, refresh, revoke) + Authory client registration.
2. Events + media list APIs + authenticated media URLs.
3. Prefix layout + retention aligned to Loopd billing (not Authory dormancy).
4. Revoke propagation and token expiry.
5. Implement [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml); hand credentials + base URL to Authory for **S-367**.
6. Later: reverse Connect; push updates; agency/white-label.

---

## 11. References (Authory repo)

**Share with Loopd** — full list in [`loopd-handoff-pack.md`](loopd-handoff-pack.md):

- [`loopd-project-start-briefing.md`](loopd-project-start-briefing.md) — day-one structure + practices
- [`loopd-agents-setup.md`](loopd-agents-setup.md) + [`loopd-agents/`](loopd-agents/) — Cursor agent roles
- [`loopd-frontend-brief.md`](loopd-frontend-brief.md) — UI port (shadcn / Tailwind / Storybook)
- [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml) — Authory-facing HTTP contract
- [`loopd-import-candidate-excerpt.md`](loopd-import-candidate-excerpt.md) — ImportCandidate / event field map
- [`loopd-authory-platform-foundation.md`](loopd-authory-platform-foundation.md) — stack + Docker co-hosting
- [`loopd-AGENTS.template.md`](loopd-AGENTS.template.md) — Loopd repo `AGENTS.md` starter
- [`loopd-agent-non-goals.md`](loopd-agent-non-goals.md) — agent stop-list (top of Loopd rules)
- [`loopd-ops-env-checklist.md`](loopd-ops-env-checklist.md) — hostnames, R2, `LOOPD_*`, TTLs
- [`S-367.md`](S-367.md) — Authory consumer acceptance

Also:

- `docs/05-data-model.md` §11 (update when S-367 lands — foreign id + OAuth, not shared UUID)
- `docs/06-ui-component-architecture.md` §11.9d Event scope
- `packages/integrations/imports` (`loopd.ts`, Instagram/Google Photos as pattern peers)
- `apps/api/src/imports/`
- Suggestions **S-046** (residual), **S-367** (Phase 7 delivery)
