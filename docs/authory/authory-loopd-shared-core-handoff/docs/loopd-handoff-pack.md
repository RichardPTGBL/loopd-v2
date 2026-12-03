# Loopd project handoff pack

Copy these Authory docs into the Loopd repo (e.g. `docs/authory/`) for Cursor / agent briefing.

## Start here

| Doc | Role |
| --- | --- |
| [`loopd-project-start-briefing.md`](loopd-project-start-briefing.md) | **Day-one** — docs map, repo structure, working practices |
| [`loopd-agents-setup.md`](loopd-agents-setup.md) | Install agents, merge queue, day-one prompt |
| [`agents/`](agents/) | Role `.md` files → Loopd `.claude/agents/` |
| [`loopd-frontend-brief.md`](loopd-frontend-brief.md) | Frontend port: shadcn, Tailwind, parent/child, hydration, Storybook, components |

## Integration & contracts

| Doc | Role |
| --- | --- |
| [`loopd-integration-briefing.md`](loopd-integration-briefing.md) | Product relationship, OAuth, storage, lifecycle |
| [`loopd-authory-api.openapi.yaml`](loopd-authory-api.openapi.yaml) | **Normative** Authory←Loopd HTTP contract |
| [`loopd-import-candidate-excerpt.md`](loopd-import-candidate-excerpt.md) | Event / media → ImportCandidate field map |
| [`docs/work/S-367.md`](../work/S-367.md) | Authory consumer acceptance (live Connect) |

## Platform & ops

| Doc | Role |
| --- | --- |
| [`loopd-authory-platform-foundation.md`](loopd-authory-platform-foundation.md) | Authory stack, patterns, same-Docker co-hosting; **§7.7 shared TF core** |
| [`loopd-core-outputs-contract.md`](loopd-core-outputs-contract.md) | **Normative** shared-core outputs Loopd Terraform must consume |
| [`loopd-better-auth-config.md`](loopd-better-auth-config.md) | Authory Better Auth setup: email/password, links, OTP, SMS, sessions, password rules |
| [`loopd-ops-env-checklist.md`](loopd-ops-env-checklist.md) | Hostnames, Compose/Kamal, R2, `LOOPD_*`, TTLs; core then S-367 handoff |
| [`loopd-AGENTS.template.md`](loopd-AGENTS.template.md) | Starter `AGENTS.md` for the Loopd repo |
| [`loopd-agent-non-goals.md`](loopd-agent-non-goals.md) | Stop-list — keep at top of Loopd agent rules |
| [`docs/work/S-392.md`](../work/S-392.md) | Authory WP that publishes core TF outputs |

**Still owned by Loopd (not in this pack):** v1 prototype parity brief / feature inventory from the old repos.

Suggested agent start prompt:

> Read `docs/authory/loopd-project-start-briefing.md` and `docs/authory/loopd-handoff-pack.md`. Integration = Authory pack. Product UX = v1 parity (no redesign). Implement `loopd-authory-api.openapi.yaml`. Obey `loopd-agent-non-goals.md`. Frontend follows `loopd-frontend-brief.md`. Do not change Authory.
