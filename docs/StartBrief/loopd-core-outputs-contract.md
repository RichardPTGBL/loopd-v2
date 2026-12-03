# Shared core Terraform — outputs contract (Authory → Loopd)

**Decision (3 Dec 2026):** Authory owns the **shared core** Terraform and applies it first. Loopd does **not** author a second “full core.” Loopd’s Wave 4.5 / `infra/` consumes these outputs (remote state or documented values) and applies the **Loopd app stack** on top.

**Related:** [`loopd-authory-platform-foundation.md`](loopd-authory-platform-foundation.md) §7.7, [`loopd-ops-env-checklist.md`](loopd-ops-env-checklist.md), Authory WPs **S-392**, **S-399**.

---

## 1. Layers

| Layer | Owner | Contents |
| --- | --- | --- |
| **Shared core** | Authory (`infra/terraform`) | Network, lean app hosts, LB, baseline firewall/NSG, edge/R2, media CDN hostname, **one** zone `http_request_firewall_custom` ruleset (media CDN path gate + product rules passed in) |
| **Authory stack** | Authory | Authory Postgres, Authory hostnames/DNS, Authory Kamal + secrets (Authory WAF *rule data* is supplied into core; see §3a) |
| **Loopd stack** | Loopd (`infra/` in loopdv2) | Loopd DB, `loopd-*` Kamal, Loopd hostnames/secrets, `loopd/` prefix IAM, Loopd CI deploy |

Either product may sit on core alone. Core must not require Loopd to be present. Authory-only and Loopd-only resources stay out of core.

---

## 2. Required core outputs (Loopd consumes)

Stable names Authory will publish from the **core** (or staging env after S-392 split). Loopd may `terraform_remote_state` or copy from a handoff file — do not hard-code Authory private module paths.

| Output | Purpose |
| --- | --- |
| `entry_ip` | Public IP DNS / proxy points at (LB or first host) |
| `app_server_public_ips` | Kamal SSH targets |
| `app_server_private_ips` | Private routing / Valkey peers |
| `app_subnet_cidr` | NSG / private service allowlists |
| `resource_group_name` / `location` / `vnet_id` (Azure) — or Hetzner equivalents | Attach Loopd-only resources in the same network when needed |
| `r2_endpoint` | Shared object store API endpoint (when sharing bucket) |
| `media_bucket` | Optional shared bucket name |
| `media_cdn_hostname` | Optional CDN hostname for public/signed media |
| `backups_bucket` | Optional; Loopd may use a separate backups bucket |
| `waf_custom_rule_refs` | refs on the zone WAF entry point (media CDN gate first, then product rules) — **S-399** |

**Not core outputs (Authory stack):** `postgres_host`, Authory `hostnames` map (`web` / `api` / `sync`), Authory DB login. Loopd provisions its **own** Postgres database (or instance) in the Loopd stack.

**State:** Authory GitLab-managed HTTP backend; each env its own state name. Authory will document the **core** state address for Loopd remote state once S-392 lands. Secrets stay out of outputs (`TF_VAR_*` / Kamal only).

---

## 3. Share vs do-not-share (normative)

| Resource | Share? | Rule |
| --- | --- | --- |
| VMs / Docker network | **Yes** | Same lean hosts or Compose project |
| Edge / TLS account | **Yes** | Different **hostnames** → different origin services |
| Object-store **bucket** | Optional | Same bucket OK; prefixes never cross products |
| Valkey | Optional | Separate instance **or** shared with hard prefix `loopd:`; **no** shared BullMQ queue names |
| Postgres | **No** (schemas) | Separate database (or cluster); never Authory `core` schema |
| Kamal apps / CI | **No** | Independent pipelines |
| Auth / user tables | **No** | OAuth link only |

Storage prefixes (when sharing a bucket):

```
accounts/{authory_account_id}/…
loopd/accounts/{loopd_account_id}/events/{event_id}/…
```

### 3a. Zone WAF (S-399)

Cloudflare allows **one** `http_request_firewall_custom` ruleset per zone. Authory core owns it (media CDN path gate when the CDN hostname exists, then `extra_waf_custom_rules`).

- **Authory** product rules (e.g. S-180 `/internal` deny) are data modules passed into core at apply time.
- **Loopd** (or another partner) does **not** create a second ruleset. Add rule objects via an **Authory MR** on `local.partner_waf_rules` in `envs/staging-core` (see `docs/runbooks/staging.md` “Zone WAF rules”).
- Core apply creates the CDN custom domain only after/with the gate ruleset, so a core-only apply does not leave the private bucket open on that hostname.

---

## 4. Loopd stack obligations (after core)

1. Consume core outputs; do not re-create VNet/hosts/edge “core.”
2. Add Loopd DNS records (web + API + OAuth authorize host as designed).
3. Deploy `loopd-web` / `loopd-api` / optional `loopd-worker` via Kamal on the same hosts (or a dedicated role later).
4. Own Loopd DB, secrets, R2 IAM limited to `loopd/` prefixes (and read patterns Loopd needs for its CDN).
5. Hand Authory `LOOPD_API_URL`, client id/secret, registered redirect URI, and OpenAPI confirmation for **S-367** ([ops checklist §8](loopd-ops-env-checklist.md#8-handoff-to-authory-s-367)).
6. Any Loopd edge WAF need: Authory MR into `partner_waf_rules` — never a second zone entry-point ruleset.

---

## 5. Authory S-392 / S-399 acceptance (summary)

- Documented split: core vs Authory stack in `infra/terraform`.
- Core outputs match this contract (names stable).
- Staging still deploys Authory alone without Loopd.
- Handoff note for Loopd (state address + example `terraform_remote_state` block) in runbook or this file.

---

## Document control

| | |
| --- | --- |
| Created | 3 Dec 2026 |
| Owner | Authory orchestrator / infra |
| Consumers | Loopd Wave 4.5 / `infra/` |
