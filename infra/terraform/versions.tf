# ==============================================================================
# BioTwin — Infraestructura como Código en Microsoft Azure (DOC-03 / ADR-05)
# Versiones fijadas de Terraform y proveedor AzureRM 4.x
# ==============================================================================

terraform {
  required_version = ">= 1.7.0, < 2.0.0"

  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.14"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

provider "azurerm" {
  # Evita que AzureRM v4 intente registrar ~60 providers por defecto en Azure for Students
  resource_provider_registrations = "none"

  features {
    resource_group {
      prevent_deletion_if_contains_resources = false
    }
  }
}
