# S-367 local dry-run (Compose)

Authory can exercise the Loopd OpenAPI against localhost before staging. Loopd must be on current `main` (Better Auth + media routes).

## Prerequisites

1. Compose data plane: `docker compose up -d` (Postgres, Valkey, MinIO; ffmpeg optional for this dry-run).
2. Copy `.env.example` → `.env` (defaults below match).
3. Ensure MinIO bucket `loopd` exists (create once in the MinIO console at `http://127.0.0.1:9001` if uploads/seeds need S3).
4. API + web + worker on the host:

```bash
pnpm install
pnpm seed:s367
pnpm dev:api    # :3001
pnpm dev:web    # :3000
pnpm dev:worker # thumbnails if you upload new photos; seed already stores a thumb
```

## Local credentials (not staging)

| Item | Local value |
| --- | --- |
| `LOOPD_API_URL` | `http://127.0.0.1:3001` |
| `LOOPD_OAUTH_CLIENT_ID` | `authory` (from `.env` / seed) |
| `LOOPD_OAUTH_CLIENT_SECRET` | `local-dev-secret` |
| Redirect URI | `http://127.0.0.1:3000/imports/callback` (must match Authory callback; already seeded) |
| Smoke member | `sarah@example.com` / `Password1!` (email verified by seed) |
| Sample event UUID | printed by `pnpm seed:s367` |
| Sample photo id | printed by `pnpm seed:s367` |

## Path

1. **Sign in** at `http://127.0.0.1:3000/sign-in` as `sarah@example.com`.
2. **Authorize** (browser, with Loopd session cookie):

```text
GET http://127.0.0.1:3001/oauth/authorize?response_type=code&client_id=authory&redirect_uri=http%3A%2F%2F127.0.0.1%3A3000%2Fimports%2Fcallback&scope=events.read%20media.read&state=dry-run
```

Approve consent (`consent=1` or the consent HTML). Capture `code` from the redirect.
3. **Token** (Authory server style — client secret never in the browser):

```bash
curl -s -X POST http://127.0.0.1:3001/oauth/token \
  -H 'content-type: application/x-www-form-urlencoded' \
  -d 'grant_type=authorization_code&code=CODE&redirect_uri=http://127.0.0.1:3000/imports/callback&client_id=authory&client_secret=local-dev-secret'
```

4. **Events / media / bytes** with `Authorization: Bearer <access_token>`:

```bash
curl -s http://127.0.0.1:3001/v1/events -H "authorization: Bearer $TOKEN"
curl -s "http://127.0.0.1:3001/v1/events/$EVENT_UUID/media" -H "authorization: Bearer $TOKEN"
curl -s -o /tmp/source.bin -w "%{http_code}" \
  "http://127.0.0.1:3001/v1/media/$PHOTO_ID/source" -H "authorization: Bearer $TOKEN"
curl -s -o /tmp/thumb.jpg -w "%{http_code}" \
  "http://127.0.0.1:3001/v1/media/$PHOTO_ID/thumbnail"
```

Expect `200` and non-empty files. Thumbnail does not require auth; source does.

## Automated regression

```bash
pnpm --filter @loopd/api test
```

Includes OAuth grant flow and media byte fetch (not `not_stored`).

## What this does not prove

Public staging hostname, TLS, Kamal, or production secrets. Those are Waves 4.5 and 5 after Authory S-392 core.
