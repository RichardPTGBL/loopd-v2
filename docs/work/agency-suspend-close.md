# Agency voluntary suspend and close

## Outcome

The signed-in agency can suspend its own account and later restore it. Suspension is an access hold, separate from billing delinquency (`E-15g`). A failed renewal suspends the agency and places it on the system-admin failed-payments queue. It is not closed automatically. A system admin closes it from that queue.

Closing the agency releases its sub-accounts. They become direct owner accounts and keep their events. The Stripe subscription is set to cancel at period end, with no refund.

## Suspend and restore

- `POST /account/suspend` is allowed only for an open agency account. It sets `suspended` and `suspension_reason = 'voluntary'`.
- Each open sub-account that is not already suspended is suspended with `suspension_reason = 'parent'`. A sub-account the agency had already suspended (`suspended`, reason null) stays that way. Closed sub-accounts are left alone.
- `POST /account/restore` clears a voluntary suspension only. It unsuspends sub-accounts whose reason is `parent`, and leaves agency-chosen suspensions in place.
- A billing suspension is not replaced by a voluntary one. A later failed renewal may still escalate the agency to reason `billing` and place it on the failed-payments queue.
- A successful invoice does not lift a voluntary suspension or its `parent` cascade. It still clears a `billing` suspension as in `E-15g`.
- While voluntarily suspended, the agency can load `GET /account`, restore, and sign out. Product routes stay rejected. The billing portal stays the billing-suspension path only.
- Sub-account owners keep the existing contact-the-agency screen. Guest links, the photo wall, and editors keep working. Seats and stored bytes still count. The Stripe subscription keeps billing; this is not a payment holiday.

## Close

`POST /account/close` is the release cascade:

- The agency is marked closed and signed out. Its events are not purged.
- Every sub-account is detached (`parent_account_id` null). Already-closed sub-accounts stay closed.
- A sub-account the agency had suspended (`suspended`, reason null) stays suspended.
- A sub-account suspended while the agency's open period has ended stays suspended. The period has ended when `bundle_period_end` is in the past or the agency is suspended for `billing`.
- A suspension that exists only because the agency suspended itself (`parent`) is lifted when that period is still open.
- Their events stay on those accounts.
- If a Stripe subscription id is stored, Loopd sets `cancel_at_period_end`. There is no refund. A Stripe failure leaves the agency open.
- A failed payment does not close the agency. Closure of a delinquent agency is the system-admin action on `/admin/payments`.

Transfer to another agency is out of scope.

## Acceptance

- [x] Agency suspend cascades only onto open, not-yet-suspended sub-accounts
- [x] Restore returns those cascaded sub-accounts and leaves prior agency suspensions
- [x] Billing payment does not clear a voluntary suspension
- [x] Voluntary-suspended agency UI offers restore and sign out
- [x] Close releases sub-accounts as owner accounts and cancels Stripe at period end

## Tests

`pnpm --filter @loopd/api test` — suspend cascade, restore preserves a prior sub-account suspension, owner cannot suspend, invoice payment leaves a voluntary suspension in place, close keeps an agency-suspended sub-account suspended, lifts a self-suspend cascade only while the open period is still current, and a Stripe failure leaves the agency open.

## Owns

`apps/api` account routes, `apps/web` agency suspend screen, `db/migrations/016_agency_voluntary_suspend.sql`, `packages/i18n`

## Depends on

Sub-account suspend/restore/close (`E-8`, `E-8a`) and billing reasons `billing` / `parent` (`E-15g`).
