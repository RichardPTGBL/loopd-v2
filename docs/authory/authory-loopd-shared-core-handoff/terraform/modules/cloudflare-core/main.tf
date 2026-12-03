# Shared core (S-392, S-399): zone TLS mode, R2 buckets + lifecycle, optional media CDN custom domain
# and the zone WAF entry-point ruleset (media CDN path gate plus product rules passed in).
# Product-agnostic: no app hostnames, no DNS records. Product WAF rules arrive as data through
# extra_waf_custom_rules; the module never knows what they protect.

terraform {
  required_version = ">= 1.9"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

variable "account_id" {
  type = string
}

variable "zone_id" {
  description = "Zone of the domain; the domain itself is bought and added to Cloudflare by Richard."
  type        = string
}

variable "name_prefix" {
  description = "Prefix for bucket names, for example authory-staging."
  type        = string
}

variable "r2_location" {
  description = "R2 location hint: weur is Western Europe."
  type        = string
  default     = "weur"
}

variable "media_cdn_hostname" {
  description = "Custom domain for the media bucket (the CDN). Empty skips it."
  type        = string
  default     = ""
}

variable "extra_waf_custom_rules" {
  description = "Product rules appended after the media CDN gate in the one zone http_request_firewall_custom entry point (Authory S-180 api /internal deny, later Loopd). Cloudflare allows one ruleset per zone and phase, so every product rule goes through this list. Each ref must be unique."
  type = list(object({
    ref         = string
    description = string
    expression  = string
    action      = string
    enabled     = optional(bool, true)
  }))
  default = []
}

variable "tmp_prefix_days" {
  description = "Objects under tmp/ expire after this many days (05 section 9; replaces clearTempFolder, 01 section 5.1)."
  type        = number
  default     = 1
}

variable "dump_retention_days" {
  description = "Nightly database dumps are kept 30 days (09 section 2)."
  type        = number
  default     = 30
}

# Media-bucket key layout (05 §9 + api system-library/keys.ts). One private bucket;
# R2 custom domain is publicly reachable — the zone WAF ruleset in this module path-gates the CDN host
# (decision 93, S-399).
# Do not add a second public bucket.
#
#   accounts/{account_id}/…     account-owned; hard-delete sweeps this prefix only
#   tmp/{upload_id}/…           upload / transfer / render staging — lifecycle expire
#   print-archive/…             print PDFs (product retention, not this module)
#   templates/{template_id}/…   published templates
#   system/elements/{id}.{svg|webp}          anonymous CDN GET (decision 93)
#   system/elements/{id}/thumb_256.webp      anonymous CDN GET (decision 93)
#   system/fonts/{font_id}/v{version}.woff2  anonymous CDN GET (decision 93)
#   system/fonts/{font_id}/specimen.webp     anonymous CDN GET (decision 93)
#   system/bulk/{jobId}/…       bulk package (metadata.csv, blobs/…) — signed URL only
#   system/bulk/{jobId}/failures.csv         signed URL only
#
# NEVER add a delete_objects_transition for prefix "system/" (or any system/ sub-prefix).
# Masters, specimens, bulk packages and failure CSVs must not age off. Product retires
# rows; ops delete objects only with explicit admin intent (see runbook).

resource "cloudflare_zone_setting" "ssl" {
  zone_id    = var.zone_id
  setting_id = "ssl"
  value      = "strict"
}

resource "cloudflare_r2_bucket" "media" {
  account_id = var.account_id
  name       = "${var.name_prefix}-media"
  location   = var.r2_location
}

# Lifecycle: expire tmp/ only. Absence of a system/ expire rule is intentional (retain forever
# at the bucket layer). Bulk packages live under system/bulk/ — not tmp/; there is no
# system/bulk/…/tmp staging prefix in product keys (P6a-01 keys.ts). Client upload staging
# for bulk (or any upload) uses tmp/ and is covered by expire-temp.
resource "cloudflare_r2_bucket_lifecycle" "media" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.media.name

  rules = [
    {
      id      = "expire-temp"
      enabled = true
      conditions = {
        prefix = "tmp/"
      }
      delete_objects_transition = {
        condition = {
          type    = "Age"
          max_age = var.tmp_prefix_days * 86400
        }
      }
      # Incomplete multipart under tmp/ should not linger past the same window.
      abort_multipart_uploads_transition = {
        condition = {
          type    = "Age"
          max_age = var.tmp_prefix_days * 86400
        }
      }
    },
  ]
}

# Zone entry-point for http_request_firewall_custom. Cloudflare allows one zone ruleset for this
# phase and Terraform owns the full `rules` list, so this is the only place that may declare it.
# Never create a second one (other stack, other state): it collides. Product rules are appended
# through extra_waf_custom_rules. Docs:
# https://developers.cloudflare.com/terraform/additional-configurations/waf-custom-rules/
#
# decision 93: media CDN host allows /system/elements + /system/fonts only. It is created with the
# CDN custom domain (the domain depends on this ruleset), so no apply leaves the host ungated.
locals {
  media_cdn_waf_rules = var.media_cdn_hostname == "" ? [] : [
    {
      ref         = "block_media_cdn_non_system_library"
      description = "Block media CDN paths outside system/elements and system/fonts"
      expression  = "(http.host eq \"${var.media_cdn_hostname}\") and not starts_with(http.request.uri.path, \"/system/elements/\") and not starts_with(http.request.uri.path, \"/system/fonts/\")"
      action      = "block"
      enabled     = true
    }
  ]

  waf_custom_rules = concat(local.media_cdn_waf_rules, var.extra_waf_custom_rules)
}

# Resource address + `name` kept from INF-system-cdn / S-392 (renaming the zone entry-point ruleset
# can force a destructive replace). Moves from the Authory state: docs/runbooks/staging.md.
resource "cloudflare_ruleset" "media_cdn_system_library" {
  count       = length(local.waf_custom_rules) > 0 ? 1 : 0
  zone_id     = var.zone_id
  name        = "Media CDN system library path gate"
  description = "decision 93 media CDN path gate + product zone WAF rules"
  kind        = "zone"
  phase       = "http_request_firewall_custom"
  rules       = local.waf_custom_rules

  lifecycle {
    precondition {
      condition     = length(distinct([for r in local.waf_custom_rules : r.ref])) == length(local.waf_custom_rules)
      error_message = "waf rule refs must be unique across the media CDN gate and extra_waf_custom_rules."
    }
  }
}

resource "cloudflare_r2_custom_domain" "media" {
  count       = var.media_cdn_hostname == "" ? 0 : 1
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.media.name
  domain      = var.media_cdn_hostname
  zone_id     = var.zone_id
  enabled     = true
  min_tls     = "1.2"

  depends_on = [cloudflare_ruleset.media_cdn_system_library]
}

resource "cloudflare_r2_bucket" "backups" {
  account_id = var.account_id
  name       = "${var.name_prefix}-backups"
  location   = var.r2_location
}

resource "cloudflare_r2_bucket_lifecycle" "backups" {
  account_id  = var.account_id
  bucket_name = cloudflare_r2_bucket.backups.name

  rules = [{
    id      = "expire-dumps"
    enabled = true
    conditions = {
      prefix = "db-dumps/"
    }
    delete_objects_transition = {
      condition = {
        type    = "Age"
        max_age = var.dump_retention_days * 86400
      }
    }
  }]
}

output "media_bucket" {
  value = cloudflare_r2_bucket.media.name
}

output "backups_bucket" {
  value = cloudflare_r2_bucket.backups.name
}

output "r2_endpoint" {
  description = "S3 endpoint for S3_ENDPOINT."
  value       = "https://${var.account_id}.r2.cloudflarestorage.com"
}

output "media_cdn_hostname" {
  description = "Custom domain on the private media bucket (empty if unset). Anonymous GET only for /system/elements/ and /system/fonts/ (decision 93); other paths including system/bulk/ need signed URLs."
  value       = var.media_cdn_hostname
}

output "waf_custom_rule_refs" {
  description = "refs on the zone http_request_firewall_custom entry point, in evaluation order."
  value       = [for r in local.waf_custom_rules : r.ref]
}

output "media_lifecycle_notes" {
  description = "Ops reminder: which prefixes expire vs retain (P6a-05)."
  value = {
    expire_prefix = "tmp/"
    expire_days   = var.tmp_prefix_days
    retain_forever = [
      "system/",
      "system/elements/",
      "system/fonts/",
      "system/bulk/",
      "accounts/",
      "print-archive/",
      "templates/",
    ]
    account_delete_prefix_only = "accounts/{account_id}/"
    never_sweep                = "system/"
  }
}
