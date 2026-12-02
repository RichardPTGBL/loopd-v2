# Status

Wave 3 is in progress on `ws/w3-guest`. The brief is `docs/work/W3-guest.md`. That package covers the local session for this computer and the guest welcome, sign-in, upload, and photo wall.

Event settings are on `main`. Collaborator invites are stored, and email and SMS are not sent yet.

Wave 2 is on `main`. An owner can create and delete an event. An owner or an editor can update it, manage folders, and upload a photo or a text post. The plan caps live in `packages/domain/src/plan-config.ts`.

The shared ffmpeg service is in `services/ffmpeg` and Compose service `ffmpeg`. Authory's handover is `docs/StartBrief/loopd-ffmpeg-handover.md`. Loopd's upload route does not send video jobs yet.

Wave 1 is on `main`. The local API serves the Authory contract. Member sign-in is still waiting on Authory’s Better Auth configuration.

Wave 0 is on `main`. The monorepo has `apps/web`, `apps/api`, and `apps/worker`, plus `packages/ui`, `packages/domain`, `packages/i18n`, and `packages/api-client`. Compose runs Postgres, Valkey, and MinIO. The app processes run on the host against that Compose file.

`loopd-agents/` and `S-367.md` are not in this repository. Role files in `.claude/agents/` were written from `docs/StartBrief/loopd-agents-setup.md`.
