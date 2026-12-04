# 07. Identity and Authory

## Decision

Loopd and Authory have separate user pools. They share a user scheme, not a directory. The connection is the Connect OAuth contract in `docs/StartBrief/`. Authory is the client. Loopd is the authorization server.

Loopd member sign-in is Loopd's own Better Auth, stored in Loopd's database. The sign-in methods are copied from Authory's Better Auth configuration in [`docs/StartBrief/loopd-better-auth-config.md`](StartBrief/loopd-better-auth-config.md). Methods are not invented here. It does not use Authory's user table and it does not use Cognito. The v1 email-and-password screen, the email-confirmation page, and the unwired OIDC callback are not the design. Guest sign-in does not use Better Auth or the Connect contract.

## Member account

`I-1` A member has a stable id, email, given name, family name, locale, avatar, and role.

`I-2` The shared scheme includes roles `user`, `admin`, and `designer`. A new Loopd member is `user`. Loopd staff use the scheme role `admin` for the admin pages in `docs/work/admin-role.md`. That is not Authory's template `admin`. Event access stays owner and editor. Designer checks belong to Authory templates.

`I-3` Email is unique inside the Loopd pool. Account creation and confirmation follow Loopd's Better Auth, not `GET /account/confirm-user`. Sign-in is blocked until the email is verified (`requireEmailVerification: true`). Authory will use the same rule.

`I-4` Member sign-in, sign-up, and sign-out go through Loopd's Better Auth. A successful sign-in produces a session the API accepts as a bearer credential. A missing, damaged, or unverified credential is rejected as in document 06. The pools stay separate: a Loopd sign-in does not create an Authory session. The session carries `activeAccountId` for the account the member is working in, the same way Authory does, including agency sub-accounts. Email OTP verify uses `{ email, code }`. Better Auth is pinned to 1.7.23 to match Authory.

`I-5` A member can update their profile. The UI language follows their locale, falling back to English. A right-to-left locale flips the layout, as in document 03.

`I-6` A member can delete their account. Deletion removes the Loopd account and that member's event objects.

`I-7` Loopd does not create book collaborators or send Authory invite passwords. A new Loopd member is confirmed through Loopd's Better Auth.

## What v1 did with Cognito

v1 verified a Cognito access token, loaded the user by `sub`, and copied email, name, locale, and `custom:user_type` onto the request. Triggers customised the sign-up message and created a folder when a user was confirmed.

Loopd replaces Cognito with its own Better Auth pool. Creating an Authory folder on sign-up does not happen. That folder belonged to the shared book library.

## Guests

`I-9` A guest is not a member. Guest sign-in stores a row against an event. It does not create a member and it does not start a member session.

`I-10` Guest upload uses the event id and the guest identity collected on the welcome screen. The client may keep that identity for the visit. Losing it sends the guest back through sign-in. It does not send them through member sign-in.

`I-11` Public event read, guest media list, and the photo wall do not require a member session. A public upload URL is issued without a session only when that event's `public_upload` toggle is on.

## Authory boundary

`I-12` Book roles, template review, and print ordering are Authory. Loopd does not grant `COLLABORATOR`, `REVIEWER`, or `AUTHOR`.

`I-13` Account type stays in the shared scheme: `authory`, `partner`, or `loopd`. A Loopd sign-up creates type `loopd`. Nothing in Loopd creates an Authory user.

`I-14` Loopd does not read or write Authory's user pool, Authory object prefix, or sessions.

`I-15` A Loopd account is linked to an Authory account only by the Connect grant in `docs/StartBrief/`. The link stores the Loopd account UUID as a foreign id. It does not make the two account ids equal, and it does not match the accounts by email.

`I-16` Put the future OAuth client in one module. Event and guest code must not embed Authory URLs.

## Sessions and secrets

`I-20` Tokens, Stripe keys, the Sentry DSN, and the Resend and Twilio credentials come from the environment. They are not committed. `.env` is gitignored. OAuth client secrets, when the contract arrives, follow the same rule.

`I-21` Logs may include a member id. They must not include a full session token, a Stripe secret, or a guest CSV.
