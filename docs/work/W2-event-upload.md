# W2. Event records, folders, and upload ingest

## Outcome

An owner can create and delete an event. An owner or an editor can update that event, manage its folders, and upload media. The server stores the object under the Loopd prefix and enforces the plan item and storage caps before anything is kept.

## Acceptance

- [x] `POST /events` creates an event on the signed-in account, with an 8-character public id and the Free plan. A missing session returns 401. A suspended account returns 403.
- [x] `GET /events` lists events the account owns and events it edits. `GET` and `PUT /events/{event_id}` use the public id. An editor can update. An editor who deletes receives 403. The owner can delete.
- [x] Folder create, rename, and delete work for the owner and an editor. Names are unique on the event. Deleting a folder leaves its media on the event with no folder.
- [x] `POST /file/upload` accepts a photo or a text post from the owner or an editor. The object key starts with `loopd/accounts/{account_id}/events/{event_uuid}/`. The caller cannot choose the account.
- [x] A photo is stored at the plan dpi from `packages/domain/src/plan-config.ts`. Free is 96 dpi. Plus is 300 dpi and at most 3 MB. Pro stores the original. Where the source has EXIF, the stored photo still has it.
- [x] An upload that would pass the item cap or the storage cap is rejected and nothing is stored. Deleting the item frees both.
- [x] A video is rejected while the event's video switch is off.
- [x] The thumbnail job reads the stored photo once. Running it twice does not create a second asset. The Authory media URL then returns those bytes.
- [x] Invite delivery, guest sign-in, and Stripe are not in this package. The product routes use the same signed session cookie as the Authory consent step.

## Tests

`pnpm --filter @loopd/api test` against local Postgres.

## Owns

`apps/api`, `apps/worker`, `db/migrations`, `packages/domain`

## Depends on

Wave 1
