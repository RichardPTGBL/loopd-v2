output "core_entry_ip" {
  value = local.core.entry_ip
}

output "core_db_subnet_id" {
  value = local.core.db_subnet_id
}

output "postgres_fqdn" {
  value = module.postgres.server_fqdn
}

output "postgres_database_name" {
  value = module.postgres.database_name
}

output "postgres_administrator_login" {
  value = module.postgres.administrator_login
}

output "postgres_connection_uri" {
  value     = module.postgres.connection_uri
  sensitive = true
}

output "web_hostname" {
  value = module.dns.web_hostname
}

output "api_hostname" {
  value = module.dns.api_hostname
}

output "app_server_public_ips" {
  description = "Kamal SSH targets from Authory core."
  value       = local.core.app_server_public_ips
}

output "app_server_private_ips" {
  value = local.core.app_server_private_ips
}

output "r2_endpoint" {
  value = local.core.r2_endpoint
}

output "media_bucket" {
  value = local.core.media_bucket
}
