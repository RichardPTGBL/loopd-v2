# Status

Wave 1 is in progress on `ws/w1-authory-openapi`. The brief is `docs/work/W1-authory-openapi.md`. The local API serves the Authory contract, and `pnpm --filter @loopd/api test` passes against local Postgres. Member sign-in is still waiting on Authory’s Better Auth configuration.

Wave 0 is on `main`. The monorepo has `apps/web`, `apps/api`, and `apps/worker`, plus `packages/ui`, `packages/domain`, `packages/i18n`, and `packages/api-client`. Compose runs Postgres, Valkey, and MinIO. The app processes run on the host against that Compose file.

`loopd-agents/` and `S-367.md` are not in this repository. Role files in `.claude/agents/` were written from `docs/StartBrief/loopd-agents-setup.md`.
