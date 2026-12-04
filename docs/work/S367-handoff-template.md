# S-367 handoff template (Wave 5)

Fill staging column when Wave 4.5 is live. Local column is for Compose dry-run (`docs/work/S367-local-dry-run.md`).

| Deliverable | Local (preflight) | Staging (Wave 5) |
| --- | --- | --- |
| `LOOPD_API_URL` | `http://127.0.0.1:3001` | `https://apiv2.myloopd.com` |
| `LOOPD_OAUTH_CLIENT_ID` | `authory` | `authory-staging` |
| `LOOPD_OAUTH_CLIENT_SECRET` | `local-dev-secret` | Issued on staging. Gitignored `infra/kamal/.kamal/s367-staging-handoff.env`. Never commit |
| Registered Authory `redirect_uri` | `http://127.0.0.1:3000/imports/callback` | `https://staging.authory.app/imports/callback` |
| OpenAPI live | OAuth + `/v1/events` + media + thumbs on `main` | `GET /health-check` ok. Seeded event and photo return bytes |
| Smoke user | `sarah@example.com` / `Password1!` (via `pnpm seed:s367`) | Same login. Account `01a24178-c25a-7337-b0d6-27c886e4ffc6` |
| Sample event + media | Printed by `pnpm seed:s367` | Event `550e8400-e29b-41d4-a716-446655440000` (`wedding1`, Sarah & Tom wedding). Photo `44444444-4444-4444-8444-444444444444` |
| Confirm email verified | Seed marks verified | Required for sign-in (`requireEmailVerification`) |

## Authory env (their side)

```bash
LOOPD_API_URL=https://apiv2.myloopd.com
LOOPD_OAUTH_CLIENT_ID=authory-staging
LOOPD_OAUTH_CLIENT_SECRET=     # from the gitignored staging handoff file, not git
```

## Checklist

- [x] Staging API `GET /health-check` → `ok`
- [x] OAuth client registered with Authory staging redirect URI only
- [x] Smoke user can sign in on Loopd staging (`POST /auth/sign-in/password` returns a session)
- [x] Sample event lists under `/v1/events` with Bearer token
- [x] `/v1/media/{id}/source` and `/thumbnail` return bytes
- [x] Values delivered out of band on 4 Dec 2026 (not committed)

## Status

Authory S-367 testing against this staging client is in progress. Loopd’s Wave 5 handoff is delivered.
