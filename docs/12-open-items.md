# 12. Open items

No product values are still unset. The decisions below are already made and are recorded so they are not reopened by reading the v1 code.

## Documents now in the repository

`docs/StartBrief/` leads the Cursor setup and the shared surfaces between Authory and Loopd. The numbered documents are the like-for-like Loopd product, taken from the v1 code. Once application code starts, they lead features, services, and frontend and backend design patterns. Object storage, OAuth, and the contract between the products stay with the start brief.

| Topic | Where it is |
| --- | --- |
| Authory infrastructure, architecture, and patterns | `docs/StartBrief/loopd-authory-platform-foundation.md` |
| Shared object storage and OAuth | `docs/StartBrief/loopd-integration-briefing.md` |
| Authory–Loopd HTTP contract | `docs/StartBrief/loopd-authory-api.openapi.yaml` |
| Loopd product behavior | Documents 01–11 |
| UI | Recreate the v1 Loopd screens and flows, including event folders, with shadcn, Tailwind, and Storybook. Component visibility is configured by `{ role }` and `{ subscription }` |
| Member sign-in | Loopd Better Auth 1.7.23 from `docs/StartBrief/loopd-better-auth-config.md` (on `main`) |
| Stack | Next.js, Fastify, Postgres, BullMQ on Valkey, shadcn, Storybook |
| Data schema | Document 05 |

## Known v1 gaps that v2 does not copy

- `main` in both v1 repositories is not the product.
- The shared v1 backend mixes Authory books with Loopd events. Loopd v2 keeps only the events, the user scheme, and the object-library scheme.
- A model comment says the public event id is 6 digits. The generator emits 8 lowercase letters and digits. v2 follows the generator.
- Analytics and priority support are labels in v1. They are not part of v2.

## Nits / follow-ups

- Agency suspend, restore, and close (release sub-accounts) are in `docs/work/agency-suspend-close.md`. The next product wave after that is staff admin (`docs/work/admin-role.md`), event active duration (`docs/work/event-duration.md`), and the agency management dashboard (`docs/work/agency-management-dashboard.md`).
