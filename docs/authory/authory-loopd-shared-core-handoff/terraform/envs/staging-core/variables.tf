variable "domain" {
  description = "Base domain in Cloudflare; only used for the media CDN hostname (staging-cdn.<domain>). App hostnames belong to each product stack."
  type        = string
}

variable "cloudflare_account_id" {
  type = string
}

variable "cloudflare_zone_id" {
  type = string
}

variable "ssh_public_key" {
  type = string
}

variable "ssh_allowed_cidrs" {
  description = "Ranges allowed to SSH to staging (admin network and the CI runner)."
  type        = list(string)
}

variable "app_server_count" {
  description = "One server runs everything in staging (09 section 2); raise to 2 to rehearse the production layout."
  type        = number
  default     = 1
}

variable "app_server_size" {
  description = "Staging and CI runner size from 09 section 2a."
  type        = string
  default     = "Standard_B2als_v2"
}

variable "enable_load_balancer" {
  description = "Off with one server; turn on with two (multi-node sync rehearsal, docs/runbooks/staging.md)."
  type        = bool
  default     = false
}

variable "lb_idle_timeout_minutes" {
  description = "LB idle timeout for long-lived sync WebSockets (4 to 100)."
  type        = number
  default     = 30
}
