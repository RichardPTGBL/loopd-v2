# Loopd v2 requirements

Two document sets live in this folder. They answer different questions.

The numbered documents were written by reading the Loopd v1 repositories. They are the like-for-like product brief for Loopd v2: the same event product, rebuilt as a new implementation. v1 source is not copied into this repository. The behavior baseline is:

- Backend: `https://gitlab.com/loopd2/loopd_be`, branch `develop`, commit `55392716` (13 Nov 2025). The `main` branch is an empty GitLab template and is not the product.
- Frontend: `https://gitlab.com/loopd2/loopd_fe`, branch `develop`, commit `63bbf1dd` (12 Nov 2025). `master` is older and is not the baseline.

`docs/StartBrief/` was written inside Authory. It describes how to set the project up in Cursor, including the agents, queues, and development approach. It also describes Authory's infrastructure, architecture, and build, and the shared surfaces between Authory and Loopd: object storage, OAuth, and the contracts between the products. The index is [the handoff pack](StartBrief/loopd-handoff-pack.md).

## Precedence

Start with `docs/StartBrief/`. It takes precedence for setting up the project and for the build approach: agents, queues, and how development is run.

When that environment is in place and application code starts, the numbered documents take precedence for Loopd features, services, and the frontend and backend design patterns.

Shared surfaces between Authory and Loopd stay with `docs/StartBrief/` throughout. Where a numbered document and the start brief both speak about object storage, OAuth, or the contract between the products, the start brief is the precedent.

## Settled before build

These choices close the conflicts between the two sets.

| Topic | Decision |
| --- | --- |
| Member sign-in | Loopd's own Better Auth, in Loopd's database. Methods are copied from Authory's Better Auth configuration in [`StartBrief/loopd-better-auth-config.md`](StartBrief/loopd-better-auth-config.md) and are not invented here. Sign-in is blocked until the email is verified (Authory will match). OTP verify uses `{ email, code }`. Session carries `activeAccountId`. Better Auth pin is 1.7.23 |
| Agency | Bundles are parameters, priced before VAT at 20 percent. 5 seats £40/month and 50 GB, 10 seats £70/month and 100 GB, 20 seats £120/month and 250 GB. Storage is the total across that bundle's sub-accounts. White-label across both products is later |
| Event identity | The Authory API uses the internal event UUID. Guest links keep the 8-character public id |
| Event folders | Loopd has event folders so Authory can filter media. Book folders stay on Authory |
| Text posts | The Authory media contract includes `text_post` so a text post can be imported |
| Stack | Next.js, Fastify, Postgres, BullMQ on Valkey, shadcn, and Storybook, on Loopd's own database and auth |
| Missing pack files | `loopd-agents/` and `S-367.md` are not in this repo. Setup uses the agents-setup and integration briefing that are here |
| `messaging-dual-path.md` | Authory's messaging train. It is not a Loopd requirement. Editor invites stay on Resend and Twilio |
| Languages | `en`, `fr`, `es`, `de`, `ru`, `vi`, `it`, `hi`, `ar`, `pl`, `tr`. Early complete support is `en`, `de`, and `ar`. The other eight are polished at the end of development. Arabic is right to left. English is the fallback |
| Storage | Parameters. Free 100 items or 1 GB. Plus 500 items or 10 GB. Pro unlimited. Add-on £10 plus VAT for 10 GB for 3 months |
| Plus photos | Parameters in the config file. Free 96 dpi. Plus 300 dpi and at most 3 MB. Pro is the original image, with no dpi or file-size limit. EXIF is kept where the source has it |
| Video | Free 15 seconds and 15 MB. Plus 30 seconds and 30 MB. Pro 2 minutes and 120 MB. Stored as MP4 |
| Editor access | An editor can use every feature inside an invited event. An editor cannot create an event or delete an event |
| Suspended account | The owner sees only a message to contact the agency, and can sign out. Guest links and editors keep working. The agency suspends and restores a sub-account from its dashboard. The seat and stored bytes still count |

| Document | What it decides |
| --- | --- |
| [01. Decisions and scope](01-decisions-and-scope.md) | What is in and what is out for the Loopd product. Among the numbered documents, these rules lead |
| [02. Actors and use cases](02-actors-use-cases.md) | Who uses Loopd and the stories v2 must support |
| [03. Loopd event requirements](03-loopd-event-requirements.md) | Events, guests, media, the photo wall, moderation, and plans |
| [04. Authory boundary](04-book-platform-requirements.md) | What stays on Authory, and the shared user scheme and object library |
| [05. Data model](05-data-model.md) | Entities, fields, and relationships that must survive the replatform |
| [06. API and realtime](06-api-and-realtime.md) | The HTTP and realtime contracts the product depends on |
| [07. Identity and Authory](07-identity-and-authory.md) | Accounts, roles, guests, and the Authory boundary |
| [08. UI requirements](08-ui-requirements.md) | v1 screens and flows, with visibility by role and subscription |
| [09. Integrations](09-integrations.md) | Stripe for event plans, Sentry, Resend, Twilio, and Loopd's object store |
| [10. Platform and hosting](10-platform-hosting.md) | Docker and a greenfield environment for the Loopd product. Shared surfaces stay with the start brief |
| [11. Acceptance](11-acceptance.md) | Checks that the like-for-like product and the stated changes are in place |
| [12. Open items](12-open-items.md) | Decisions already made, and v1 gaps that v2 does not copy |

## Authory start brief

| Document | What it describes |
| --- | --- |
| [Handoff pack](StartBrief/loopd-handoff-pack.md) | Index of the Authory documents |
| [Project start briefing](StartBrief/loopd-project-start-briefing.md) | How the Loopd build is organised against that pack |
| [Platform foundation](StartBrief/loopd-authory-platform-foundation.md) | Authory's infrastructure, architecture, and the patterns Loopd uses |
| [Integration briefing](StartBrief/loopd-integration-briefing.md) | Shared object storage, OAuth, and the product relationship |
| [Better Auth config](StartBrief/loopd-better-auth-config.md) | Authory Better Auth methods and settings for Loopd to copy |
| [Authory API contract](StartBrief/loopd-authory-api.openapi.yaml) | The HTTP contract between Authory and Loopd |
| [Ops checklist](StartBrief/loopd-ops-env-checklist.md) | Hostnames, Compose, Kamal, object storage, and environment names |

## Status

Both sets are in the repository. Setup and shared surfaces follow the start brief. Loopd features, services, and frontend and backend patterns follow the numbered documents once application code starts. No product values are still unset.
