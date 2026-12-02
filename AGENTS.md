# Loopd v2 agent rules

Read [`docs/StartBrief/loopd-agent-non-goals.md`](docs/StartBrief/loopd-agent-non-goals.md) first.

## Precedence

`docs/StartBrief/` leads Cursor setup, agents, queues, the development approach, and the shared surfaces between Authory and Loopd. Once application code starts, the numbered documents in `docs/` lead Loopd features, services, and frontend and backend patterns. Object storage, OAuth, and the Authory contract stay with the start brief.

## Non-goals

- Separate platforms. Different account UUIDs. Link only via OAuth.
- Do not write Authory books, Yjs, or Authory object prefixes. Do not merge user tables. No email auto-link.
- Do not build “Connect Authory” inside Loopd, or white-label of both products. Loopd agency seats are in the numbered product.
- The Authory-facing surface is [`docs/StartBrief/loopd-authory-api.openapi.yaml`](docs/StartBrief/loopd-authory-api.openapi.yaml). A copy lives at `openapi/loopd-authory-api.openapi.yaml`. Breaking changes need an agreed change request.
- Do not use Authory's user table or Authory's `can()` for Loopd sessions and roles.

## Stack

| Layer | Choice |
| --- | --- |
| Language | TypeScript |
| Web | Next.js, shadcn, Tailwind, Storybook |
| API | Fastify and zod |
| Database | Postgres, Loopd's own database |
| Jobs | BullMQ on Valkey. Prefix `loopd:` when Valkey is shared |
| Auth | Loopd's own Better Auth. Methods are copied from [`docs/StartBrief/loopd-better-auth-config.md`](docs/StartBrief/loopd-better-auth-config.md) and are not invented here |
| Authory link | Loopd is the OAuth authorization server. Authory is the client |
| Object storage | R2 or MinIO. Prefix `loopd/accounts/{loopd_account_id}/events/…` |
| Package manager | pnpm |

## Product

The numbered documents in `docs/` are the like-for-like event product. Start at [`docs/README.md`](docs/README.md).

## Agent roster

Orchestrator is this chat. Specialists are api, worker, frontend, infra, and reviewer. Role files are in `.claude/agents/`. `loopd-agents/` and `S-367.md` are not in this repository.

## Done for the Authory handoff

- OAuth authorization server with `events.read` and `media.read`
- `/v1/events` and `/v1/events/{id}/media`, including thumbnails, match the OpenAPI
- Access tokens last about 24 hours. Refresh lasts until revoke or about 90 days
- Staging URL and client credentials are handed to Authory outside git
