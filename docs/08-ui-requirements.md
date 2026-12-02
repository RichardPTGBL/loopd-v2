# 08. UI requirements

## Rule

Recreate the v1 Loopd screens and the flows between them. That includes the settings tabs and the controls on those screens. Spacing, colour, and component choice follow the v1 UI. v2 does not have to copy Tailwind class names.

A component that can be hidden stores visibility configuration for `{ role }` and `{ subscription }`. Inside an event, the owner and an editor both see a component when the subscription includes it. Create event and delete event are owner-only. Remove branding stays a subscription outcome, not a custom URL.

Member sign-in is Loopd's own Better Auth, with the same methods as Authory. The v1 email-and-password form is not recreated. Authory book, template, PDF, book-folder, and print screens are not recreated. Event folders are part of the event screens.

The language codes are `en`, `fr`, `es`, `de`, `ru`, `vi`, `it`, `hi`, `ar`, `pl`, and `tr`. Early support is complete for English, German, and Arabic. The other eight are polished at the end of development. Arabic is right to left. There is no book editor in the v1 application, and Loopd v2 does not add one.

## Member screens that exist in v1

| Screen | What the person can do |
| --- | --- |
| Sign in | Sign in through Loopd's Better Auth and reach the event list. A suspended owner sees only a message to contact the agency, and can sign out. Errors stay on the page. The v1 email-and-password form is not the design |
| Agency sub-accounts | The agency sees its sub-accounts and can suspend or restore any of them. It does not open the events inside them |
| Event list | See owned events, create one, open one. This is both `/` and `/events` |
| Profile | See and edit name, locale, and avatar. Sign out |
| Event home | See the event summary, plan, and the way into photos, settings, upload, and the wall |
| Photos and videos | Browse published, needs approval, hidden, and deleted. Filter by event folder. Approve, hide, delete, caption, and download when the plan allows |
| Upload | Add media as the organiser |
| Settings, General | Name, date, type, locale, branding that the plan allows |
| Settings, Appearance | Colours, backgrounds, logo, text-post backgrounds, within the plan |
| Settings, Photo wall | Speed, sound, captions, side images, QR, opacity, and blur |
| Settings, Moderation | Approval, allowed types, album rights, guest download, and the public-upload toggle, within the plan |
| Settings, Collaborators | Invite editors, remove them, and read the audit trail. An editor has every in-event feature. There is no per-editor feature list |
| Upgrade | Compare Free, Plus, and Pro, see the prices in document 03, and continue into payment |
| Not found | Any unknown URL |

Settings remember the active section in the query string `tab`, with values `general`, `appearance`, `photo-wall`, `moderation`, and `collaborators`. A design may replace tabs with another control. The same five groups of settings remain.

## Guest screens that exist in v1

| Screen | What the person can do |
| --- | --- |
| Welcome | See the event's welcome content and consent |
| Guest sign-in | Give name, email, marketing choice, and custom fields |
| Add media | Add the media types the event allows |
| Photo wall | Watch the wall at `/wall/{eventId}` |
| Language | Switch the guest-facing language among the eleven codes in document 03. The same control exists for members. Arabic flips the layout |

The guest flow must be usable on a phone, because guests arrive from a QR code. v1 does not document a breakpoint. The UI design should specify it. Until then, the guest welcome, sign-in, upload, and wall must be usable at a 390 pixel width without horizontal scrolling.

## Interaction rules that are behavior

`U-1` A signed-out person who opens a member URL is sent to sign-in and can return to that URL after success.

`U-2` A guest URL never redirects to member sign-in.

`U-3` Destructive actions ask for confirmation. v1 does this for deleting and for approving every waiting item.

`U-4` Each hideable component has settings for the roles and subscription values that can see it. Inside an event, owner and editor both match every component the subscription includes. Create event and delete event match the owner only. A locked control that is still shown names the required plan and opens the upgrade flow. It does not fail with a raw server error.

`U-5` Saving settings shows success or the server's validation message.

`U-6` The media library uses the thumbnail and falls back to the original image.

`U-7` Empty states exist for no events, no media, and no guests.

`U-8` English is the fallback language. English, German, and Arabic are complete in the early build. The other eight codes are selectable, and a missing string shows the English copy until that language is polished. Arabic renders right to left.

## Not a requirement

- Matching v1 pixel for pixel.
- Keeping the v1 font utility classes, including the Montserrat inline styles on the upgrade dialog.
- Copying the unfinished Continue button that does not call Stripe.
- Any book, template, PDF, book-folder, or print-order screen. Those belong to Authory.
