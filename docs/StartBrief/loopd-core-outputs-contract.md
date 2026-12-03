# Loopd ← Authory shared core outputs contract

**Status:** Placeholder until Authory publishes the normative copy from the handoff pack (Authory work **S-392**).

**Owner:** Authory platform / ops applies shared core Terraform and defines these outputs. Loopd consumes them in Wave **4.5**; Loopd does not implement the shared mega-core.

## Intent

Authory’s shared core provisions the base platform that can run Authory, Loopd, or both. Loopd’s Terraform root module reads this contract (via remote state / published outputs) and installs only Loopd-specific resources: database, Kamal roles, hostnames, object-store prefix/IAM, CI secrets wiring.

## Required before Loopd 4.5 apply

Replace this file with Authory’s published contract, or paste the outputs table below when Authory shares it. Until then, Loopd must not invent core resources that belong in S-392.

| Output / address | Purpose for Loopd stack |
| --- | --- |
| Remote state backend / address | Data source for Loopd root module |
| Network / host join points | Place `loopd-*` containers on core hosts |
| DNS / TLS hooks | Loopd web + API hostnames |
| Object store bucket (+ how Loopd gets prefix credentials) | `loopd/accounts/…` only |
| Valkey endpoint (+ isolation rules) | Hard `loopd:` prefix if shared |
| Secret-store wiring | Loopd Kamal secrets, not Authory’s |

## Related

- Authory: S-392 (shared core), S-367 (Connect consumer)
- Loopd: `docs/work/W4.5-standalone-infra.md`, `docs/work/dependencies.yaml` wave 5 handoff
- Ops: `docs/StartBrief/loopd-ops-env-checklist.md`
