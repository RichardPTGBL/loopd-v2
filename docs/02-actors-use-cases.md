# 02. Actors and use cases

## Actors

| Actor | Who they are | How they authenticate |
| --- | --- | --- |
| Member | A person with a Loopd account. | Email identity owned by v2. See document 07. |
| Owner | The single owner of an account. The account holds many events. | Member account. |
| Editor | A member invited to one event. An event can have many editors. | Member account. Inside that event they can use every feature the plan includes. They cannot create an event or delete an event. |
| Agency | An agent account that provides owner sub-accounts in a bundle. | Its own member account. It does not become an owner or editor of those events. |
| Admin | A Loopd staff member. Opens the admin pages in `docs/work/admin-role.md`. Does not become an owner or editor of an event by holding this role. | Member account with role `admin`. |
| Guest | A person at an event who is not a member. | Name, email, and optional custom fields for that event. No Loopd account. |
| Authory user | A person in Authory's own user pool. | Not a Loopd session. Linked only by the OAuth contract in document 04. |
| System | Background workers that make event thumbnails and clean temporary uploads. | No human session. |

Guest identity and member identity are different. A guest sign-in must not create a member, and a member session must not be required to view a public guest link.

## Loopd event stories

### UC-E1. Create an event

As an organiser, I create an event with a name and a type so guests have a place to contribute.

- Types are exactly `Wedding`, `Party`, `Conference`, `Birthday`, and `Other`.
- The system assigns a public event id of 8 lowercase letters and digits, and retries until it is unique.
- The event starts on the Free plan.
- Defaults match document 03, including theme colour `#3A7BD5`, captions on, QR on, and approval off.

### UC-E2. Find and open my events

As an organiser, I see the events I own and open one.

- The home and `/events` routes both show the event list.
- Opening an event lands on its home, photos, settings, or upload area.

### UC-E3. Configure the event

As an owner, I change general details, appearance, the photo wall, moderation, and the welcome screen.

- Each group is a settings area. v1 uses tabs. Recreate those tabs.
- Settings that belong to Plus or Pro stay locked on Free, with an explanation of the required plan.
- Welcome copy, font, background, consent text, terms link, and custom guest fields are saved with the event.

### UC-E3a. Invite editors

As an owner or an editor, I invite editors to one event and remove them.

- The event keeps the invite list and the editor list. A new invite is emailed through Resend and sent by SMS through Twilio.
- Creating, updating, or removing an invite or an editor writes an audit record the owner and an editor can read.
- An editor can use every feature inside that event that the plan includes.
- An editor cannot create an event and cannot delete an event.
- The v1 screen that shows a hardcoded owner and the roles Owner, Admin, and Editor is not the product.

### UC-E3b. Buy event add-ons

As an owner, I pay for one event's plan, and on a Free or Plus event I can buy 10 GB of storage for 3 months at £10 plus VAT without changing the plan or the item cap.

### UC-E3c. Run an agency

As an agency, I hold a bundle of 5, 10, or 20 sub-accounts and assign them to owners.

- A bundle of 5 is £40 a month and 50 GB across all sub-accounts. A bundle of 10 is £70 a month and 100 GB. A bundle of 20 is £120 a month and 250 GB. Each price adds VAT at 20 percent. The figures are parameters.
- A sub-account is an owner account. Each of its events still has that event's plan cap.
- Storage used by every sub-account, including a suspended one, counts toward the bundle cap.
- A suspended sub-account still uses one seat.
- The agency suspends and restores a sub-account from the sub-account management dashboard.
- The suspended owner signs in and sees only a message to contact the agency, and can sign out. Guest links, the photo wall, and editors of that account's events keep working.
- A seat is freed only when the sub-account is closed.

### UC-E4. Share the event

As an organiser, I share a guest link and, when enabled, a QR code.

- The public entry is `/events/{eventId}`.
- A signed-in member is not required.
- Removing Loopd branding is a Pro feature. It is not a custom URL.

### UC-E5. Join as a guest

As a guest, I open the event link, see the welcome screen, agree when consent is required, and give my name and email.

- The system stores the guest on the event record as a CSV row, including marketing opt-in and custom answers.
- I can then add media without a Loopd account.
- The organiser can download the guest CSV.

### UC-E6. Add media

As a guest or an organiser, I add photos, images, or a text post when the event allows that type.

- Uploads record the guest name and email when the actor is a guest.
- The organiser can add media while signed in.
- Album rights can limit guests to view, upload, or both. That control is a Pro feature.

### UC-E7. Moderate media

As an organiser, I see media as published, needing approval, hidden, or deleted.

- New media is approved unless the event requires approval.
- Approval is a Pro feature.
- I can change approval, visibility, and deleted state, including approving everything that is waiting.

### UC-E8. Run the photo wall

As a guest or organiser, I open `/wall/{eventId}` and see approved visible media play.

- Image and video dwell times, sound, captions, side images, background, opacity, and blur follow the event settings.

### UC-E9. Raise the plan

As an organiser, I compare Free, Plus, and Pro and start an upgrade for one event.

- Feature gates follow document 03.
- Free is 0. Plus is 39.00 and Pro is 99.00, plus VAT at 20 percent.
- v1 shows those prices and does not take payment. v2 charges with Stripe and then sets `event_level`.
- Extra storage is a separate purchase on a Free or Plus event: £10 plus VAT for 10 GB for 3 months. The item cap stays the plan cap.

### UC-E10. Manage my profile

As a member, I view and update my name, locale, and avatar, and I can sign out.

### UC-E11. Sign in

As a member, I sign in through the same contract Authory uses and reach my events. Confirmation, when the contract requires it, is part of that flow. The v1 email-and-password form is not used.

## Not Loopd stories

Creating a book, editing pages and blocks, reviewing templates, exporting a PDF, ordering a print, managing a book folder, and inviting a book collaborator are Authory stories. Loopd v2 does not implement them. Event folders are a Loopd story.

## System stories

### UC-S1. Health

An operator can call a health check and receive a success payload.

### UC-S2. Failures are visible

Unexpected server errors are reported to Sentry. A test route that throws is not a product feature and does not need to be copied.

### UC-S3. Cleanup

Temporary event uploads are cleared by a worker, and deleting a Loopd account removes that account's event objects.
