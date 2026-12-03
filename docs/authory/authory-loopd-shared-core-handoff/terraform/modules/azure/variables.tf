variable "name_prefix" {
  description = "Prefix for every resource name, for example authory-staging."
  type        = string
}

variable "location" {
  description = "Azure region."
  type        = string
  default     = "uksouth"
}

variable "address_space" {
  description = "Virtual network address space."
  type        = list(string)
  default     = ["10.20.0.0/16"]
}

variable "app_subnet_cidr" {
  type    = string
  default = "10.20.1.0/24"
}

variable "db_subnet_cidr" {
  description = "Subnet delegated to Postgres Flexible Server."
  type        = string
  default     = "10.20.2.0/24"
}

variable "app_server_count" {
  description = "Number of app servers (lean layout: 2 in production, 1 in staging)."
  type        = number
  default     = 2
}

variable "app_server_size" {
  description = "VM size (09 section 2a: Standard_B2as_v2 for app servers, Standard_B2als_v2 for staging)."
  type        = string
  default     = "Standard_B2as_v2"
}

variable "os_disk_gb" {
  type    = number
  default = 64
}

variable "admin_username" {
  description = "SSH user that Kamal connects as."
  type        = string
  default     = "deploy"
}

variable "ssh_public_key" {
  description = "Public key authorised for admin_username."
  type        = string
}

variable "ssh_allowed_cidrs" {
  description = "Source ranges allowed to reach SSH (Richard's office or VPN, and the CI runner)."
  type        = list(string)
}

variable "web_allowed_cidrs" {
  description = "Source ranges allowed on ports 80 and 443. Default is open; restrict to Cloudflare ranges once the zone is proxied."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "print_engine_port" {
  description = "Optional print-engine (pdfChip) listen port. Reachable only from the app subnet (P4-07 / 03 print engine security). Undeployed by default until P4-03."
  type        = number
  default     = 8090

  validation {
    condition     = var.print_engine_port >= 1024 && var.print_engine_port <= 65535
    error_message = "print_engine_port must be between 1024 and 65535."
  }
}

variable "enable_load_balancer" {
  description = "Standard Load Balancer in front of the app servers (production lean layout). Off for single-server staging."
  type        = bool
  default     = true
}

variable "lb_idle_timeout_minutes" {
  description = "Idle timeout for LB TCP flows (4 to 100). The Azure default of 4 minutes would drop quiet sync WebSockets."
  type        = number
  default     = 30

  validation {
    condition     = var.lb_idle_timeout_minutes >= 4 && var.lb_idle_timeout_minutes <= 100
    error_message = "lb_idle_timeout_minutes must be between 4 and 100."
  }
}

variable "tags" {
  type    = map(string)
  default = {}
}
