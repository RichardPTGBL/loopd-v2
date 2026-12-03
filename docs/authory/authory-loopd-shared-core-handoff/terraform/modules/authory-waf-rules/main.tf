# Authory zone WAF rules (S-399). No resources: the shared core owns the one zone
# http_request_firewall_custom entry point (modules/cloudflare-core, extra_waf_custom_rules) and
# envs/staging-core passes this list in. Authory changes to its edge rules happen here.

terraform {
  required_version = ">= 1.9"
}

variable "api_hostname" {
  description = "Public api hostname (must match hostnames[\"api\"] in envs/staging). Empty skips the rule."
  type        = string
  default     = ""
}

locals {
  # S-180: public api host blocks /internal/* (worker uses Docker API_INTERNAL_URL)
  api_internal_rules = var.api_hostname == "" ? [] : [
    {
      ref         = "block_public_api_internal_paths"
      description = "S-180: deny /internal on public api hostname (worker uses private Docker URL)"
      expression  = "(http.host eq \"${var.api_hostname}\") and (starts_with(http.request.uri.path, \"/internal/\") or http.request.uri.path eq \"/internal\")"
      action      = "block"
      enabled     = true
    }
  ]
}

output "custom_rules" {
  value = local.api_internal_rules
}
