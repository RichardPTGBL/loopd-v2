# Loopd infrastructure (Wave 4.5)

Loopd **stack only** on Authory’s shared core. Do not re-create VNet, hosts, R2 buckets, or the zone WAF ruleset.

| Path | Role |
| --- | --- |
| `terraform/envs/staging/` | Staging root: remote state → Postgres + Loopd DNS |
| `terraform/modules/postgres/` | Azure Postgres Flexible Server on core `db_subnet_id` |
| `terraform/modules/dns/` | Cloudflare A records for Loopd web/API |
| `kamal/` | Deploy `loopd-web`, `loopd-api`, `loopd-worker` + Valkey accessory |

## Prerequisites

1. Authory shared core applied; contract in `docs/StartBrief/loopd-core-outputs-contract.md` and handoff under `docs/authory/`.
2. Read token for GitLab state `staging-core` (**RT-124**). Authoring works without it; `terraform plan` needs it.
3. Authory-issued R2 keys for the shared media bucket (prefix `loopd/accounts/…`) when co-hosting.

## Authoring vs apply

- **Author / review:** anytime (this tree).
- **Plan / apply:** after RT-124 + token. Set `TF_HTTP_*` / `TF_VAR_authory_core_state_*` in CI or locally — never commit.

```bash
cd infra/terraform/envs/staging
cp terraform.tfvars.example terraform.tfvars   # fill placeholders
terraform init
# After RT-124:
terraform plan
```

Kamal (after images are in the registry and hosts are reachable):

```bash
cd infra/kamal
# fill .env / secrets from secrets.example
kamal setup   # first time
kamal deploy
```

## Defaults (locked with Authory)

- Own **Valkey** (Kamal accessory), not core
- Postgres Flexible Server on core **`db_subnet_id`**
- No second Cloudflare WAF entry-point ruleset
- Media via signed/API URLs (not Authory CDN anonymous paths)
