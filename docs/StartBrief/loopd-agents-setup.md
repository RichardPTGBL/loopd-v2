# Loopd v2 — set up Cursor agents

How to install the multi-agent team in the **new Loopd repo**, wire responsibilities, and run a merge queue without Authory’s full governance weight.

**Role definition files (copy into Loopd):** [`loopd-agents/`](loopd-agents/) → Loopd `.claude/agents/`.

---

## 1. One-time repo setup

1. Create the Loopd GitLab/GitHub repo; clone into WSL (e.g. `~/dev/loopd`).
2. Copy the [handoff pack](loopd-handoff-pack.md) into `docs/StartBrief/`.
3. Copy [`loopd-AGENTS.template.md`](loopd-AGENTS.template.md) → repo root `AGENTS.md` (edit stack pins).
4. Copy [`loopd-agent-non-goals.md`](loopd-agent-non-goals.md) to `docs/StartBrief/` (or `docs/`) and **link it first** from `AGENTS.md`.
5. Copy agent role files:

```bash
mkdir -p .claude/agents
cp /path/to/authory-platform/docs/work/loopd-agents/*.md .claude/agents/
# Optionally also symlink for Cursor Task subagents under .cursor/agents if you use that layout
```

6. Add board stubs: `docs/work/dependencies.yaml`, `docs/work/mr-queue.yaml`, `docs/status.md`, `docs/work/WP-TEMPLATE.md`.
7. Clone **v1 prototype repos** read-only under `~/dev/reference/loopd-*` (or similar). Push URL `no-push`.
8. Open the Loopd repo in Cursor (WSL). That chat is the **orchestrator**.

---

## 2. Agent roster (keep small)

| Role | File | Owns | Parallel? |
| --- | --- | --- | --- |
| **orchestrator** | main session + `orchestrator.md` | docs, contracts, queue, fan-out | — |
| **api** | `api.md` | `apps/api`, migrations, OAuth AS, Authory `/v1` | yes |
| **worker** | `worker.md` | `apps/worker`, thumbs, retention | yes (after schema) |
| **frontend** | `frontend.md` | `apps/web`, `packages/ui`, Storybook | yes (against mocks/client) |
| **infra** | `infra.md` | Compose, CI, Docker, Kamal | early + as needed |
| **reviewer** | `reviewer.md` | read-only review | after each WP |

Do **not** add editor/sync/print/integrations agents unless Loopd gains those domains.

---

## 3. Writing / editing a role `.md`

Each file in `.claude/agents/<role>.md` should include:

```markdown
---
name: <role>
description: <one line — Cursor uses this to pick the agent>
---
Preferred model: …

You are the **<role>** agent …

**You work only in:** <folders>

**Before starting:** …
**Rules:** …
**Done means:** …
```

Rules of thumb:

- **Folder ownership is law** — edit only listed paths; CR otherwise.
- Point at `docs/StartBrief/loopd-agent-non-goals.md` in every role.
- **No MR from builders** — `ready-for-review` only.
- Prefer **sonnet/fast** for api/worker/frontend/infra; **capable** for orchestrator + reviewer.
- Include worktree/sandbox notes if Cursor sandbox blocks `../loopd-wt`.

Starter content: already written under [`loopd-agents/`](loopd-agents/). Adjust package paths if Loopd’s layout differs.

---

## 4. How the orchestrator starts a subagent

In Cursor (main session):

1. Write `docs/work/<ID>.md` from the WP template.
2. Set `dependencies.yaml` status `ready` / `in_progress`.
3. Create worktree + branch:

```bash
git fetch origin
git worktree add ../loopd-wt/<ID> -b ws/<ID>-<slug> origin/main
cd ../loopd-wt/<ID> && pnpm install --frozen-lockfile
```

4. Spawn Task / subagent with:
   - Role file content or `Use the api agent …`
   - Brief path
   - “Obey non-goals. Worktree at `../loopd-wt/<ID>`. Do not open MR.”
5. When **ready-for-review**: run **reviewer** → on APPROVE → merge queue / land (one MR max).

---

## 5. Merge queue (lightweight)

Mirror Authory’s idea, simpler ledger:

`docs/work/mr-queue.yaml`:

```yaml
active: null   # { id, mr, branch } or null
queue: []      # FIFO of APPROVE tips waiting
```

Rules:

1. At most **one** open feature MR.
2. Builders never `glab mr create` / `gh pr create`.
3. Orchestrator: rebase onto `main` → format/check → push → open MR → wait merge → clear `active` → next.
4. Skip full Authory wp-audit unless Richard wants deferred-test queues; still require **local tests green** + reviewer APPROVE.

---

## 6. Waves (default plan)

| Wave | Agents | Outcome |
| --- | --- | --- |
| 0 | infra + orchestrator | Scaffold, Compose, CI, AGENTS |
| 1 | api (+ worker thumbs) | Authory OpenAPI live on staging |
| 2 | api + worker | Event CRUD, upload ingest, folders |
| 3 | frontend | v1 screen port onto API |
| 4 | api/worker | Billing / retention |
| 5 | orchestrator | `LOOPD_*` handoff → Authory S-367 |

Frontend may start wave 3 against **mocks** once OpenAPI + client exist (end of wave 1).

---

## 7. Day-one orchestrator prompt

```
You are the Loopd v2 orchestrator. Read AGENTS.md, docs/StartBrief/loopd-handoff-pack.md,
docs/StartBrief/loopd-project-start-briefing.md, and docs/StartBrief/loopd-agent-non-goals.md.
Confirm wave 0 scaffolding tasks, agent roster, and anything you need from Richard
(v1 repo paths, hostnames, R2). Do not redesign UI. Do not open MRs yet.
```

---

## Document control

| | |
| --- | --- |
| Created | 2 Dec 2026 |
| Copy into Loopd | `docs/StartBrief/loopd-agents-setup.md` + `.claude/agents/*` |
