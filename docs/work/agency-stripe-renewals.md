# Agency Stripe subscription renewals + delinquency

## Outcome

Agency bundles use Stripe Subscriptions. Loopd sends a 7-day renewal reminder. A failed renewal records past-due, suspends the agency the next day, and leaves it on the system-admin failed-payments queue. Loopd does not delete it automatically (`E-15g`).

## Acceptance

- [x] Agency purchase Checkout uses `mode: subscription` (monthly / annual Prices); customer + subscription ids stored on `account`
- [x] Webhooks: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated|deleted`
- [x] Worker daily job: T-7 renewal email (idempotent); day+1 suspend + email. No automatic close after a failed payment
- [x] Billing-suspended agency: `GET /account`, sign-out, `POST /agency/billing/reactivate` (Billing Portal); web gate to `/agency/billing`
- [x] Successful `invoice.paid` clears delinquency and unsuspends cascaded sub-accounts
- [x] Docs: `E-15g`, open items, status, env webhook notes

## Tests

`pnpm --filter @loopd/api test` — subscription checkout metadata; payment_failed → next-day suspend; invoice.paid clears; a suspended agency is still open 28 days later; T-7 idempotent; reactivate while suspended.

## Owns

`apps/api` (StripeBilling, webhooks, lifecycle, mail), `apps/worker` (agency-billing queue), `apps/web` (`/agency/billing`), `db/migrations/014_agency_subscription_billing.sql`

## Depends on

Wave 6 agency Checkout + annual upgrade helpers; Resend env; Stripe Dashboard Customer Portal enabled for the account.
