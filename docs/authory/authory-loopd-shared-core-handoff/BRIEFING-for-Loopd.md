# Authory shared core — briefing for Loopd

**Date:** 3 Dec 2026  
**From:** Authory platform  
**Purpose:** Verify Authory’s shared Terraform core and start the **Loopd stack on top**. Do **not** author a second “mega-core.”

## Decision (locked)

| Layer | Owner | What you do |
| --- | --- | --- |
| **Shared core** | Authory | Already defined; Authory applies first. State name: `staging-core` |
| **Authory stack** | Authory | Postgres, Authory DNS — ignore for your stack |
| **Loopd stack** | **Loopd** | Your DB, `loopd-*` Kamal, Loopd hostnames/secrets, R2 prefix/IAM, CI |

Contract (normative): `docs/loopd-core-outputs-contract.md` in this zip (same as Authory `docs/loopd/loopd-core-outputs-contract.md` on `main`).

## What is in this zip

| Path | Contents |
| --- | --- |
| `BRIEFING-for-Loopd.md` | This file |
| `docs/` | Contract, handoff index, ops checklist, foundation § pointers, staging runbook excerpt |
| `terraform/envs/staging-core/` | Authory **shared core** Terraform root (read-only for you) |
| `terraform/modules/azure/` | Hosts / VNet module used by the core |
| `terraform/modules/cloudflare-core/` | R2, CDN hostname, zone WAF ruleset |
| `terraform/modules/authory-waf-rules/` | Authory WAF *rule data* fed into core (pattern for partner rules) |

You **consume outputs** via `terraform_remote_state`. You do **not** copy this tree into Loopd and `apply` it as your own core.

## How Loopd consumes the core

1. Authory grants a GitLab token that can **read** Terraform state **`staging-core` only** (not `staging` — that holds the Postgres admin password).
2. In Loopd `infra/`, remote-state:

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
```

3. Use stable output names (contract §2), including:

`entry_ip`, `app_server_public_ips`, `app_server_private_ips`, `app_subnet_cidr`,  
`resource_group_name`, `location`, `vnet_id`, `db_subnet_id`,  
`r2_endpoint`, `media_bucket`, `media_cdn_hostname`, `backups_bucket`,  
`waf_custom_rule_refs`, `cloud_provider`

4. Build **Loopd-only** resources: Loopd Postgres (own DB), Loopd DNS, Kamal `loopd-*`, secrets, object-store IAM limited to `loopd/accounts/{loopd_account_id}/events/…`.

## Zone WAF (important)

Cloudflare allows **one** `http_request_firewall_custom` ruleset per zone. **Authory core owns it** (media CDN path gate + product rules).

- Do **not** create a second ruleset in the Loopd stack.
- To add Loopd edge rules: open an **Authory** MR that appends objects to `local.partner_waf_rules` in Authory `envs/staging-core/main.tf` (see runbook “Zone WAF rules”). Authory reviews and applies.

## Object storage

Same R2 bucket is optional. Prefixes must not cross products:

```
accounts/{authory_account_id}/…
loopd/accounts/{loopd_account_id}/events/{event_id}/…
```

## Ops caveat

Live GitLab **state split / apply** of the core may still be pending Authory ops (**RT-124**). The **source** on Authory `main` (!445 / !446) is the contract to design against. Confirm with Authory that `staging-core` state is readable before your first remote-state plan.

## Product API (separate from this zip)

Live Connect (Authory **S-367**) still needs Loopd OpenAPI surface + credentials (`LOOPD_API_URL`, client id/secret, redirect URI, member sign-in, media bytes). That pack is under Authory `docs/loopd/` (`loopd-authory-api.openapi.yaml`, integration briefing) — not duplicated here unless you ask for a second zip.

## Verify checklist for Loopd

- [ ] Read `docs/loopd-core-outputs-contract.md`
- [ ] Skim `terraform/envs/staging-core/outputs.tf` — names match contract
- [ ] Plan Loopd stack with remote-state only (no re-apply of Authory core modules)
- [ ] No second Cloudflare WAF entry-point ruleset
- [ ] Separate Postgres database; R2 prefixes under `loopd/…`
- [ ] Ask Authory for `staging-core` state read token + project id

## Contact / source of truth

Authory repo: `https://gitlab.com/authoryv2/authory-platform`  
Paths on `main`: `docs/loopd/`, `infra/terraform/envs/staging-core/`
