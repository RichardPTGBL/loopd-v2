variable "authory_core_state_address" {
  type        = string
  description = "GitLab Terraform state API URL for Authory staging-core (RT-124)."
  sensitive   = true
}

variable "authory_core_state_username" {
  type        = string
  description = "GitLab username or deploy token user for reading staging-core."
  sensitive   = true
}

variable "authory_core_state_password" {
  type        = string
  description = "GitLab personal/project/deploy token with state read on Authory core."
  sensitive   = true
}

variable "resource_group_name" {
  type        = string
  nullable    = true
  description = "RG for Loopd Flexible Server + private DNS. null = core resource_group_name."
  default     = null
}

variable "location" {
  type        = string
  nullable    = true
  description = "Azure region. null = core location."
  default     = null
}

variable "postgres_server_name" {
  type        = string
  description = "Globally unique Flexible Server name."
}

variable "postgres_private_dns_zone_name" {
  type        = string
  default     = "loopd-staging.private.postgres.database.azure.com"
}

variable "cloudflare_zone_id" {
  type        = string
  description = "Cloudflare zone for Loopd staging hostnames."
}

variable "web_hostname" {
  type        = string
  description = "DNS name for Loopd web (relative to zone or FQDN)."
}

variable "api_hostname" {
  type        = string
  description = "DNS name for Loopd API (relative to zone or FQDN)."
}

variable "dns_proxied" {
  type    = bool
  default = true
}
