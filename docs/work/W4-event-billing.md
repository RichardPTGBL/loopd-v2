# W4. Event plan billing (Plus / Pro) and retention

## Outcome

Owner can pay for Plus or Pro on one event via Stripe Checkout. Success sets `event_level` on that event only. Failed or abandoned payment leaves the plan unchanged. Duplicate webhook delivery does not double-apply. Worker clears abandoned temporary uploads and hard-deletes soft-deleted assets after a retention window.

## Acceptance

- [x] Upgrade UI Continue starts Checkout for Plus (£39) or Pro (£99) before VAT; charge includes 20% VAT
- [x] `checkout.session.completed` with `payment_status=paid` sets `event_level` for that event only
- [x] Abandoned / failed / expired session does not change `event_level`
- [x] Replayed webhook for the same session is idempotent (no second charge effect)
- [x] Stripe secrets stay in env; client receives only Checkout URL (and optional publishable key)
- [x] Soft-delete keeps objects until retention job purges them after the configured TTL
- [x] Abandoned video sources (`source_key` set, no `object_key`) older than the temp TTL are removed
- [x] Storage add-on and agency Stripe stay out of this wave (Wave 6)

## Nits

- Plus → Pro still charges full Pro (incl. VAT). Should charge only the increase vs Plus already paid — see `docs/12-open-items.md`.

## Tests

`pnpm --filter @loopd/api test` covers checkout create (injected Stripe), webhook apply / idempotency / ignore unpaid, and retention cleanup helpers.

## Owns

`apps/api` (checkout + webhook), `apps/web` (upgrade Continue), `apps/worker` (retention), `packages/domain` (plan prices), `db/migrations`, `.env.example`

## Depends on

Wave 2 (events, caps, `event_level`)
