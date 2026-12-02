# W3. Media library and branding assets

## Outcome

The organiser can moderate media in the photo library and upload a logo or background on Appearance.

## Acceptance

- [x] `/events/{event_id}/photos` groups media as published, needs approval, hidden, and deleted. Folder filter still works.
- [x] An organiser can approve, hide, restore visibility, soft-delete, restore from deleted, approve all waiting items, and set a caption.
- [x] `GET /file` returns moderation flags and captions, including soft-deleted items. `PUT /file` sets a caption. `PUT /file/status` sets approved, visible, and deleted, or approves every waiting item.
- [x] Appearance can upload a logo (Pro) and album, wall, or welcome backgrounds (Plus or Pro). `POST /events/{event_id}/assets` stores the image under the Loopd object prefix. Free is locked with the plan named.
- [x] Guest list and the photo wall still show only approved, visible, non-deleted media.

## Tests

`pnpm --filter @loopd/api test` covers status changes, approve-all, captions, and branding uploads. The screens are checked in the browser against a seeded session.

## Owns

`apps/web` photo library and Appearance, `apps/api` file status and event assets, `db/migrations`

## Depends on

Wave 3 screens and guest for media list, wall visibility, and settings tabs.
