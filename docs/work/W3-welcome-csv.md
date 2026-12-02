# W3. Welcome screen and guest CSV

## Outcome

An organiser can edit welcome and consent copy, and download the guest CSV for an event.

## Acceptance

- [x] `PUT /events/{event_id}/welcome-screen` updates `welcome_title`, `welcome_description`, `welcome_submit`, `guest_consent_message`, `guest_terms_link`, and `guest_require_consent`.
- [x] `GET /events/{event_id}` returns those welcome and consent fields.
- [x] Settings General shows a Welcome section that saves through that route.
- [x] `GET /guest/{event_id}/csv` returns a CSV for an owner or editor. Columns are Name, Email, Marketing Opt-In, Event ID, Timestamp, Guest ID, and Custom Data. An unknown event returns not found. A caller without access returns forbidden.
- [x] Event home offers Download guest CSV.

## Tests

`pnpm --filter @loopd/api test` covers welcome-screen update and CSV content. The settings and home controls are checked in the browser.

## Owns

`apps/api` welcome and guest CSV routes, `apps/web` settings and event home

## Depends on

Guest screens and event settings.
