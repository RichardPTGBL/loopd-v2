# Agency management dashboard

## Outcome

An agency has a management dashboard for its own account and its sub-accounts. It works the same way as the staff directory in `docs/work/admin-role.md`, and it shows only that agency's domain.

## What the agency sees

The directory lives on the agency dashboard. One row per event, with the sub-account that owns it. The agency's own account is included. Sub-accounts with no events still appear.

The agency sees:

- Seat count: open sub-accounts against the bundle size.
- Storage used against the bundle cap.
- The agency's own bundle price. This is not the platform MRR on `/admin`.

Filters, within this agency only:

- Event status: `active`, `suspended`, or `cancelled`.
- Storage used by that event.
- Event close date.

Sort by account name, event name, or event end date. Search matches sub-account name and event name.

The agency does not see other agencies, their sub-accounts, or standalone accounts outside its domain. It does not see the failed-payments queue.

## Manage

The agency suspends, restores, and closes its sub-accounts, as it does today. It does not open or edit an event's media or settings. Event suspend, restore, cancel, and the deletion after the end date stay with staff admin and the duration job (`docs/work/admin-role.md`, `docs/work/event-duration.md`).

## Acceptance

- [ ] The signed-in agency sees only its account and its sub-accounts
- [ ] Event rows show name, status, storage, and end date for those sub-accounts
- [ ] Filters, sort, and search stay inside that domain
- [ ] Suspend, restore, and close still apply only to that agency's sub-accounts
- [ ] Another agency's accounts are absent from the list and from a direct open

## Tests

`pnpm --filter @loopd/api test` covers the scoped list, a cross-agency read rejected, and sub-account suspend, restore, and close.

## Owns

`apps/api` agency directory route, `apps/web` agency dashboard.

## Depends on

Sub-account suspend, restore, and close (`E-8`, `E-15a`). Event end date and status from `docs/work/event-duration.md`. The staff directory shape from `docs/work/admin-role.md`.
