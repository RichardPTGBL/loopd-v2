# W3. Editor invite delivery

## Outcome

Creating an editor invite sends email through Resend and SMS through Twilio. A failed send is reported and does not roll back the invite. The organiser can send again. Revoking does not recall a message already sent.

## Acceptance

- [x] `POST /events/{event_id}/invites` stores the invite, then attempts email and SMS. The response includes per-channel delivery status: `sent`, `failed`, or `not_configured`.
- [x] Missing Resend or Twilio credentials mark that channel `not_configured` and still return 201 for the invite.
- [x] A send failure marks that channel `failed` and keeps the invite row.
- [x] `POST /events/{event_id}/invites/{invite_id}/send` retries both channels for a pending invite.
- [x] `DELETE /events/{event_id}/invites/{invite_id}` sets status to `revoked` and does not call Resend or Twilio to recall.
- [x] Collaborators shows delivery status and a Send again action. Accepting the invite is in `W3-invite-accept.md`.

## Tests

`pnpm --filter @loopd/api test` covers create with injected mailer and SMS, failed send keeping the row, resend, and revoke. Live Resend and Twilio are not required in CI.

## Owns

`apps/api` invite delivery, `apps/web` collaborators, `.env.example`, `db/migrations`

## Depends on

Event settings collaborators and Resend / Twilio environment variables.
