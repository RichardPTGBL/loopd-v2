# Loopd agent non-goals (stop-list)

**Put this at the top of Loopd agent rules / `AGENTS.md`.**  
Source: [`loopd-integration-briefing.md`](loopd-integration-briefing.md) §9 (+ identity/storage decisions).  
Do **not** implement these without an explicit written decision that supersedes the briefing.

---

## Hard stop

| Do not | Why |
| --- | --- |
| Merge Authory and Loopd user / account tables | Separate platforms; separate identity stores |
| Force or rewrite Loopd `account.id` to equal Authory `account.id` | Different UUIDs **always**; OAuth link only |
| Auto-link accounts by email | No email matching |
| Write into Authory books, Yjs docs, or `accounts/{authory_id}/…` storage | Authory copies Loopd media into its own prefix; Loopd never mutates Authory |
| Let Authory (or books) depend on live Loopd-only object URLs for print/Yjs | Copy-on-place / import first |
| Shared content-addressed blobs with dual close semantics | Independent dormancy and delete |
| Authory writing Loopd events / Loopd object prefixes | Launch is read-only Authory → Loopd (OAuth + list/fetch) |
| “Connect Authory” inside Loopd product UI | Later phase |
| Full white-label of both products | Later. Loopd agency seats of 5, 10, or 20 are in this build. The agency does not become owner of events inside a sub-account |
| Rely on Authory Novu / inbox / Phase 7 messaging | Separate Authory workstream |
| Invent Authory-facing endpoints outside [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml) and expect Authory S-367 to follow | Consumer contract is Authory-drafted; change via agreed CR |
| Put Loopd tables in Authory’s Postgres schema / migrations | Separate database (or cluster) |
| Share BullMQ queue names or Valkey keys without a `loopd:` prefix | Isolation under co-hosting |
| Treat Authory `can()` / Better Auth as Loopd’s authz/authn | Loopd owns its own sessions and roles |

---

## Allowed (do these)

- Implement OAuth AS with scopes `events.read` + `media.read`
- Implement Authory OpenAPI (`/oauth/*`, `/v1/events`, media + `thumbnail_url`)
- Register Authory as an OAuth client; hand off credentials
- Own Loopd billing, retention, event CRUD, uploads, contributor UX (v1 parity)
- Co-host on the same Docker network / VMs with separate processes and DB
- Optional same R2/MinIO **bucket** with `loopd/accounts/{loopd_account_id}/events/…` prefix

---

## If an agent proposes a stop-list item

1. Refuse and cite this doc + briefing §9.
2. Ask for a decision change (briefing update) before coding.
3. Do not “temporarily” share UUIDs or write across prefixes.

---

## Document control

| | |
| --- | --- |
| Created | 2 Dec 2026 |
| Sync with | briefing §9, foundation §9 |
