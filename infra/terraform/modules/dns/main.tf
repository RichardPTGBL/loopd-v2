terraform {
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = ">= 5.0.0"
    }
  }
}

resource "cloudflare_dns_record" "web" {
  zone_id = var.zone_id
  name    = var.web_hostname
  type    = "A"
  content = var.entry_ip
  proxied = var.proxied
  ttl     = var.proxied ? 1 : var.ttl
  comment = "Loopd web → Authory core entry_ip"
}

resource "cloudflare_dns_record" "api" {
  zone_id = var.zone_id
  name    = var.api_hostname
  type    = "A"
  content = var.entry_ip
  proxied = var.proxied
  ttl     = var.proxied ? 1 : var.ttl
  comment = "Loopd API → Authory core entry_ip"
}
