# Loopd v2

Loopd v2 is a Docker-hosted rebuild of the Loopd event product. Books, pages, templates, PDF, book folders, and print orders stay on Authory. Event folders are part of Loopd. The two products share a user scheme and an object-library scheme, with separate user pools connected by OAuth.

Start with [docs/StartBrief](docs/StartBrief/loopd-handoff-pack.md). It takes precedence for the Cursor setup, the agents, the queues, the development approach, and the shared surfaces between Authory and Loopd.

The numbered product brief, taken from the v1 code, is indexed in [docs/README.md](docs/README.md). Once the environment is set up and application code starts, those documents take precedence for Loopd features, services, and frontend and backend design patterns. Shared surfaces stay with the start brief.

The v1 behavior baseline is `develop` on [loopd_be](https://gitlab.com/loopd2/loopd_be) and [loopd_fe](https://gitlab.com/loopd2/loopd_fe). This repository does not contain that source.

The decisions already made, and the v1 gaps that v2 does not copy, are listed in [docs/12-open-items.md](docs/12-open-items.md).

## UI guardrails

- No literal colours: ESLint covers `apps/web`, `node scripts/check-colours.mjs` covers `packages/ui`. Use tokens.
- `pnpm --filter web test:e2e` (after `pnpm --filter web build`) runs axe plus visual snapshots on the main screens, desktop and mobile, English and Arabic, plus dark theme in English. `VISUAL=off` skips snapshots.
- Baselines must come from the CI runner, not a local machine (fonts differ). After a UI change, run the `ci` workflow manually with `update_snapshots` on the branch; it commits the new images. That bot commit does not start a push run, so push any follow-up commit or run the workflow once more to confirm.
- Add a screen to `apps/web/e2e/screens.ts` when you add a page.
