# W6. Acceptance polish

## Outcome

Close the remaining `docs/11-acceptance.md` gaps that sit after event-plan Stripe (Wave 4) and the Authory staging handoff (Wave 5).

## Scope

| Slice | Acceptance bar |
| --- | --- |
| Storage add-on | Buy £10 + VAT for 10 GB for 3 months on Plus. When the window ends, the 10 GB leaves the limit; stored items stay. Does not change plan or item cap. |
| Agency bundle Stripe | Agency pays for 5 / 10 / 20 seat bundles at the document 03 prices + VAT (monthly or annual = 12 for 10). Upgrades are immediate with partial month full and pro-rata remainder of year. Seat and storage caps already exist. Support-gated `/agency/signup?code=` for invite-only signup + Checkout. Downgrades and agency-account suspend/close are follow-ons (`docs/12-open-items.md`). |
| Sentry | Unhandled API and worker exceptions report with environment and release. No session tokens, Stripe secrets, OAuth secrets, or guest CSV bodies. |
| Remaining locales | Complete copy for `fr`, `es`, `ru`, `vi`, `it`, `hi`, `pl`, `tr` (early complete locales `en`, `de`, `ar` stay). English remains the fallback. |
| Live wall vs settings | Wall obeys image seconds, video seconds, sound, captions, side images, and opacity from event settings. |
| Account delete / profile edges | Member can delete their Loopd account per documents 06 and 07; remaining profile edges that acceptance still requires. |

## Out of scope here

- Plus/Pro event upgrade Checkout (Wave 4)
- Staging URL and OAuth client credentials for Authory (Wave 5)
- White-label across Authory and Loopd

## Acceptance

- [x] Storage add-on purchase and expiry match document 11
- [x] Agency bundle payment matches document 11 seat and storage rules (Subscriptions + delinquency: `docs/work/agency-stripe-renewals.md` / `E-15g`)
- [x] Sentry is wired for API and worker without leaking secrets
- [x] The eight remaining locales have complete catalogs; missing strings still fall back to English
- [x] Live wall follows the Photo Wall settings
- [x] Account delete and remaining profile edges pass document 11

## Implement order

1. Storage add-on (Checkout + `event_addon` + upload limit math)
2. Agency bundle Stripe + bundle storage enforcement
3. Live wall obeys settings
4. Remaining locale catalogs
5. Sentry on API + worker
6. Account delete + cleanup job

## Depends on

Wave 3 (screens and member auth) and Wave 4 (Stripe for event plans — reuse for add-on and agency Checkout).

## Owns

`apps/api`, `apps/web`, `apps/worker`, `packages/i18n`, env / Sentry config, briefs under `docs/work/`
