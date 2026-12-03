# Shared core (S-392): network, lean app hosts, optional LB, baseline NSG, R2 buckets, zone TLS and
# the one zone WAF ruleset (S-399: media CDN gate + product rules passed in).
# Product-agnostic: no Postgres, no app hostnames/DNS. Authory applies this first; the Authory stack
# (envs/staging) and the Loopd stack consume the outputs. Contract: docs/loopd/loopd-core-outputs-contract.md.
terraform {
  required_version = ">= 1.9"

  # GitLab-managed state, name "staging-core" (see docs/runbooks/staging.md). Holds no secrets.
  backend "http" {}

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 5.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

# Credentials: az login (or ARM_* variables), ARM_SUBSCRIPTION_ID, CLOUDFLARE_API_TOKEN.
provider "azurerm" {
  features {}
}

provider "cloudflare" {}

locals {
  # Kept as authory-staging: resource names derive from it, so renaming would replace the live core.
  name_prefix = "authory-staging"
  tags        = { project = "authory", environment = "staging", managed_by = "terraform" }
}

module "azure" {
  source = "../../modules/azure"

  name_prefix          = local.name_prefix
  app_server_count     = var.app_server_count
  app_server_size      = var.app_server_size
  enable_load_balancer = var.enable_load_balancer
  ssh_public_key       = var.ssh_public_key
  ssh_allowed_cidrs    = var.ssh_allowed_cidrs

  lb_idle_timeout_minutes = var.lb_idle_timeout_minutes
  tags                    = local.tags
}

# Product WAF rules. The zone has one http_request_firewall_custom entry point, owned by the core
# module, so every product rule is added to this list (docs/runbooks/staging.md, "Zone WAF rules").
module "authory_waf_rules" {
  source = "../../modules/authory-waf-rules"

  # Same name as hostnames["api"] in envs/staging.
  api_hostname = "staging-api.${var.domain}"
}

locals {
  # Loopd (or another product) adds its rule objects here through an Authory MR; nothing yet.
  partner_waf_rules = []

  zone_waf_rules = concat(module.authory_waf_rules.custom_rules, local.partner_waf_rules)
}

module "cloudflare" {
  source = "../../modules/cloudflare-core"

  account_id         = var.cloudflare_account_id
  zone_id            = var.cloudflare_zone_id
  name_prefix        = local.name_prefix
  media_cdn_hostname = "staging-cdn.${var.domain}"

  extra_waf_custom_rules = local.zone_waf_rules
}
