# 01. Decisions and scope

## Purpose

Loopd v2 rebuilds the v1 product so that the same people can do the same work, on a Docker-hosted platform, in a new environment. The use cases, stories, and logical data model stay. The Lambda, API Gateway, and other AWS-only hosting do not.

## Decisions already made

These were confirmed before this set was written. They override inferences from the v1 code. Among the numbered documents, they lead.

`docs/StartBrief/` leads the Cursor setup, the agents, the queues, the development approach, and every shared surface between Authory and Loopd. When application code starts, this numbered set leads Loopd features, services, and frontend and backend design patterns. Object storage, OAuth, and the contract between the products stay with the start brief.

1. **Scope is the Loopd event product.** Books, pages, blocks, templates, PDF export, and print orders belong to Authory. They are not rebuilt in Loopd. Event folders are a Loopd feature, so Authory can filter event media. Authory's book folders are not rebuilt. The v1 backend contains Authory code because the two products shared a service. It is not a Loopd feature list.
2. **The intersection with Authory is the user scheme and the object library.** Both systems use the same kind of user record and the same kind of stored object. They do not share a user pool.
3. **Each product has its own user pool.** Authory users and Loopd users are separate. Loopd member sign-in is Loopd's own Better Auth, in Loopd's database. Its sign-in methods are copied from Authory's Better Auth configuration and are not invented here. The link between the products is the Connect contract in `docs/StartBrief/`: Authory is the OAuth client and Loopd is the authorization server. The v1 Cognito email-and-password screen is not reused.
4. **The environment is greenfield.** Loopd v2 starts with empty data. There is no migration of production DynamoDB rows, S3 objects, Cognito users, or Stripe customers.
5. **Recreate the v1 Loopd UI and its flows.** Screens, settings, and the path through them follow `loopd_fe` on `develop`, including event folders. Each component that can be hidden has configuration for visibility by `{ role }` and `{ subscription }`. The UI is built with shadcn, Tailwind, and Storybook. Member sign-in is Loopd's own Better Auth. Authory book screens are not part of this UI.
6. **Stripe, Sentry, Resend, and Twilio stay for Loopd**, unless a design document replaces one of them. Stripe in Loopd is the event-plan payment. Print checkout is Authory. Editor invites use Resend for email and Twilio for SMS. The Novu workflow in the v1 backend is Authory's book notification, so Loopd does not rebuild it.
7. **One repository.** Application code and this document set live in `loopdv2`. Requirements live under `docs/`.

## What "the same" means

v2 is the same product when:

- Every use case in document 02 can be completed with the same inputs and the same outcomes.
- Every Loopd entity and field in document 05 exists, with the same meaning, even if the database engine changes.
- Plan gates, guest rules, and moderation states match v1.
- A guest who is not a member can still reach an event without a Loopd account.
- Event image thumbnails are still produced.
- The user scheme and object library stay compatible with Authory, and the two user pools stay separate.

v2 is allowed to change:

- The application stack, which is now Next.js, Fastify, Postgres, and BullMQ on Valkey. Loopd keeps its own database and its own Better Auth.
- How jobs are queued. v1 uses EventBridge and Lambda. v2 uses workers in Docker.
- Member sign-in, which is Loopd's own Better Auth rather than the v1 Cognito form.
- The identity provider product. v1 uses Cognito. Loopd v2 does not use Cognito and does not use Authory's user table.

## What Loopd builds

An organiser creates an event, shares a link or QR code, and guests add photos, images, and text posts. The organiser moderates media, runs a photo wall, and can raise the event from Free to Plus or Pro.

The Loopd frontend on `develop` is this product. Document 03 is the requirement. Document 08 lists the screens.

## What Authory keeps

Authory provides books, pages, blocks, templates, PDF export, book folders, and print orders. Loopd does not implement those screens, APIs, or workers. Loopd does implement event folders.

The two products meet at:

- the user scheme, with a separate user pool on each side
- the object library scheme

A person who exists in both is connected by the OAuth contract in `docs/StartBrief/`. Document 04 is the product boundary.

## Out of scope

- Rebuilding Authory books, pages, blocks, templates, PDF, book folders, or print orders.
- One shared user pool, or copying Authory users into Loopd except through the OAuth contract.
- Copying production data or mounting Authory's live object store.
- Keeping API Gateway, Lambda, Cognito, AppSync, or EventBridge as the Loopd runtime.
- New event types or new plan tiers.
- The empty `main` branches of the v1 repositories.

## Source of truth order

When two sources disagree, use the first one that applies:

1. `docs/StartBrief/` for Cursor setup, agents, queues, the development approach, and shared surfaces. The stack pins and the conflict decisions in `docs/README.md` are part of that setup.
2. This numbered set, for Loopd features, services, and frontend and backend patterns, once application code starts.
3. v1 `develop` behavior.
4. v1 comments and README text. Several of those are stale. The working code wins over them. Examples: the event id in code is 8 lowercase letters and digits, while a model comment says 6 digits; the backend package name is `authory-backend`.
