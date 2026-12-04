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
  description = "FQDN for Loopd web (Cloudflare provider v5 requires full name, e.g. app.myloopd.com)."
}

variable "api_hostname" {
  type        = string
  description = "FQDN for Loopd API (Cloudflare provider v5 requires full name, e.g. api.myloopd.com)."
}

variable "proxied" {
  type    = bool
  default = true
}

variable "ttl" {
  type    = number
  default = 300
}
