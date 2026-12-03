# Status

**Wave 3.5 (S-367 preflight)** is on `main`: dry-run pack, `pnpm seed:s367`, handoff template, media-byte contract tests, Dockerfiles + GitLab image CI.

Wave 3 is on `main` (screens, Better Auth, invite delivery and accept).

**Wave 4.5 (authoring):** `infra/` Loopd stack scaffold is in flight — Terraform staging (remote_state → Postgres on `db_subnet_id` + DNS) and Kamal (`loopd-web` / `loopd-api` / `loopd-worker` + Valkey). Authory handoff review lives in `docs/authory/`; contract copy in `docs/StartBrief/loopd-core-outputs-contract.md`. **Plan/apply** still waits on **RT-124** + read token. Wave **5** hands staging credentials for S-367.

**Product next:** Wave **4** Plus/Pro Stripe → finish 4.5 apply after RT-124 → Wave **5** → Wave **6** polish (`docs/work/W6-acceptance-polish.md`).

Waves 0–2 are on `main`. `loopd-agents/` and `S-367.md` are not in this repository.
