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

- **NIT (billing):** Plus → Pro Checkout currently charges the full Pro price (incl. VAT). It should charge only the **pro-rata increase** (Pro minus Plus already paid on that event), not the whole Pro amount again. Wave 4 ships full Pro; fix before treating upgrades as production-correct.
- **NIT (agency renewals):** Agency bundle Checkout (monthly or annual) is still a **one-time** payment that sets `bundle_size` / period. Add Stripe Subscription renewals before production agency billing.
- **FOLLOW-ON (agency downgrade):** Seat-bundle downgrades (larger → smaller) are rejected today (`downgrade_not_supported`). Schedule end-of-term or immediate downgrade with seat/storage checks.
- **FOLLOW-ON (agency suspend / close):** Suspending or closing the **agency** account itself, including cascade rules for sub-accounts (suspend, transfer, or close), is not built. Sub-account suspend/restore/close from the agency dashboard already exists.
