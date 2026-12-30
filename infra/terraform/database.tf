# ==============================================================================
# Azure Database for PostgreSQL Flexible Server 16 con extensión pgvector (DOC-03)
# Aloja tanto tablas transaccionales (core-api) como clinical_rag_cases (ai-rag-api)
# ==============================================================================

resource "azurerm_postgresql_flexible_server" "biotwin" {
  name                          = "pg-${local.name_prefix}-${random_string.suffix.result}"
  resource_group_name           = azurerm_resource_group.biotwin.name
  location                      = azurerm_resource_group.biotwin.location
  version                       = "16"
  administrator_login           = var.postgres_admin_user
  administrator_password        = var.postgres_admin_password
  sku_name                      = var.postgres_sku_name
  storage_mb                    = 32768
  backup_retention_days         = 7
  geo_redundant_backup_enabled  = false
  public_network_access_enabled = true
  tags                          = local.common_tags
}

# Habilita la extensión vectorial pgvector permitida en Azure Flexible Server
resource "azurerm_postgresql_flexible_server_configuration" "pgvector" {
  name      = "azure.extensions"
  server_id = azurerm_postgresql_flexible_server.biotwin.id
  value     = "VECTOR"
}

resource "azurerm_postgresql_flexible_server_database" "biotwin" {
  name      = var.postgres_db_name
  server_id = azurerm_postgresql_flexible_server.biotwin.id
  charset   = "UTF8"
  collation = "en_US.utf8"
}

# Permite tráfico interno proveniente de Azure Container Apps y servicios Azure
resource "azurerm_postgresql_flexible_server_firewall_rule" "allow_azure_services" {
  name             = "AllowAzureServices"
  server_id        = azurerm_postgresql_flexible_server.biotwin.id
  start_ip_address = "0.0.0.0"
  end_ip_address   = "0.0.0.0"
}
