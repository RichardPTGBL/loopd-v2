# Admin role

## Outcome

Loopd staff use the scheme role `admin`. That role opens the admin pages. It is not Authory's template `admin`, and it does not change event access: an event is still owner and editor only.

One admin exists at the start, `admin@myloopd.com`, already email-verified. An admin can invite further admins. A failed renewal still suspends the agency and leaves it on the failed-payments queue. A staff admin closes it from that queue.

## Decision

There is no separate system-admin role. Staff access is the scheme role `admin` on the member. The seed and an accepted admin invite set that role. `/admin`, the directory, and failed payments all check it. The uncommitted `account.system_admin` flag is not part of this design and is removed when the role is stored.

## Role

- The seed account is `admin@myloopd.com` with role `admin` and a verified email.
- An admin invites another admin by email.
- A new address uses the existing `/sign-up` and Better Auth email verification (`I-3`). The finished account has role `admin`.
- An address that already has a Loopd account accepts the invite, and that account's role becomes `admin`.
- A normal signup stays role `user`.
- After sign-in, role `admin` lands on `/admin`. Every other member still lands on `/events`.

## Dashboard

`/admin` is the admin landing page. It shows:

- Open agencies: `kind = agency`, `closed_at` empty.
- Open sub-accounts: `parent_account_id` set, `closed_at` empty.
- Total MRR, ex VAT, from open agency bundles that have a Stripe subscription and are not billing-suspended. A monthly bundle contributes its `monthlyGbp`. An annual bundle contributes `monthlyGbp * 10 / 12`, because the annual price is twelve months for the price of ten. Plus, Pro, and storage add-ons are one-off charges and are not in MRR. A voluntary agency suspension still counts, because Stripe keeps billing.
- The suspended-agency queue: past due, or `suspension_reason = billing`. The queue links to `/admin/failed-payments`.

## Directory

`/admin/accounts` lists one row per event, with the owning account and, when that owner is a sub-account, its agency. An account with no events still appears.

Filters:

- Agencies and their sub-accounts on or off.
- Standalone owner accounts on or off.
- Event status: `active`, `suspended`, or `cancelled`.
- Storage used by that event, the sum of its stored asset bytes.
- Event close date.

Sort by account name, agency name, event name, or event end date.

Search matches agency name, account name, and event name.

`/admin/accounts/:id` is the account. `/admin/events/:id` is the event.

## Manage

- On an account, an admin can suspend, restore, and close.
- Closing an agency follows the release in `docs/work/agency-suspend-close.md`.
- Closing a sub-account or a standalone account sets `closed_at` and does not purge events.
- On an event, an admin can suspend, restore a suspended event, and cancel. Cancel is terminal.

## Event lifecycle

How long an event stays active, and the end date the directory sorts on, are `docs/work/event-duration.md`. This brief adds the staff actions on top of that:

- `event_status`: `scheduled`, `active`, `suspended`, or `cancelled`. Duration sets `scheduled`, `active`, and the suspension at the end date.
- `event_closed_at`: set when an admin cancels the event. Cancel is terminal and does not wait for the duration.
- An admin can suspend an active event and restore a suspended one. Restoring an event whose end date has passed does not clear the duration suspension.

A suspended or cancelled event rejects new guest uploads. Existing media and the photo wall stay readable until the duration job deletes the event.

## Failed payments

`/admin/failed-payments` lists billing-suspended agencies. An admin can close one from that page. A Stripe error while cancelling the subscription leaves the agency open. A successful payment removes it from the queue. Loopd does not close it automatically.

## Acceptance

- [ ] Seed admin `admin@myloopd.com` has role `admin` and a verified email
- [ ] An invited new address finishes `/sign-up` and email verification as role `admin`
- [ ] An invite to an existing account sets that account's role to `admin` when accepted
- [ ] A normal signup stays role `user` and lands on `/events`
- [ ] Role `admin` lands on `/admin` and can open the dashboard, directory, account, event, and failed-payments pages
- [ ] Dashboard counts match open agencies, open sub-accounts, and the MRR rule above
- [ ] Directory filters, sort, and search match this brief
- [ ] Account suspend, restore, and close follow the manage rules, including agency release
- [ ] Event suspend, restore, and cancel follow the lifecycle, including `event_closed_at` on cancel
- [ ] A suspended or cancelled event rejects a new guest upload and still serves existing media and the wall
- [ ] Failed-payments close is role `admin`, and a Stripe cancel error leaves the agency open

## Tests

`pnpm --filter @loopd/api test` covers the role gate, invite completion, dashboard counts, directory query, account and event manage actions, and failed-payments close.

## Owns

`apps/api` admin routes, `apps/web` `/admin` pages, `packages/i18n`, `db/migrations` for role and the event lifecycle fields.

## Depends on

Member sign-up and email verification (`I-3`). Agency suspend, restore, close, and the failed-payments queue (`docs/work/agency-suspend-close.md`, `E-15g`).

## Out of scope

The designer role. Authory template checks. Granting admin without the seed or an invite. Editing event content (name, plan, or media) from the admin screens.
