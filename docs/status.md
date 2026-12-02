# Status

Wave 3 welcome screen and guest CSV are in progress on `ws/w3-guest-csv-welcome`. The brief is `docs/work/W3-welcome-csv.md`. Better Auth configuration from Authory is recorded in `docs/StartBrief/loopd-better-auth-config.md`; member Better Auth implementation is next after this slice.

Editor invite delivery, custom guest fields, video upload through ffmpeg, i18n, profile, agency, library moderation, Appearance branding, guest screens, and event settings are on `main`.

Wave 2 is on `main`. An owner can create and delete an event. An owner or an editor can update it, manage folders, and upload a photo or a text post. The plan caps live in `packages/domain/src/plan-config.ts`.

The shared ffmpeg service is in `services/ffmpeg` and Compose service `ffmpeg`. Authory's handover is `docs/StartBrief/loopd-ffmpeg-handover.md`. Loopd video upload now enqueues through the worker onto that service when S3 signing is configured.

Wave 1 is on `main`. The local API serves the Authory contract. Member sign-in is still waiting on Loopd Better Auth implementation from the Authory config reference.

Wave 0 is on `main`. The monorepo has `apps/web`, `apps/api`, and `apps/worker`, plus `packages/ui`, `packages/domain`, `packages/i18n`, and `packages/api-client`. Compose runs Postgres, Valkey, and MinIO. The app processes run on the host against that Compose file.

`loopd-agents/` and `S-367.md` are not in this repository. Role files in `.claude/agents/` were written from `docs/StartBrief/loopd-agents-setup.md`.
