# Status

Wave 0 is done. The monorepo has `apps/web`, `apps/api`, and `apps/worker`, plus `packages/ui`, `packages/domain`, `packages/i18n`, and `packages/api-client`. Compose runs Postgres, Valkey, and MinIO. The app processes run on the host against that Compose file.

`GET /health-check` is the API liveness route. The worker connects to Valkey with the `loopd` BullMQ prefix and does not register product jobs yet. Storybook covers the shadcn Button. Colour tokens come from the v1 theme. The Authory client and the product OpenAPI paths are not generated yet.

`loopd-agents/` and `S-367.md` are not in this repository. Role files in `.claude/agents/` were written from `docs/StartBrief/loopd-agents-setup.md`.
