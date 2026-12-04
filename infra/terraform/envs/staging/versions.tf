terraform {
  required_version = ">= 1.6.0"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = ">= 4.0.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = ">= 5.0.0"
    }
    random = {
      source  = "hashicorp/random"
      version = ">= 3.6.0"
    }
  }

  # GitLab HTTP backend — configure via TF_HTTP_* env (never commit tokens).
  # State project/path is Loopd's; Authory core is consumed via remote_state below.
  backend "http" {}
}

provider "azurerm" {
  features {}
}

provider "cloudflare" {
  # CLOUDFLARE_API_TOKEN via env
}
