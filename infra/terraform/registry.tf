# ==============================================================================
# Azure Container Registry (ACR) para almacenar imágenes Docker de core-api y ai-rag-api
# ==============================================================================

resource "azurerm_container_registry" "biotwin" {
  name                = "${var.project_name}${var.environment}${random_string.suffix.result}"
  resource_group_name = azurerm_resource_group.biotwin.name
  location            = azurerm_resource_group.biotwin.location
  sku                 = "Basic"
  admin_enabled       = true
  tags                = local.common_tags
}
