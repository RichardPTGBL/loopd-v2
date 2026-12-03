# Loopd review — Authory shared core handoff (3 Dec 2026)

Reviewer: Loopd orchestrator. Source zip unpacked under `authory-loopd-shared-core-handoff/`. **No changes** made to Authory Terraform.

## Scope of this zip

| Included | Not included |
| --- | --- |
| Shared **core** root (`terraform/envs/staging-core`) | Authory **stack** root (`envs/staging` — Postgres, Authory DNS) |
| Modules: `azure`, `cloudflare-core`, `authory-waf-rules` (rule **data** only) | Kamal configs, Valkey TF, R2 API tokens |
| Normative contract + briefing + runbook excerpt | Live GitLab state / apply evidence |

Authory-specific *stack* Terraform was **not** in the zip. Only Authory WAF *rule data* fed into core was present. Core validation below stands alone; Authory stack is out of scope for this review.

---

## Core vs contract

Contract required outputs vs `staging-core/outputs.tf`:

| Contract output | Present | Notes |
| --- | --- | --- |
| `entry_ip` | Yes | |
| `app_server_public_ips` | Yes | Kamal SSH |
| `app_server_private_ips` | Yes | |
| `app_subnet_cidr` | Yes | |
| `resource_group_name` / `location` / `vnet_id` | Yes | Azure |
| `db_subnet_id` | Yes | Product Postgres Flexible Server subnet |
| `r2_endpoint` / `media_bucket` / `media_cdn_hostname` / `backups_bucket` | Yes | |
| `waf_custom_rule_refs` | Yes | S-399 |
| `cloud_provider` | Yes | `"azure"` |

Layering matches the agreed model: core has **no** Postgres, **no** app hostnames/DNS; `partner_waf_rules = []` hook for Loopd; single zone WAF ruleset owned by core.

---

## Verdict: is the core complete and correct?

**As source/design for Loopd to build against: yes — complete and correct.**

It matches `loopd-core-outputs-contract.md`, keeps product isolation (DB/DNS/Kamal out of core), and documents remote-state consumption and WAF rules correctly.

**As a live dependency Loopd can `plan` against today: not yet.**

Briefing/runbook note **RT-124**: live `staging-core` state split/apply and a Loopd **read** token may still be pending. Until Authory confirms the state address is readable, Loopd must not treat remote state as available.

---

## Questions — answered (Authory, 3 Dec 2026)

1. **State readiness** — Loopd can **design** against the contract/outputs now; first remote-state **plan** waits on **RT-124** + read token.
2. **Valkey** — **Yes.** Default: Loopd runs its **own** Valkey.
3. **R2 credentials** — When co-hosting the same media bucket: **Authory ops** (Cloudflare account that owns the bucket) issue an R2 API token/keys scoped as tightly as Cloudflare allows (bucket + preferably prefix). Loopd writes only under `loopd/accounts/{loopd_account_id}/events/…`. If Loopd uses a **separate** bucket, Loopd owns that bucket’s credentials — still no writes into Authory `accounts/…` prefixes.
4. **CDN vs Loopd media** — **Confirmed.** Authory media CDN WAF allows anonymous GET only for `/system/elements/` and `/system/fonts/`. Loopd event media uses signed / API-auth URLs.
5. **Postgres on `db_subnet_id`** — **Yes.** Intended design: each product places its own Flexible Server on the delegated subnet; Loopd gets a separate database/server, never Authory `core` schema.

---

## Optimum time to create the Loopd Terraform packages

| Activity | When |
| --- | --- |
| **Author** Loopd stack TF/Kamal in `loopdv2` `infra/` | **Now** — own Valkey; Postgres on `db_subnet_id`; remote_state stubs; Loopd DNS; Kamal `loopd-*`; R2 token from Authory ops when co-hosting |
| **First `terraform plan` against live core** | After **RT-124** + Loopd read token |
| **First `apply` + Kamal deploy** | After plan is clean; before Wave 5; may overlap late Wave 4 for Stripe HTTPS |
| **WAF / CDN** | No Loopd zone ruleset; partner WAF MR only if needed later |

**Recommendation:** start **authoring** the Loopd stack now; gate **plan/apply** on RT-124.
