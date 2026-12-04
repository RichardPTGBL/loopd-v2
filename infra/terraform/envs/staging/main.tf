# Authory shared core — read-only. Do not manage core resources from this root.
data "terraform_remote_state" "authory_core" {
  backend = "http"

  config = {
    address  = var.authory_core_state_address
    username = var.authory_core_state_username
    password = var.authory_core_state_password
  }
}

locals {
  core = data.terraform_remote_state.authory_core.outputs
}

module "postgres" {
  source = "../../modules/postgres"

  name                  = var.postgres_server_name
  resource_group_name   = coalesce(var.resource_group_name, local.core.resource_group_name)
  location              = coalesce(var.location, local.core.location)
  delegated_subnet_id   = local.core.db_subnet_id
  virtual_network_id    = local.core.vnet_id
  private_dns_zone_name = var.postgres_private_dns_zone_name
}

module "dns" {
  source = "../../modules/dns"

  zone_id = var.cloudflare_zone_id
  # Core entry_ip is the shared load balancer. Loopd (and its Valkey accessory)
  # runs only on the first app server, so other backends answer 404. Point
  # Loopd hostnames at that server until every backend runs these routes.
  # Staging keeps these records DNS-only so Let's Encrypt HTTP-01 can reach the host.
  entry_ip     = local.core.app_server_public_ips[0]
  web_hostname = var.web_hostname
  api_hostname = var.api_hostname
  proxied      = var.dns_proxied
}
