# W1. Authory OpenAPI on the local API

## Outcome

`apps/api` serves the Authory consumer contract on the local API. Authory can run the authorization-code flow, refresh, revoke, and read events and media for the token’s Loopd account.

## Acceptance

- [x] `GET /oauth/authorize` accepts `response_type=code`, a registered client and redirect URI, both `events.read` and `media.read`, and `state`.
- [x] Without a Loopd session the authorize request returns 400 `login_required`. Member sign-in is not part of this package.
- [x] With a session, the response is a consent page naming the Loopd account and the scopes. Approving consent redirects to `redirect_uri` with `code` and `state`. Denying consent redirects with `error=access_denied`.
- [x] An unknown client or a redirect URI that is not registered returns 400 and does not redirect.
- [x] `POST /oauth/token` exchanges a code and refreshes a token. The JSON matches `TokenResponse`, `expires_in` is 86400, and `loopd_account_id` is the account UUID. A refresh token stops working 90 days after the grant, or when it is revoked.
- [x] `POST /oauth/revoke` returns 200 for an authenticated client, including an already invalid token. Later resource calls with that grant return 401.
- [x] `GET /v1/events` returns `items` of `event_id` (internal UUID), `name`, `event_date`, `media_count`, and `folders` for that account only.
- [x] `GET /v1/events/{event_id}/media` pages with `folder`, `added_since`, `cursor`, and `limit` (default 50, max 200). Each item includes `thumbnail_url` and `thumbnail_url_requires_auth`. `kind` may be `photo`, `video`, or `text_post`. `added_since` uses the asset add time.
- [x] A valid token missing `events.read` or `media.read` gets 403 on that route. An unknown event UUID for the account gets 404.
- [x] `source_url` requires the bearer token. `thumbnail_url` does not. The bytes themselves are stored in a later wave; a missing object returns 404 after the auth check.
- [x] No Authory product route is added. The product OpenAPI stays empty.

## Tests

`pnpm --filter @loopd/api test` against local Postgres. One test walks consent, the code exchange, the event list, a media page, refresh, and revoke.

## Owns

`apps/api`, `db/migrations`, `packages/domain`

## Depends on

Wave 0
