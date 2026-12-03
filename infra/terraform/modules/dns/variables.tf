variable "zone_id" {
  type        = string
  description = "Cloudflare zone ID for Loopd hostnames."
}

variable "entry_ip" {
  type        = string
  description = "Core LB / entry public IP (Authory core output entry_ip)."
}

variable "web_hostname" {
  type        = string
  description = "Relative or FQDN record name for Loopd web (e.g. app.staging.loopd)."
}

variable "api_hostname" {
  type        = string
  description = "Relative or FQDN record name for Loopd API (e.g. api.staging.loopd)."
}

variable "proxied" {
  type    = bool
  default = true
}

variable "ttl" {
  type    = number
  default = 300
}
