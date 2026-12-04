output "web_hostname" {
  value = cloudflare_dns_record.web.name
}

output "api_hostname" {
  value = cloudflare_dns_record.api.name
}

output "web_record_id" {
  value = cloudflare_dns_record.web.id
}

output "api_record_id" {
  value = cloudflare_dns_record.api.id
}
