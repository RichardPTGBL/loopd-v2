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
# export secrets from secrets.example (or kamal secrets)

kamal setup -c deploy.api.yml    # boots Valkey accessory + api
kamal setup -c deploy.web.yml
kamal setup -c deploy.worker.yml
```

Deploy after images exist in the registry (GitLab `build:*` jobs):

```bash
kamal deploy -c deploy.api.yml
kamal deploy -c deploy.web.yml
kamal deploy -c deploy.worker.yml
```

Hosts are Authory core VMs. Do not create a second zone WAF ruleset; Cloudflare DNS A records point at core `entry_ip`.
