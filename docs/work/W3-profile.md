# W3. Profile and agency

## Outcome

A member can open Profile, update name, locale, and avatar, and sign out. An agency can list, create, suspend, restore, and close sub-accounts within its bundle seats.

## Acceptance

- [x] `/profile` shows the signed-in account name, locale, and avatar. Saving calls `PUT /users/profile`. Avatar upload stores under the account prefix. Sign out clears the session cookie.
- [x] `GET /account` returns the member profile, including `kind` and bundle fields for an agency. A suspended owner receives `account_suspended` on product routes and can still call `POST /session/sign-out`.
- [x] `/agency` is available when `kind` is `agency`. It lists open sub-accounts, creates one while a seat is free, and can suspend, restore, or close. Closing frees a seat. The agency cannot open events inside a sub-account.
- [x] Bundle seats are 5, 10, or 20 from `packages/domain`. Creating past the seat count returns 400.
- [x] The shell links to Profile and, for an agency, Agency. The event list shows a contact-the-agency message and Sign out when the account is suspended.

## Tests

`pnpm --filter @loopd/api test` covers profile update, sign-out, agency seats, suspend, restore, and close. The screens are checked in the browser against a seeded session.

## Owns

`apps/web` profile and agency screens, `apps/api` account routes, `db/migrations`, `packages/domain` bundle parameters

## Depends on

Wave 1 session cookie. Wave 3 screens for the shell.
