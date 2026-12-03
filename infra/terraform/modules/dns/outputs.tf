output "web_hostname" {
  value = cloudflare_record.web.hostname
}

output "api_hostname" {
  value = cloudflare_record.api.hostname
}

output "web_record_id" {
  value = cloudflare_record.web.id
}

output "api_record_id" {
  value = cloudflare_record.api.id
}
