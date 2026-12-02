# W3. Editor invite accept

## Goal

A signed-in member opens `/invites/{id}`, accepts when their account email matches the invite, and becomes an `event_editor` on that event.

## Acceptance

- [x] `GET /invites/{invite_id}` returns event name, status, and whether the current session can accept
- [x] `POST /invites/{invite_id}/accept` requires a Loopd session, matching email, and a pending invite; creates `event_editor` and sets status `accepted`
- [x] Owner cannot accept their own event invite; wrong email gets `email_mismatch`
- [x] Web `/invites/[inviteId]` supports sign-in redirect and Accept
- [x] Idempotent re-accept when already an editor returns 200

## Owns

`apps/api` invite routes, `apps/web` invite page, tests, status

## Depends on

Editor invite delivery and Loopd Better Auth member sessions
