# W3. First v1 screens

## Outcome

The organiser can open the event list, an event home, the photo library, the upload screen, and the five settings sections. The screens follow the v1 structure and colours. Sign-in, the live wall, and billing stay later.

## Acceptance

- [x] `/` and `/events` list the signed-in account's events, create an event, and delete an owned event after confirmation.
- [x] `/events/{event_id}/home` shows the event, the media count, and ways into photos, upload, settings, and the wall.
- [x] `/events/{event_id}/photos` lists media for that event and can filter by folder. A photo uses its thumbnail, then the stored photo.
- [x] `/events/{event_id}/upload` posts a photo or a text post to `POST /file/upload`.
- [x] `/events/{event_id}/settings?tab=` has General, Appearance, Photo Wall, Moderation, and Collaborators. General saves name, date, type, and language. Plan-locked controls name Plus or Pro. An invite is stored and reports that email and SMS are not configured.
- [x] A missing session shows that sign-in is not available yet. These screens do not add a sign-in form.
- [x] `GET /file?event_id=` lists the member's event media. `GET /file/{id}/bytes` and `GET /file/{id}/thumbnail` return the stored bytes to a member of that event.

## Tests

`pnpm --filter @loopd/api test` covers the media list. The screens are checked in the browser against a seeded session.

## Owns

`apps/web`, the member media reads in `apps/api`

## Depends on

Wave 1 for the session cookie. Wave 2 for events, folders, and upload.
