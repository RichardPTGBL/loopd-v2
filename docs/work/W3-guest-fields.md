# W3. Custom guest fields

## Outcome

An organiser on Plus or Pro can define custom guest form fields. Guests answer them on sign-in. Free cannot save field definitions.

## Acceptance

- [x] `custom_datafields` on the event stores field definitions with position, title, type, optional prompt, required, and the rules in document 03. Types are `text`, `number`, `email`, `phone`, and `list`.
- [x] `PUT /events/{event_id}` with `custom_datafields` validates the definitions and requires Plus or Pro. Free receives `plan_required`.
- [x] `GET /events/guest/{event_id}` returns the field definitions for the guest form.
- [x] `POST /guest/signin` accepts `custom_data` answers, validates them against the event fields, and stores them on the guest row. Invalid or unknown answers are rejected.
- [x] Settings Moderation shows a Guest form editor when the plan allows it. Free shows the Plus lock.
- [x] Guest sign-in renders the custom fields and submits answers with name and email.

## Tests

`pnpm --filter @loopd/api test` and `pnpm --filter @loopd/domain test` cover definition and answer validation. The settings and guest screens are checked in the browser.

## Owns

`packages/domain` field schemas, `apps/api` event and guest routes, `apps/web` settings and guest sign-in, `db/migrations`

## Depends on

Wave 3 guest screens and event settings.
