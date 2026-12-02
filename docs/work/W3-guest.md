# W3. Local session and guest screens

## Outcome

On a local computer, a member can open the organiser screens without Better Auth. A guest can open the welcome screen, sign in, upload media, and watch the photo wall for a public event id.

## Acceptance

- [x] `POST /dev/session` mints a `loopd_account` cookie when the session secret is the local default and `NODE_ENV` is not production. A different secret leaves the route closed. Member screens show **Continue on this computer** when the session is missing.
- [x] `GET /events/guest/{event_id}` returns the public event, including welcome and wall fields, with no member session. An unknown id returns 404.
- [x] `POST /guest/signin` stores a guest row for that event (name, email, marketing opt-in) and returns a guest id.
- [x] `/events/{event_id}` is the guest welcome. `/events/{event_id}/signin` is guest sign-in. `/events/{event_id}/add-media` is guest upload. `/wall/{event_id}` plays approved, visible media.
- [x] Guest upload respects `album_rights`, `photos_allowed`, plan caps, and `approval_needed`. When `public_upload` is off, the guest must have signed in for that event.
- [x] `GET /file/guest-list/{event_id}` lists approved, visible, non-deleted media for the wall and guest album. A guest URL never redirects to member sign-in.
- [x] The guest screens are usable at 390px width. Custom guest fields are in `W3-guest-fields.md`. Invite email/SMS are in `W3-invites.md`.

## Tests

`pnpm --filter @loopd/api test`. Browser: local session on the event list, then guest welcome → sign-in → add-media → wall for a seeded event.

## Owns

`apps/web` guest routes, local session UI, guest and wall product routes in `apps/api`, guest migration

## Depends on

Wave 3 organiser screens and event settings on `main`
