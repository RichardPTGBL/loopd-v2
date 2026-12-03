output "resource_group_name" {
  value = azurerm_resource_group.this.name
}

output "location" {
  value = azurerm_resource_group.this.location
}

output "vnet_id" {
  value = azurerm_virtual_network.this.id
}

output "db_subnet_id" {
  value = azurerm_subnet.db.id
}

output "app_server_public_ips" {
  description = "SSH targets for Kamal."
  value       = azurerm_public_ip.app[*].ip_address
}

output "app_server_private_ips" {
  value = azurerm_network_interface.app[*].private_ip_address
}

output "entry_ip" {
  description = "Address that DNS points at: the load balancer, or the first server when there is none."
  value       = var.enable_load_balancer ? azurerm_public_ip.lb[0].ip_address : azurerm_public_ip.app[0].ip_address
}

output "app_subnet_cidr" {
  description = "App subnet CIDR (NSG source for private render / print-engine traffic)."
  value       = var.app_subnet_cidr
}

output "print_engine_port" {
  description = "Optional print-engine listen port (NSG allows this from app_subnet_cidr only)."
  value       = var.print_engine_port
}
