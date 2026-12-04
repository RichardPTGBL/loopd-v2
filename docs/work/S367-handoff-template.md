# S-367 handoff template (Wave 5)

Fill staging column when Wave 4.5 is live. Local column is for Compose dry-run (`docs/work/S367-local-dry-run.md`).

| Deliverable | Local (preflight) | Staging (Wave 5) |
| --- | --- | --- |
| `LOOPD_API_URL` | `http://127.0.0.1:3001` | `https://apiv2.myloopd.com` |
| `LOOPD_OAUTH_CLIENT_ID` | `authory` | `authory-staging` |
| `LOOPD_OAUTH_CLIENT_SECRET` | `local-dev-secret` | Issued on staging. Gitignored `infra/kamal/.kamal/s367-staging-handoff.env`. Never commit |
| Registered Authory `redirect_uri` | `http://127.0.0.1:3000/imports/callback` | `https://staging.authory.app/imports/callback` |
| OpenAPI live | OAuth + `/v1/events` + media + thumbs on `main` | `GET /health-check` ok on the staging hostname. Events and media still need a seeded event |
| Smoke user | `sarah@example.com` / `Password1!` (via `pnpm seed:s367`) | Seed or recreate on staging |
| Sample event + media | Printed by `pnpm seed:s367` | Seed on staging after deploy |
| Confirm email verified | Seed marks verified | Required for sign-in (`requireEmailVerification`) |

## Authory env (their side)

```bash
LOOPD_API_URL=https://apiv2.myloopd.com
LOOPD_OAUTH_CLIENT_ID=authory-staging
LOOPD_OAUTH_CLIENT_SECRET=     # from the gitignored staging handoff file, not git
```

## Checklist before sending to Authory

- [x] Staging API `GET /health-check` → `ok`
- [x] OAuth client registered with Authory staging redirect URI only
- [ ] Smoke user can sign in on Loopd staging web
- [ ] Sample event lists under `/v1/events` with Bearer token
- [ ] `/v1/media/{id}/source` and `/thumbnail` return bytes
- [ ] Values delivered out of band (not committed)

## Blocked on

Smoke user, sample media, and out-of-band delivery to Authory. Staging URL and `authory-staging` client are registered.
