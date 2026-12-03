# Loopd project handoff pack

Copy these Authory docs into the Loopd repo (e.g. `docs/StartBrief/`) for Cursor / agent briefing.

## Start here

| Doc | Role |
| --- | --- |
| [`loopd-project-start-briefing.md`](loopd-project-start-briefing.md) | **Day-one** — docs map, repo structure, working practices |
| [`loopd-agents-setup.md`](loopd-agents-setup.md) | Install agents, merge queue, day-one prompt |
| `loopd-agents/` | Not in this folder. Use [`loopd-agents-setup.md`](loopd-agents-setup.md) for the roles and the merge queue |
| [`loopd-frontend-brief.md`](loopd-frontend-brief.md) | Frontend port: shadcn, Tailwind, parent/child, hydration, Storybook, components |

## Integration & contracts

| Doc | Role |
| --- | --- |
| [`loopd-integration-briefing.md`](loopd-integration-briefing.md) | Product relationship, OAuth, storage, lifecycle |
| [`loopd-better-auth-config.md`](loopd-better-auth-config.md) | Authory Better Auth methods and settings for Loopd to copy |
| [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml) | **Normative** Authory←Loopd HTTP contract |
| [`loopd-import-candidate-excerpt.md`](loopd-import-candidate-excerpt.md) | Event / media → ImportCandidate field map |
| `S-367.md` | Authory consumer acceptance. Not in this folder. Use the integration briefing and the OpenAPI |

## Platform & ops

| Doc | Role |
| --- | --- |
| [`loopd-authory-platform-foundation.md`](loopd-authory-platform-foundation.md) | Authory stack, patterns, same-Docker co-hosting |
| [`loopd-ops-env-checklist.md`](loopd-ops-env-checklist.md) | Hostnames, Compose/Kamal, R2, `LOOPD_*`, TTLs |
| [`loopd-core-outputs-contract.md`](loopd-core-outputs-contract.md) | Authory shared core TF outputs Loopd consumes (S-392). Replace placeholder with Authory’s published copy |
| [`loopd-ffmpeg-handover.md`](loopd-ffmpeg-handover.md) | Shared ffmpeg service. Authory enqueues `authory` / `ffmpeg` and receives an MP4 plus a poster |
| [`loopd-AGENTS.template.md`](loopd-AGENTS.template.md) | Starter `AGENTS.md` for the Loopd repo |
| [`loopd-agent-non-goals.md`](loopd-agent-non-goals.md) | Stop-list — keep at top of Loopd agent rules |

**Precedence:** this pack leads the Cursor setup (agents, queues, and the development approach) and the shared surfaces between Authory and Loopd. The numbered documents in `docs/` are the like-for-like Loopd product. Once the environment is set up and application code starts, those documents lead Loopd features, services, and frontend and backend design patterns. Object storage, OAuth, and the contract between the products stay with this pack.

Suggested agent start prompt:

> Read `docs/StartBrief/loopd-project-start-briefing.md` and `docs/StartBrief/loopd-handoff-pack.md`. Use this pack for Cursor setup, agents, queues, and the development approach, and for shared surfaces with Authory. Implement `loopd-authory-api.openapi.yaml`. Obey `loopd-agent-non-goals.md`. Once application code starts, the numbered documents in `docs/` lead Loopd features, services, and frontend and backend patterns. Shared surfaces stay with this pack. Do not change Authory.
