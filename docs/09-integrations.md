# 09. Integrations

Stripe and Sentry stay for Loopd unless a design document names a replacement. Print checkout and the Novu book workflow stay on Authory.

## Stripe

`S-1` Event upgrade uses Stripe. Plus and Pro prices are in document 03. Success sets `event_level` on that event only.

`S-2` A failed or abandoned payment does not change the plan and does not charge twice if the notification is delivered twice.

`S-3` Stripe secrets stay in the environment. The client receives only a session or publishable key, never the secret key.

`S-4` Print checkout, print invoices, and supplier orders are Authory. Loopd does not create them.

## Resend and Twilio

`N-1` Editor invites are emailed through Resend and sent by SMS through Twilio. Both go out when the invite is created. Novu is not used. The v1 Novu workflow is an Authory book reminder and stays on Authory.

`N-2` Resend and Twilio credentials stay in the environment. A failed send is reported and does not roll back the invite. The owner can send it again.

`N-3` Revoking an invite does not try to recall the email or SMS already sent.

## Sentry

`SE-1` Unhandled API and worker exceptions are reported to Sentry with the environment name and a release identifier.

`SE-2` Reports do not include session tokens, Stripe secrets, OAuth secrets, or guest CSV bodies.

`SE-3` The v1 `/test/sentry` route is not part of the product.

## Object storage

`O-1` Loopd stores event originals, thumbnails, logos, backgrounds, and guest exports under `loopd/accounts/{loopd_account_id}/events/…`. The bucket may be the same one Authory uses. Loopd does not write Authory's prefix. The record shape matches Authory's object library. The API checks the event's item count and storage used before it writes an upload, as in document 03.

`O-2` Guest-visible event media and photo-wall assets can be fetched without a member session. Everything else requires a member who is allowed to see it.

`O-3` Photos are stored to the event plan before they are saved, as in document 03. Free is 96 dpi. Plus is 300 dpi and at most 3 MB. Pro keeps the original image. A thumbnail is generated from the stored photo. A missing thumbnail does not break the photo. Video is stored within the size and duration limits and is not passed through the photo step. Where the source has EXIF, compression, thumbnails, logos, and backgrounds keep it.

`O-4` Temporary upload areas are cleared by a worker.

`O-5` The store is new. It is not the v1 bucket `loopd-staging`. Sharing Authory's bucket is allowed only with the prefix split in `O-1`.

## Email and confirmation

`M-1` Creating a Loopd account follows Loopd's Better Auth, including whatever confirmation that sign-in uses. Loopd does not add the v1 confirmation page.

## Workers

`W-1` Thumbnail generation and upload cleanup run outside the web request.

`W-2` Loopd does not render book PDFs and does not need headless Chromium for that. Event photos need plan-based compression and a thumbnail. The stack document chooses the image library.

`W-3` A repeated job must not create a second guest row or a second Stripe charge.
