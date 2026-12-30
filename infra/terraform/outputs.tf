# ==============================================================================
# Salidas no sensibles para integración con apps/mobile y GitHub Actions CD
# ==============================================================================

output "resource_group_name" {
  description = "Nombre del Resource Group creado en Azure."
  value       = azurerm_resource_group.biotwin.name
}

output "acr_login_server" {
  description = "Servidor del Azure Container Registry para push de imágenes Docker."
  value       = azurerm_container_registry.biotwin.login_server
}

output "postgres_fqdn" {
  description = "FQDN del servidor PostgreSQL 16 Flexible Server con pgvector habilitado."
  value       = azurerm_postgresql_flexible_server.biotwin.fqdn
}

output "redis_hostname" {
  description = "Hostname de Azure Cache for Redis (null si enable_redis = false)."
  value       = var.enable_redis ? azurerm_redis_cache.biotwin[0].hostname : null
}

output "core_api_public_url" {
  description = "URL pública HTTPS para configurar EXPO_PUBLIC_CORE_API_URL en apps/mobile."
  value       = "https://${azurerm_container_app.core_api.ingress[0].fqdn}/api"
}

output "ai_rag_internal_url" {
  description = "URL privada interna de ai-rag-api accesible únicamente dentro del entorno de Container Apps."
  value       = "https://${azurerm_container_app.ai_rag_api.ingress[0].fqdn}"
}

output "core_api_app_name" {
  description = "Nombre de la Azure Container App de core-api."
  value       = azurerm_container_app.core_api.name
}

output "ai_rag_app_name" {
  description = "Nombre de la Azure Container App de ai-rag-api."
  value       = azurerm_container_app.ai_rag_api.name
}
