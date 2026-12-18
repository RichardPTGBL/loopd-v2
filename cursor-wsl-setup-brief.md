# Briefing for Cursor: set up Loopd v2 on the shared WSL Ubuntu environment

Audience: the Cursor agent running in WSL Ubuntu on Richard's PC.
Goal: get Loopd v2 running locally next to the existing Authory project, without disturbing Authory.

## 1. Context

- Loopd v2 is an event photo and video product (guest sign-in, photo wall, event settings, agency accounts). Authory is a separate product. They are separate platforms and link only through OAuth (Loopd is the authorization server).
- Authory already lives at `~/dev/authory-platform` and is developed in Cursor on this WSL image with Docker. Authory's repo is in GitLab and is mirrored to GitHub.
- Loopd's repo is on GitHub: `RichardPTGBL/loopd-v2`. It has been developed in a cloud Claude session, not on this machine, so nothing has been run here yet.
- The work to review is on branch **`glass_ui`** (a glassmorphism UI redesign). It is not merged to the default branch yet.
- Target location for Loopd: **`~/dev/loopd-v2`** (WSL filesystem, never `/mnt/c`).

## 2. What we want

1. Loopd cloned and installed in `~/dev/loopd-v2` on branch `glass_ui`.
2. Loopd's backing services running in Docker, and the API, worker and web running from source.
3. Loopd reachable in the Windows browser at `http://127.0.0.1:3000`.
4. Authory untouched, and able to run at the same time if possible (see ports).
5. Claude Code usable in the same folder from Cursor's integrated WSL terminal (one checkout, two tools).
6. A short report of what was done and anything that did not work.

## 3. Hard rules

- Do not modify, stop, restart or delete anything belonging to Authory: its folder, its containers, its volumes, its images, its networks, its `.env`.
- Do not run `docker system prune`, `docker volume prune`, or `docker compose down -v` without naming exactly which Loopd volumes it removes. Loopd's resources are prefixed `loopd` (project name `loopd`; volumes `loopd-postgres`, `loopd-valkey`, `loopd-minio`).
- Do not deploy anything. No `kamal`, no `terraform`. Staging deploys will be done later through GitHub Actions.
- Do not commit `.env`, any `compose.override.yaml`, or any secret. Do not push anything.
- Do not use `/mnt/c` for the repo.
- Follow the repo's `CLAUDE.md` and `AGENTS.md`. Package manager is pnpm only. No emojis in code or logs.
- Work in small steps and verify each one before the next. If something fails, find the root cause with evidence before changing anything. Do not apply workarounds.
- Ask before any change not listed in this brief.

## 4. Facts about the project

| Item | Value |
| --- | --- |
| Node | 24.18.0 (`.nvmrc`). Authory may use another version, so use nvm per folder |
| Package manager | pnpm (enable through corepack) |
| Monorepo | pnpm workspaces plus Turborepo: `apps/web`, `apps/api`, `apps/worker`, `packages/ui`, `packages/i18n`, `packages/domain`, `packages/api-client`, `services/ffmpeg` |
| Backing services | `compose.yaml`: Postgres 17, Valkey 8, MinIO, an ffmpeg worker container |
| Host ports published by compose | 5432 (Postgres), 6379 (Valkey), 9000 and 9001 (MinIO) |
| App ports | web 3000, API 3001 |
| Env file | copy `.env.example` to `.env` in the repo root. Defaults work locally. Leave Resend, Twilio, Stripe and Sentry empty |
| URLs | use `127.0.0.1`, not `localhost`, so cookies and OAuth redirects match |
| Migrations | the API applies `db/migrations/*.sql` itself on startup |
| Run scripts | `pnpm dev:api`, `pnpm dev:worker`, `pnpm dev:web`, `pnpm storybook` |
| Seeds | `pnpm seed:admin` (admin account), `pnpm seed:s367` |
| Tests | `pnpm test` (API tests, need the local Postgres). Web e2e: `pnpm --filter web build`, then `VISUAL=off pnpm --filter web test:e2e` |
| Visual baselines | come from the CI runner. Never regenerate them locally. Always use `VISUAL=off` locally |

## 5. Recommended approach

Do these in order. Stop and report if a step fails.

### Step 1. Inspect the environment (read-only)

```bash
wsl.exe --version 2>/dev/null; uname -a
docker version --format '{{.Server.Version}}'
docker ps --format '{{.Names}}\t{{.Ports}}'
docker volume ls
ss -ltnp | grep -E ':(3000|3001|5432|6379|9000|9001)\b'
node -v; nvm --version; git --version
ls ~/dev
```

Record which of the Loopd ports are already taken, and by what. Do not change anything yet.

### Step 2. Clone

```bash
cd ~/dev
git clone git@github.com:RichardPTGBL/loopd-v2.git     # or the https URL if no SSH key
cd loopd-v2
git checkout glass_ui
```

### Step 3. Node and dependencies

```bash
nvm install          # reads .nvmrc (24.18.0)
nvm use
corepack enable
pnpm install
```

Check that `node -v` prints v24.18.0 inside `~/dev/loopd-v2`, and that `~/dev/authory-platform` still uses its own version.

### Step 4. Environment file

```bash
cp .env.example .env
```

Do not edit values yet unless step 5 forces a port change.

### Step 5. Resolve port clashes (only if step 1 found any)

If Authory already uses 5432, 6379, 9000 or 9001, or something uses 3000 or 3001:

1. Tell Richard which ports clash and which of these he prefers: run one project at a time, or remap Loopd.
2. If remapping, create `compose.override.yaml` next to `compose.yaml` that overrides only Loopd's published host ports, for example 5433, 6380, 9100 and 9101. Add it to `.gitignore` locally (or `.git/info/exclude`) so it is never committed.
3. Update the matching `.env` values: `DATABASE_URL`, `VALKEY_URL`, `S3_ENDPOINT`, `S3_SIGN_ENDPOINT`. If the web or API port moves, also update `WEB_URL`, `PUBLIC_API_URL`, `LOOPD_OAUTH_ISSUER`, `LOOPD_OAUTH_REDIRECT_URIS` and `BETTER_AUTH_URL`.
4. Do not touch Authory's compose files to make room.

### Step 6. Start the backing services

```bash
docker compose up -d
docker compose ps
```

Expect Postgres, Valkey, MinIO and ffmpeg to be up. Check logs if the ffmpeg container is not healthy.

### Step 7. Start the apps (three terminals)

```bash
pnpm dev:api
pnpm dev:worker
pnpm dev:web
```

Expect the API to log a successful start and the web app to be ready on port 3000. Then open `http://127.0.0.1:3000` in the Windows browser.

### Step 8. Verify

- API health: `curl -s http://127.0.0.1:3001/health-check`
- `pnpm test` passes.
- `pnpm typecheck` passes.
- Optional: `pnpm --filter web exec playwright install --with-deps chromium`, then `pnpm --filter web build` and `VISUAL=off pnpm --filter web test:e2e`. Expect all tests to pass (about 111).
- Confirm Authory is unaffected: its containers are still running and its port assignments are unchanged.

### Step 9. Claude Code in the same folder

Install Claude Code inside WSL (not on Windows) and confirm it starts from Cursor's integrated terminal in `~/dev/loopd-v2`:

```bash
cd ~/dev/loopd-v2
claude --version
```

Use one checkout only. Do not create a second clone. If parallel work is needed later, use `git worktree add`.

## 6. Things to flag, not fix

- Any difference between this machine and the assumptions above (Docker setup, WSL version, nvm missing, SSH key missing for GitHub).
- Any test failure. Report the failing test and the evidence before changing code.
- Anything that looks like it would affect Authory.

## 7. What to report back

1. Ports that were already in use and what held them.
2. Exact commands run, and any deviations from this brief.
3. Final state: which containers and processes are running, on which ports.
4. Results of `pnpm test`, `pnpm typecheck` and the e2e run.
5. Open issues or decisions for Richard.

## 8. Not in scope (later)

Staging deployment. It will use GitHub Actions with an SSH key stored as an Actions secret, building images to a registry and running Kamal from the runner, matching how Authory deploys. Terraform for Loopd lives in `infra/terraform/envs/staging`. None of that is part of this task.

---

## Starter prompt (paste into Cursor)

```text
Read cursor-wsl-setup-brief.md in this repository once cloned. Until then, this prompt carries the essentials.

Task: set up Loopd v2 locally on this WSL Ubuntu machine, next to the existing Authory project at ~/dev/authory-platform, without disturbing Authory.

Repo: git@github.com:RichardPTGBL/loopd-v2.git (use https if there is no SSH key). Clone to ~/dev/loopd-v2 and check out the branch glass_ui. Never use /mnt/c.

Rules:
- Do not modify, stop or delete anything belonging to Authory (folder, containers, volumes, images, networks, .env).
- No docker prune commands, and no "compose down -v" unless you name exactly which loopd-* volumes it removes.
- No kamal, no terraform, no deploys, no git push. Do not commit .env or any compose.override.yaml.
- pnpm only. Follow CLAUDE.md and AGENTS.md in the repo. No emojis.
- Work in small steps, verify each one, find the root cause with evidence before fixing anything, and ask me before doing anything not in the brief.

Do this in order and stop to report if a step fails:
1. Read-only inspection: docker ps with ports, docker volume ls, which of the ports 3000, 3001, 5432, 6379, 9000, 9001 are in use and by what, node and nvm versions, contents of ~/dev. Show me the results before changing anything.
2. Clone and check out glass_ui.
3. nvm install (reads .nvmrc, Node 24.18.0), corepack enable, pnpm install. Confirm Authory's folder still uses its own Node version.
4. cp .env.example .env.
5. If any Loopd port is taken, stop and ask me whether to run one project at a time or remap Loopd. If remapping, use an uncommitted compose.override.yaml for the published host ports, update the matching .env URLs, and never edit Authory's files.
6. docker compose up -d, then confirm Postgres, Valkey, MinIO and ffmpeg are healthy.
7. Run pnpm dev:api, pnpm dev:worker and pnpm dev:web in separate terminals. I will open http://127.0.0.1:3000 in my Windows browser.
8. Verify: curl http://127.0.0.1:3001/health-check, pnpm test, pnpm typecheck, and optionally the web e2e suite with VISUAL=off (never regenerate visual baselines locally). Confirm Authory is still healthy.
9. Install Claude Code inside WSL and confirm "claude --version" works from the integrated terminal in ~/dev/loopd-v2.

Finish with a short report: ports that were in use, exact commands run and any deviations, final running state, test results, and open questions for me.
```
