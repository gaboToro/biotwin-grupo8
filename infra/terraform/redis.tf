# ==============================================================================
# Azure Cache for Redis Basic C0 (pasos diarios, rachas y caché del Gemelo — DOC-03)
# Controlado por var.enable_redis para optimizar créditos de Azure for Students
# ==============================================================================

resource "azurerm_redis_cache" "biotwin" {
  count = var.enable_redis ? 1 : 0

  name                 = "redis-${local.name_prefix}-${random_string.suffix.result}"
  location             = azurerm_resource_group.biotwin.location
  resource_group_name  = azurerm_resource_group.biotwin.name
  capacity             = 0
  family               = "C"
  sku_name             = "Basic"
  non_ssl_port_enabled = false
  minimum_tls_version  = "1.2"
  tags                 = local.common_tags
}
