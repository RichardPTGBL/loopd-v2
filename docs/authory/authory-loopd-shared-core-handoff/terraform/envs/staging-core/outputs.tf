# Stable names: docs/loopd/loopd-core-outputs-contract.md section 2. Do not rename without a contract change.
# No secrets here: Loopd reads this state with terraform_remote_state.

output "cloud_provider" {
  description = "Which provider module built the core (azure now; hetzner after the credits switch-over)."
  value       = "azure"
}

output "entry_ip" {
  description = "What DNS points at: the load balancer when enabled, else server 1."
  value       = module.azure.entry_ip
}

output "app_server_public_ips" {
  description = "Kamal hosts (STAGING_HOST_1, ...)."
  value       = module.azure.app_server_public_ips
}

output "app_server_private_ips" {
  value = module.azure.app_server_private_ips
}

output "app_subnet_cidr" {
  description = "NSG source for private print-engine / Valkey traffic and product allowlists."
  value       = module.azure.app_subnet_cidr
}

# Azure network identifiers (Hetzner core: location and network_id from modules/hetzner).
output "resource_group_name" {
  value = module.azure.resource_group_name
}

output "location" {
  value = module.azure.location
}

output "vnet_id" {
  value = module.azure.vnet_id
}

output "db_subnet_id" {
  description = "Subnet delegated to Postgres Flexible Server; each product stack places its own server here."
  value       = module.azure.db_subnet_id
}

output "r2_endpoint" {
  value = module.cloudflare.r2_endpoint
}

output "media_bucket" {
  value = module.cloudflare.media_bucket
}

output "media_cdn_hostname" {
  description = "R2 custom domain for the private media bucket. Anonymous GET for /system/elements/ and /system/fonts/ only (decision 93); system/bulk/ and other prefixes stay signed-URL."
  value       = module.cloudflare.media_cdn_hostname
}

output "waf_custom_rule_refs" {
  description = "refs on the zone http_request_firewall_custom entry point (media CDN gate first, then product rules)."
  value       = module.cloudflare.waf_custom_rule_refs
}

output "backups_bucket" {
  value = module.cloudflare.backups_bucket
}

output "media_lifecycle_notes" {
  description = "tmp/ expire vs system/ retain (P6a-05)."
  value       = module.cloudflare.media_lifecycle_notes
}

output "print_engine_port" {
  description = "Optional print-engine port; allowed from app_subnet_cidr only."
  value       = module.azure.print_engine_port
}
