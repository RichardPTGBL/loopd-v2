# 10. Platform and hosting

## What is already decided

`P-1` v2 runs as Docker containers. It does not deploy as AWS Lambda.

`P-2` There is a new environment with new data. Production v1 data is not copied and is not connected.

`P-3` At least two environments exist: one for development and one for production. v1's `NODE_ENV` switched DynamoDB table suffixes. v2 separates environments by configuration, not by table-name suffixes inside one account.

`P-4` Configuration and secrets come from the environment. The repository contains an example list of variable names and no secret values.

`P-5` The API, the background workers, and the web app are separate containers. They can be restarted independently.

`P-6` `GET /health-check` is the API liveness check.

## Stack

The Loopd apps use the same pins as Authory, on Loopd's own database and its own Better Auth:

| Layer | Choice |
| --- | --- |
| Web | Next.js, React, shadcn, Tailwind, Storybook |
| API | Fastify, with zod at the boundary |
| Database | Postgres, in a Loopd database |
| Jobs | BullMQ on Valkey. Queue names and keys use a `loopd:` prefix when Valkey is shared |
| Auth | Loopd's own Better Auth. Not Authory's user table and not Cognito |
| Object storage | R2, or MinIO in local Compose, under the Loopd prefix |

`docs/StartBrief/` leads project setup and the shared surfaces. Object storage and OAuth are in `docs/StartBrief/loopd-integration-briefing.md`. The HTTP contract is `docs/StartBrief/loopd-authory-api.openapi.yaml`. Hosting layout is in `docs/StartBrief/loopd-authory-platform-foundation.md` and `docs/StartBrief/loopd-ops-env-checklist.md`.

Once application code starts, this numbered set leads Loopd features, services, and frontend and backend patterns. It keeps the product constraints: Docker containers, a greenfield environment, and separate API, worker, and web containers. The workspace being able to deploy to Netlify is not a decision to host Loopd there.

## Container shape

```text
browser
  -> web container
  -> api container
       -> database
       -> object store
       -> stripe, sentry
       -> queue
            -> worker container
                 -> object store
                 -> database
                 -> novu
```

The web container is the member and guest UI. The API container owns Loopd authentication, events, and event objects. Workers own thumbnails and cleanup. Books, PDF, and print orders are not part of this shape. OAuth and shared object storage follow the start brief.

## Operational requirements

`P-7` A production request that only reads an event returns without waiting for thumbnail generation.

`P-8` Containers run as non-root where the base image allows it.

`P-9` Dependencies are pinned by a lockfile. Images are built from that lockfile.

`P-10` Logs go to the container's standard output. They include a request or job id. They exclude secrets.

`P-11` Database backups are defined for the production environment before real events or orders are created there. The backup tool is part of the stack document.

`P-12` Local development does not call production Stripe or Sentry. Test keys are part of the example environment.

## Repository

`P-13` Code lives in this repository, `https://gitlab.com/loopd2/loopdv2`.

`P-14` Suggested layout, aligned with `docs/StartBrief/loopd-project-start-briefing.md`:

```text
docs/       this set
apps/web/   member and guest UI
apps/api/   HTTP and realtime API
apps/worker background jobs
infra/      Terraform (cloud layout) and Kamal (app deploy)
```

A different layout is acceptable if the stack document prefers it. Splitting back into two product repositories is not, unless a later decision changes document 01.

`P-16` Staging and production sit on Authory’s **shared core** Terraform (Authory **S-392**). Loopd’s Terraform in this repository is the **Loopd stack only** (DB, Kamal roles, hostnames, object prefix/IAM, secrets wiring), consuming `docs/StartBrief/loopd-core-outputs-contract.md`. Loopd does not implement a mega-core. Kamal deploys Loopd images from this repository. Ownership of database, auth, storage prefixes, secrets, and CI stays with Loopd. Local Waves 0–3 use Compose. Brief: `docs/work/W4.5-standalone-infra.md`.

`P-15` v1 source is not copied into this repository as the implementation. It remains the behavior reference in the v1 GitLab projects.
