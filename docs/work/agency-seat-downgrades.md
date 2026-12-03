# Agency seat downgrades

## Outcome

Agencies can downgrade seat bundles immediately when usage fits the target caps. Monthly has no refund; annual refunds the upgrade-mirror price delta via Stripe (`E-15f`).

## Acceptance

- [x] Block downgrade when open sub-accounts or storage exceed target caps (`downgrade_limits_exceeded`)
- [x] Monthly: update `bundle_size` + Stripe Subscription price; `refund_pence: 0`
- [x] Annual: refund delta for full months remaining; keep period end; update Subscription price
- [x] Agency dashboard messaging for limits and refund amount
- [x] Docs: `E-15f`, open items, status

## Tests

Domain unit test for refund mirror; `pnpm --filter @loopd/api test` covers over-seat/storage, monthly apply, annual refund + period end.

## Owns

`packages/domain`, `apps/api` (billing + Stripe refund), `apps/web` (agency dashboard), `db/migrations/015_agency_downgrade.sql`

## Depends on

Agency Stripe Subscriptions + annual upgrade helpers.
