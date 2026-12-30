# ==============================================================================
# Recursos base: Resource Group, sufijo único, etiquetas y Log Analytics
# ==============================================================================

resource "random_string" "suffix" {
  length  = 5
  upper   = false
  special = false
}

locals {
  name_prefix = "${var.project_name}-${var.environment}"
  common_tags = {
    project     = "BioTwin"
    course      = "DispositivosMoviles-UCE"
    environment = var.environment
    managed_by  = "terraform"
    adr_ha_mode = var.min_replicas >= 2 ? "defense-ha" : "student-cost-saver"
  }
}

resource "azurerm_resource_group" "biotwin" {
  name     = "rg-${local.name_prefix}"
  location = var.location
  tags     = local.common_tags
}

resource "azurerm_log_analytics_workspace" "biotwin" {
  name                = "log-${local.name_prefix}-${random_string.suffix.result}"
  location            = azurerm_resource_group.biotwin.location
  resource_group_name = azurerm_resource_group.biotwin.name
  sku                 = "PerGB2018"
  retention_in_days   = 30
  tags                = local.common_tags
}
