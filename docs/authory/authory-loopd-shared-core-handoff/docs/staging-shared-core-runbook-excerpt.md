# Excerpt from Authory docs/runbooks/staging.md

## Shared core and Authory stack (S-392)

Terraform is two roots with two states. Authory applies the core first; Loopd (and any later product) builds on its outputs instead of authoring a second core. Contract: `docs/loopd/loopd-core-outputs-contract.md`.

| Layer | Root / state | Owns | Does not own |
| --- | --- | --- | --- |
| **Shared core** | `envs/staging-core`, state `staging-core` | resource group, VNet, app and db subnets, baseline NSG, app servers, optional LB, zone TLS mode, R2 media and backups buckets, media CDN domain, zone WAF ruleset (media CDN gate + product rule list) | Postgres, app hostnames/DNS, any Loopd resource |
| **Authory stack** | `envs/staging`, state `staging` | Authory Postgres, `staging` / `staging-api` / `staging-sync` DNS, preview wildcard | network, hosts, buckets, WAF ruleset |
| **Loopd stack** | Loopd repo | Loopd Postgres, Loopd DNS, Loopd Kamal and secrets | everything in the core |

Staging deploys Authory alone: the core needs no Loopd, and the Authory stack only reads core outputs. The core state holds no secrets (the Postgres password stays in the Authory state), so granting Loopd read access to it does not expose Authory secrets. `envs/staging` re-exports the core outputs under the same names, so `terraform output -raw entry_ip` and the Kamal variables below work unchanged from `envs/staging`.

Resource names keep the `authory-staging` prefix in the core; renaming would replace the live hosts and buckets.

The core's db subnet is delegated to Postgres Flexible Server. Each product stack places its own server on it (`db_subnet_id` output); a product that wants isolation can add a subnet in its own stack in the same VNet (`resource_group_name`, `vnet_id`).

The zone has one `http_request_firewall_custom` entry-point ruleset and the **core** owns it (S-399; see "Zone WAF rules" below).

### Zone WAF rules (S-399)

Cloudflare allows one `http_request_firewall_custom` entry point per zone and Terraform owns its whole `rules` list, so one state owns it: the core (`cloudflare_ruleset.media_cdn_system_library` in `modules/cloudflare-core`, state `staging-core`). Order is fixed: media CDN gate first, then the product rules from `extra_waf_custom_rules`. Rule `ref`s must be unique (a precondition fails the plan otherwise). Never declare another ruleset on this phase in any stack or repo: it collides, and a one-rule replacement drops the others.

| Rule | Source |
| --- | --- |
| `block_media_cdn_non_system_library` (decision 93) | `modules/cloudflare-core`, created whenever `media_cdn_hostname` is set; the CDN custom domain `depends_on` the ruleset, so the gate lands before or with the host |
| `block_public_api_internal_paths` (S-180) | `modules/authory-waf-rules`, wired in `envs/staging-core/main.tf` (`zone_waf_rules`) |
| Loopd rules | not yet; see below |

**Exposure window.** A core apply creates the CDN host and its path gate together, so a core-only or between-apply window never has an ungated CDN host. What remains until the Authory stack is applied: the api hostname has no DNS record yet (S-180 deny has nothing to protect). If the S-392 split is applied but the S-399 core apply is not, the old ruleset still sits in the Authory state and keeps gating.

**Adding Loopd (or any product) WAF rules** (closes S-396). Loopd does not create a ruleset or apply WAF Terraform to this zone. Loopd opens an MR on this repo that adds its rule objects (`ref`, `description`, `expression`, `action`, optional `enabled`; host-scoped expressions, `ref`s prefixed `loopd_`) to `local.partner_waf_rules` in `envs/staging-core/main.tf`, or a rule module like `modules/authory-waf-rules` feeding that list. Authory reviews and applies the core (Richard OK, terraform deny-list). The plan must show only an in-place `rules` update on the existing ruleset, never a create or replace. Loopd's own stack needs no Cloudflare WAF resource. Do not add Loopd resources to the core for this.

**Moving the ruleset into the core state (existing staging).** The one-time split below moves it with the other core resources. If the S-392 split was already applied, the ruleset is still in the `staging` state: before applying either root, move it (same scratch-dir method as the split, `module.cloudflare_authory.cloudflare_ruleset.media_cdn_system_library[0]` to `module.cloudflare.cloudflare_ruleset.media_cdn_system_library[0]`). `envs/staging` carries a `removed` block with `destroy = false`, so an Authory apply that still holds it only forgets it and never deletes the live gate; in that case `terraform import` it into the core (`cloudflare_ruleset.media_cdn_system_library[0]`, id `zones/<zone_id>/<ruleset_id>`) before the core plan. Verify the core plan shows the ruleset unchanged (or a description-only in-place update).

### State addresses and apply order

GitLab project id: `glab api projects/authoryv2%2Fauthory-platform --jq .id`.

| State | Address |
| --- | --- |
| core | `https://gitlab.com/api/v4/projects/<ID>/terraform/state/staging-core` |
| Authory stack | `https://gitlab.com/api/v4/projects/<ID>/terraform/state/staging` |
| budget | `https://gitlab.com/api/v4/projects/<ID>/terraform/state/azure-account` |

Order: `envs/staging-core` apply, then `envs/staging` apply. Servers, LB, SSH allow-list and R2 inputs are in `envs/staging-core/terraform.tfvars`; Postgres, domain and preview DNS in `envs/staging/terraform.tfvars` (which also needs `core_state_address`). The Authory stack reads the core with the same `TF_HTTP_USERNAME` / `TF_HTTP_PASSWORD` (same GitLab project; verified that the data source falls back to these variables).

### Loopd consumption (handoff)

Loopd needs read access to the `staging-core` state in the Authory project: a token with access to that project's Terraform state (Authory grants it; not the `staging` state, which holds the Postgres admin password). Example in the Loopd stack:

```hcl
data "terraform_remote_state" "authory_core" {
  backend = "http"
  config = {
    address  = "https://gitlab.com/api/v4/projects/<AUTHORY_PROJECT_ID>/terraform/state/staging-core"
    username = var.authory_core_state_username
    password = var.authory_core_state_token
  }
}

locals {
  core = data.terraform_remote_state.authory_core.outputs
}
# local.core.entry_ip, local.core.app_server_public_ips, local.core.app_server_private_ips,
# local.core.app_subnet_cidr, local.core.resource_group_name, local.core.location,
# local.core.vnet_id, local.core.r2_endpoint, local.core.media_bucket,
# local.core.media_cdn_hostname, local.core.backups_bucket
```

Pass the credentials as `TF_VAR_*` CI variables; never commit them. Output names are the contract; Azure network ids become `network_id` / `location` after a Hetzner core (the core publishes `cloud_provider` so consumers can branch).

### One-time state split (existing staging)

Staging was applied as a single state before S-392. Move the shared resources into the new `staging-core` state with zero resource changes. Needs Richard's OK (live state) and no agent apply. The pulled files hold the Postgres password, so keep them off shared disks and delete them afterwards. `state mv -state=...` must run in a directory with no `backend` block (a scratch dir), or Terraform demands backend initialisation (checked on a synthetic state file).

```bash
ID=<project id>; U=https://gitlab.com/api/v4/projects/$ID/terraform/state
setstate() { B=$U/$1; export TF_HTTP_ADDRESS=$B TF_HTTP_LOCK_ADDRESS=$B/lock TF_HTTP_UNLOCK_ADDRESS=$B/lock TF_HTTP_LOCK_METHOD=POST TF_HTTP_UNLOCK_METHOD=DELETE; }
T=infra/terraform/envs   # run from the repo root of the S-392 tip

# 1. Pull and back up the current state
setstate staging; (cd $T/staging && terraform init -reconfigure && terraform state pull) > /tmp/staging.tfstate
cp /tmp/staging.tfstate /tmp/staging.pre-split.tfstate

# 2. Move network/hosts and the core Cloudflare resources into a new core state file (scratch dir, no backend)
mkdir -p /tmp/split && cd /tmp/split
terraform state mv -state=/tmp/staging.tfstate -state-out=/tmp/core.tfstate module.azure module.azure
for r in cloudflare_zone_setting.ssl cloudflare_r2_bucket.media cloudflare_r2_bucket_lifecycle.media \
         'cloudflare_r2_custom_domain.media[0]' cloudflare_r2_bucket.backups cloudflare_r2_bucket_lifecycle.backups \
         'cloudflare_ruleset.media_cdn_system_library[0]'; do
  terraform state mv -state=/tmp/staging.tfstate -state-out=/tmp/core.tfstate "module.cloudflare.$r" "module.cloudflare.$r"
done
cd - >/dev/null

# 3. Push both states (core first)
setstate staging-core; (cd $T/staging-core && terraform init -reconfigure && terraform state push /tmp/core.tfstate)
setstate staging;      (cd $T/staging && terraform init -reconfigure && terraform state push /tmp/staging.tfstate)

# 4. Verify: no creates or destroys (moved blocks rename the DNS addresses in place; the WAF ruleset moves to the core state in step 2)
setstate staging-core; (cd $T/staging-core && terraform init -reconfigure && terraform plan && terraform apply)  # publishes the outputs
setstate staging;      (cd $T/staging && terraform init -reconfigure && terraform plan)                           # expect: DNS moves only
rm /tmp/staging*.tfstate /tmp/core.tfstate
```

If a plan shows any create/destroy, stop and restore from `/tmp/staging.pre-split.tfstate` with `terraform state push -force`. A fresh environment skips all this: apply the core, then the Authory stack. Not yet exercised against the live state; the first run is the verification.
