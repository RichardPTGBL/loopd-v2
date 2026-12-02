# Status

Wave 3 is in progress on `ws/w3-video`. The brief is `docs/work/W3-video.md`. That package wires Loopd video uploads through the shared ffmpeg service, with a local processor for tests.

Language switch, English / German / Arabic copy, and Arabic right-to-left layout are on `main`.

Profile, sign out, and the agency sub-account dashboard are on `main`.

Media library moderation and Appearance branding uploads are on `main`.

The local session and guest welcome, sign-in, upload, and photo wall are on `main`.

Event settings are on `main`. Collaborator invites are stored, and email and SMS are not sent yet.

Wave 2 is on `main`. An owner can create and delete an event. An owner or an editor can update it, manage folders, and upload a photo or a text post. The plan caps live in `packages/domain/src/plan-config.ts`.

The shared ffmpeg service is in `services/ffmpeg` and Compose service `ffmpeg`. Authory's handover is `docs/StartBrief/loopd-ffmpeg-handover.md`. Loopd video upload now enqueues through the worker onto that service when S3 signing is configured.

Wave 1 is on `main`. The local API serves the Authory contract. Member sign-in is still waiting on Authory’s Better Auth configuration.

Wave 0 is on `main`. The monorepo has `apps/web`, `apps/api`, and `apps/worker`, plus `packages/ui`, `packages/domain`, `packages/i18n`, and `packages/api-client`. Compose runs Postgres, Valkey, and MinIO. The app processes run on the host against that Compose file.

`loopd-agents/` and `S-367.md` are not in this repository. Role files in `.claude/agents/` were written from `docs/StartBrief/loopd-agents-setup.md`.
