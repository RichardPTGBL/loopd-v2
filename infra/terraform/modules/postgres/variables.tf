variable "name" {
  type        = string
  description = "Flexible Server name (globally unique within Azure)."
}

variable "resource_group_name" {
  type        = string
  description = "Resource group that owns the Loopd Flexible Server and private DNS zone."
}

variable "location" {
  type        = string
  description = "Azure region (match core)."
}

variable "delegated_subnet_id" {
  type        = string
  description = "Core output db_subnet_id (PostgreSQL Flexible Server delegation)."
}

variable "virtual_network_id" {
  type        = string
  description = "Core virtual network ID for private DNS zone link."
}

variable "private_dns_zone_name" {
  type        = string
  description = "Must end with .postgres.database.azure.com (Loopd-specific zone)."
  default     = "loopd-staging.private.postgres.database.azure.com"
}

variable "administrator_login" {
  type    = string
  default = "loopdadmin"
}

variable "database_name" {
  type    = string
  default = "loopd"
}

variable "postgres_version" {
  type    = string
  default = "16"
}

variable "sku_name" {
  type    = string
  default = "B_Standard_B1ms"
}

variable "storage_mb" {
  type    = number
  default = 32768
}

variable "availability_zone" {
  type    = string
  default = "1"
}
