# Kamal — Loopd apps

Three services, three configs (different images). Own Valkey accessory lives under `deploy.api.yml`.

| Config | Service | Proxy |
| --- | --- | --- |
| `deploy.web.yml` | `loopd-web` | `LOOPD_WEB_HOSTNAME` → :3000 |
| `deploy.api.yml` | `loopd-api` | `LOOPD_API_HOSTNAME` → :3001 `/health-check` |
| `deploy.worker.yml` | `loopd-worker` | none |

## Setup

```bash
cp .env.example .env
# fill LOOPD_HOST_1 from core app_server_public_ips, hostnames from DNS module
# export secrets from secrets.example (or .kamal/secrets)
# Kamal 2: deploy.*.yml loads .env via Dotenv for ERB ENV.fetch

kamal setup -c deploy.api.yml    # boots Valkey accessory + api
kamal setup -c deploy.web.yml
kamal setup -c deploy.worker.yml
```

### Build context on `/Volumes/...` (macOS AppleDouble)

Docker buildx fails with `failed to xattr …/._*` when the repo lives on some external volumes. Sync a clean tree to local disk first:

```bash
export COPYFILE_DISABLE=1
export LOOPD_BUILD_CONTEXT=/tmp/loopd-v2-context
rm -rf "$LOOPD_BUILD_CONTEXT"
rsync -a --delete \
  --exclude '._*' --exclude '.git/' --exclude 'node_modules/' \
  --exclude '.next/' --exclude '.turbo/' --exclude '.terraform/' \
  --exclude 'infra/kamal/.kamal/' --exclude 'infra/kamal/.env' \
  /Volumes/Data/Projects/loopd-v2/ "$LOOPD_BUILD_CONTEXT/"
```

Web/worker build locally on amd64 hosts (WSL, Linux). On Apple Silicon set `LOOPD_REMOTE_BUILDER=ssh://loopd-staging-builder` in `.env` to avoid QEMU Next.js segfaults; that alias is a per-machine `~/.ssh/config` entry, not in git.

Deploy after images exist in the registry (GitLab `build:*` jobs):

```bash
kamal deploy -c deploy.api.yml
kamal deploy -c deploy.web.yml
kamal deploy -c deploy.worker.yml
```

Hosts are Authory core VMs. Do not create a second zone WAF ruleset.

Loopd DNS A records are **DNS-only** (`dns_proxied = false`) and target `app_server_public_ips[0]` (`LOOPD_HOST_1`), not core `entry_ip`. The shared load balancer also sends traffic to backends that do not run Loopd, and the Valkey accessory is only on the first app server. Grey-cloud also lets kamal-proxy complete Let's Encrypt HTTP-01 on that host (`proxy.ssl: true`). Do not switch the whole `myloopd.com` zone to Flexible; Authory-style origin certificates need a Cloudflare token with SSL edit, which the current token does not have. `forward_headers: true` so the apps still see `X-Forwarded-Proto` when a proxy is in front.

## SSH (staging)

- User: **`deploy`** (not `root`) — e.g. `deploy@20.162.220.131` (`LOOPD_HOST_1` / core `app_server_public_ips[0]`)
- Key: `~/.ssh/loopd-staging-ed25519` (`IdentitiesOnly=yes`)
- NSG: client IP must be in Authory core `ssh_allowed_cidrs`
