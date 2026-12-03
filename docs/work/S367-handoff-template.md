# S-367 handoff template (Wave 5)

Fill staging column when Wave 4.5 is live. Local column is for Compose dry-run (`docs/work/S367-local-dry-run.md`).

| Deliverable | Local (preflight) | Staging (Wave 5) |
| --- | --- | --- |
| `LOOPD_API_URL` | `http://127.0.0.1:3001` | TBD after Kamal |
| `LOOPD_OAUTH_CLIENT_ID` | `authory` | TBD (issue new or promote) |
| `LOOPD_OAUTH_CLIENT_SECRET` | `local-dev-secret` | TBD (secret store; never git) |
| Registered Authory `redirect_uri` | `http://127.0.0.1:3000/imports/callback` | Authory staging callback URL |
| OpenAPI live | OAuth + `/v1/events` + media + thumbs on `main` | Same on staging hostname |
| Smoke user | `sarah@example.com` / `Password1!` (via `pnpm seed:s367`) | Seed or recreate on staging |
| Sample event + media | Printed by `pnpm seed:s367` | Seed on staging after deploy |
| Confirm email verified | Seed marks verified | Required for sign-in (`requireEmailVerification`) |

## Authory env (their side)

```bash
LOOPD_API_URL=                 # staging URL from Wave 5
LOOPD_OAUTH_CLIENT_ID=
LOOPD_OAUTH_CLIENT_SECRET=
```

## Checklist before sending to Authory

- [ ] Staging API `GET /health-check` → `ok`
- [ ] OAuth client registered with Authory staging redirect URI only
- [ ] Smoke user can sign in on Loopd staging web
- [ ] Sample event lists under `/v1/events` with Bearer token
- [ ] `/v1/media/{id}/source` and `/thumbnail` return bytes
- [ ] Values delivered out of band (not committed)

## Blocked on

Authory S-392 shared core → Loopd Wave 4.5 → this handoff (Wave 5).
