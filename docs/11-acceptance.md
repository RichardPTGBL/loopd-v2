# 11. Acceptance

v2 is complete for a story when the checks below pass on a greenfield environment. Visual layout is accepted by comparison with the v1 Loopd screens and flows. Member sign-in is Loopd's own Better Auth.

## Event product

- A new member can sign in through Loopd's Better Auth, update their profile, and sign out. The v1 email-and-password form is not the path. Guest sign-in is unchanged. Signing into Loopd does not create an Authory session.
- The member can create a Wedding event and sees the defaults from document 03, including Free, captions on, and approval off.
- Creating an event without a type, or with a type outside the five names, is rejected.
- Two events never receive the same public id.
- An owner sees only that account's events. An editor sees the invited events, can use every feature those events' plans include, and cannot create an event or delete an event.
- Creating, changing, and removing an invite or an editor appears in the event audit trail. Creating an invite sends one email through Resend and one SMS through Twilio.
- Two events on one account can be on different plans. An add-on purchase does not change the plan or the item cap.
- A Free event rejects the 101st item and rejects an upload that would pass 1 GB. A Plus event rejects the 501st item and rejects an upload that would pass 10 GB. A Pro event does not reject on item count or storage size. The photos screen is not what enforces either limit.
- Buying the storage add-on on Plus adds 10 GB for 3 months. The charge is £10 plus VAT at 20 percent. When the 3 months end, that 10 GB leaves the limit and a further upload is rejected if the event is over the limit. Items already stored stay.
- An agency with a bundle of 5 cannot open a sixth sub-account. Suspending one still leaves five seats used. Closing one frees a seat. The suspended owner signs in and sees only the message to contact the agency. A guest link for that account still opens, and an editor of its events can still work. The bundle is £40 a month (or £400 a year — twelve months for ten) plus VAT at 20 percent and rejects an upload that would pass 50 GB across its sub-accounts. A bundle of 10 is £70 / £700 and 100 GB. A bundle of 20 is £120 / £1,200 and 250 GB. Upgrades are immediate; the current partial month counts as full and the remainder of the year is billed pro rata. The £10 add-on and these bundle prices are before VAT.
- The agency cannot open an event that belongs to a sub-account.
- The member can change each settings group and see the change on the guest welcome and the photo wall.
- Free hides or locks every Plus and Pro control listed in document 03, and explains the plan.
- A guest opens `/events/{eventId}` on a phone-width window, accepts consent, submits name and email, and is rejected when email is empty or malformed.
- The guest row appears in the organiser's CSV with the seven columns in document 03.
- Saving a custom field with an unknown type is rejected. A required, too-short, out-of-range, or off-list guest answer is rejected and is not written to the CSV.
- The guest can upload a photo. It appears in the organiser library as published, with a thumbnail.
- With approval turned on under Pro, the same upload appears as needing approval and does not appear on the wall until it is approved.
- Hide and delete remove it from the wall. Approve-all clears the waiting group.
- Allowed media is photos, videos, and text posts. A disabled type is rejected.
- The owner can create an event folder, put a photo in it, and see that folder name and count on the Authory event list. Deleting the folder leaves the photo on the event.
- The Authory media list returns that photo as `photo` and a text post as `text_post`. The path uses the event UUID. The guest link still uses the 8-character public id.
- A video over the plan duration or file size is rejected. Free allows 15 seconds and 15 MB, Plus 30 seconds and 30 MB, and Pro 2 minutes and 120 MB. A video inside both limits is stored as an MP4 and plays on the wall.
- A Free photo is stored at 96 dpi. A Plus photo is stored at 300 dpi and at most 3 MB. A Pro photo is the original image, with no dpi limit and no file-size limit.
- Where the source photo has EXIF, the stored photo, its thumbnail, and a transformed logo or background still contain that EXIF. A source with no EXIF is stored without EXIF.
- Album rights 2 block guest upload. Album rights 3 block guest viewing of the library.
- With public upload off, a request for an upload URL without a member or guest session is rejected. Turning the moderation toggle on returns an upload URL for that event. The stored object still counts against that event's limits.
- The wall obeys image seconds, video seconds, sound, captions, side images, and opacity.
- The QR or guest link still opens the event when the member is signed out.
- Plus payment sets that event to Plus and unlocks Plus features only on that event.
- Pro payment does the same for Pro.
- A failed or abandoned payment leaves the event on its previous plan.
- Deleting the event makes the guest link and the wall return not found.
- The language switch offers `en`, `fr`, `es`, `de`, `ru`, `vi`, `it`, `hi`, `ar`, `pl`, and `tr`. English is the fallback. English, German, and Arabic have complete copy. A missing string in another language shows English. Arabic lays the page out right to left. Switching to any other code restores left to right.

## Authory boundary

- Loopd has no book, page, block, template, PDF, book-folder, or print-order API. It does serve event folders and the Authory OpenAPI.
- A Loopd user pool is not Authory's user pool. Signing into Loopd does not create an Authory session.
- Event objects use the shared object fields and are stored in Loopd's store.

## Platform

- The API, web, and worker containers start from the documented compose or equivalent.
- `GET /health-check` returns success.
- An unhandled exception appears in Sentry and the response does not contain a secret.
- No container is a Lambda function, and no runtime depends on Cognito, API Gateway, or AppSync.
- The database starts empty and matches document 05.
- Private objects are not readable without access. Guest-visible event media is readable without a member session.
- `.env` is not committed.

## Trace from v1

| v1 area | Where it is required |
| --- | --- |
| Event CRUD, welcome, guest get | Documents 03 and 06 |
| Guest sign-in and CSV | Documents 03 and 05 |
| Uploads, moderation, thumbnails | Documents 03 and 09 |
| Photo wall | Document 03 |
| Plans and upgrade | Documents 03 and 09 |
| Member profile, confirm, delete | Documents 07 and 06 |
| Books, pages, blocks, templates, PDF, book folders, print | Authory. Not built. Document 04 |
| Event folders | Documents 03, 05, and 06 |
| Event object library | Documents 05 and 09 |
| Stripe event plans | Document 09 |
| Sentry | Document 09 |
