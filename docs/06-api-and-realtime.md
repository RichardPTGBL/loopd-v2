# 06. API and realtime

v2 does not have to keep Lambda function names or API Gateway paths. It does have to keep the behavior those paths implement. If a client, a QR code, or a worker depends on a path, that path stays or a documented redirect replaces it.

Paths below are the v1 paths. They are the contract until an API design replaces them.

Authentication words:

- **member** means a valid v2 member session.
- **public** means no member session.
- **admin** means member role `admin`.
- **designer** means member role `designer` or `admin`.

## Platform

| Method and path | Access | Behavior |
| --- | --- | --- |
| `GET /health-check` | public | Returns HTTP 200 and a body that states the service is up |

## Account and members

| Method and path | Access | Behavior |
| --- | --- | --- |
| `POST /users` | public | Create a member |
| `GET /users` | member | List members visible to the caller |
| `DELETE /users` | member | Delete the caller's account and start resource cleanup |
| `PUT /users/profile` | member | Update name, locale, avatar |
| `GET /account` | member | Read the account |
| `PUT /account` | member | Update the account |
| `GET /account/confirm-user` | public | Confirm a newly created member |
| `GET /account/sub-accounts` | agency | List sub-accounts |
| `POST /account/sub-accounts/{account_id}/suspend` | agency | Suspend a sub-account |
| `POST /account/sub-accounts/{account_id}/restore` | agency | Lift the suspension |

## Events and guests

| Method and path | Access | Behavior |
| --- | --- | --- |
| `POST /events` | owner | Create an event on the caller's own account. An editor cannot create one |
| `GET /events` | member | List the caller's own events and events they edit |
| `GET /events/{event_id}` | owner or editor | Read one event by its public id |
| `PUT /events/{event_id}` | owner or editor | Update the event |
| `DELETE /events/{event_id}` | owner | Delete the event. An editor cannot |
| `POST /events/{event_id}/assets` | owner or editor | Upload a logo or background |
| `PUT /events/{event_id}/welcome-screen` | owner or editor | Update welcome and consent fields |
| `GET /events/{event_id}/invites` | owner or editor | List invites |
| `POST /events/{event_id}/invites` | owner or editor | Create an invite |
| `PUT /events/{event_id}/invites/{invite_id}` | owner or editor | Change invite status |
| `DELETE /events/{event_id}/invites/{invite_id}` | owner or editor | Revoke an invite |
| `GET /events/{event_id}/editors` | owner or editor | List editors |
| `DELETE /events/{event_id}/editors/{editor_id}` | owner or editor | Remove an editor |
| `GET /events/{event_id}/folders` | owner or editor | List event folders |
| `POST /events/{event_id}/folders` | owner or editor | Create an event folder |
| `PUT /events/{event_id}/folders/{folder_id}` | owner or editor | Rename an event folder |
| `DELETE /events/{event_id}/folders/{folder_id}` | owner or editor | Delete an event folder. Media stays on the event |
| `GET /events/{event_id}/audit` | owner or editor | Read the invite and editor trail |
| `POST /events/{event_id}/add-ons` | owner or editor | Buy 10 GB for 3 months on a Free or Plus event |
| `GET /events/guest/{event_id}` | public | Read the public event by public id |
| `POST /guest/signin` | public | Append a guest row |
| `GET /guest/{eventId}/csv` | member | Download the guest CSV |

## Event objects

| Method and path | Access | Behavior |
| --- | --- | --- |
| `POST /file/upload` | member | Upload an event object |
| `GET /file` | member | List the caller's event objects |
| `PUT /file` | member | Edit object metadata, including a caption |
| `DELETE /file` | member | Delete event objects |
| `PUT /file/status` | member | Set approved, visible, and deleted |
| `GET /file/pre-signed` | member, signed-in guest, or public when `public_upload` is on | Issue an upload URL for that event. The server chooses the destination |
| `POST /file/guest-upload/{eventId}` | guest context | Upload event media |
| `GET /file/guest-list/{eventId}` | public | List media the guest or wall may see |
| `GET /asset` | member | List the caller's event objects |
| `GET /asset/object/{key}` | public when the object is guest-visible | Read an object. Private keys require a member who can access them |

The Authory-facing surface is `docs/StartBrief/loopd-authory-api.openapi.yaml`. Its `event_id` is the internal UUID. Its media `kind` is `photo`, `video`, or `text_post`. File transfer, book folders, books, PDF, print orders, and the GraphQL book API are Authory. Loopd does not serve them.

## Errors

`A-1` Missing credentials return 401 with `no_authorization` or `un_authorization`.

`A-2` A bad session returns 403 with `token_invalid`.

`A-3` A member who is not the owner, and who is not an editor of that event, receives 403 on that event. An editor who creates an event or deletes an event receives 403. An agency receives 403 on the events inside a sub-account. A suspended owner receives 403 on every route except sign-in and sign-out.

`A-4` Validation failures return 400 with a specific message, not a stack trace.

`A-5` Unknown ids return 404.

`A-6` Unexpected failures return 500 and are reported to Sentry. Response bodies do not include secrets or internal paths.

## Not a Loopd API

AppSync queries and subscriptions for books, pages, blocks, templates, PDF status, file transfer, and print orders belong to Authory. Loopd does not recreate that realtime API.

## Background jobs

Loopd workers:

| Job | Result |
| --- | --- |
| Event image thumbnail | Thumbnail stored on the user asset |
| Delete account resources | That member's event objects removed |
| Clear temporary uploads | Abandoned event uploads removed |

Book preview, PDF, print files, template copy, and Novu book reminders are Authory jobs.

A thumbnail job that is delivered twice must not create a second object or a second guest row. An event-plan payment that is delivered twice must not charge twice.
