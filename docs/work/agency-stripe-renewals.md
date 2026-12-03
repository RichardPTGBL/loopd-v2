# Agency Stripe subscription renewals + delinquency

## Outcome

Agency bundles use Stripe Subscriptions. Loopd sends a 7-day renewal reminder, and enforces a fixed past-due suspend → warn → mark → delete lifecycle with a payment-only reactivation path (`E-15g`).

## Acceptance

- [x] Agency purchase Checkout uses `mode: subscription` (monthly / annual Prices); customer + subscription ids stored on `account`
- [x] Webhooks: `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated|deleted`
- [x] Worker daily job: T-7 renewal email (idempotent); day+1 suspend + email; day 14 / 22 / 28 notices and purge
- [x] Billing-suspended agency: `GET /account`, sign-out, `POST /agency/billing/reactivate` (Billing Portal); web gate to `/agency/billing`
- [x] Successful `invoice.paid` clears delinquency and unsuspends cascaded sub-accounts
- [x] Docs: `E-15g`, open items, status, env webhook notes

## Tests

`pnpm --filter @loopd/api test` — subscription checkout metadata; payment_failed → next-day suspend; invoice.paid clears; day 14/22/28 with frozen clocks; T-7 idempotent; reactivate while suspended.

## Owns

`apps/api` (StripeBilling, webhooks, lifecycle, mail), `apps/worker` (agency-billing queue), `apps/web` (`/agency/billing`), `db/migrations/014_agency_subscription_billing.sql`

## Depends on

Wave 6 agency Checkout + annual upgrade helpers; Resend env; Stripe Dashboard Customer Portal enabled for the account.
