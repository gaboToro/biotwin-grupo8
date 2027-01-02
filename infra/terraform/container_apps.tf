# ==============================================================================
# Azure Container Apps Environment + 2 Microservicios (ADR-01 / ADR-05 / ADR-07)
# - ai-rag-api: ingreso INTERNO PRIVADO (external_enabled = false, 0 PII)
# - core-api: ingreso EXTERNO HTTPS automático para apps/mobile
# ==============================================================================

locals {
  database_url = format(
    "postgresql://%s:%s@%s:5432/%s?sslmode=require",
    urlencode(var.postgres_admin_user),
    urlencode(var.postgres_admin_password),
    azurerm_postgresql_flexible_server.biotwin.fqdn,
    var.postgres_db_name,
  )

  redis_url = var.enable_redis ? format(
    "rediss://:%s@%s:%d",
    urlencode(azurerm_redis_cache.biotwin[0].primary_access_key),
    azurerm_redis_cache.biotwin[0].hostname,
    azurerm_redis_cache.biotwin[0].ssl_port,
  ) : "redis://localhost:6379"
}

resource "azurerm_container_app_environment" "biotwin" {
  name                       = "cae-${local.name_prefix}"
  location                   = azurerm_resource_group.biotwin.location
  resource_group_name        = azurerm_resource_group.biotwin.name
  log_analytics_workspace_id = azurerm_log_analytics_workspace.biotwin.id
  tags                       = local.common_tags
}

# Microservicio 2 (Privado): Python 3.12 + FastAPI + OCR + Predictor + RAG pgvector
resource "azurerm_container_app" "ai_rag_api" {
  name                         = "ca-${local.name_prefix}-ai-rag"
  container_app_environment_id = azurerm_container_app_environment.biotwin.id
  resource_group_name          = azurerm_resource_group.biotwin.name
  revision_mode                = "Single"
  tags                         = local.common_tags

  registry {
    server               = azurerm_container_registry.biotwin.login_server
    username             = azurerm_container_registry.biotwin.admin_username
    password_secret_name = "acr-password"
  }

  secret {
    name  = "acr-password"
    value = azurerm_container_registry.biotwin.admin_password
  }

  secret {
    name  = "database-url"
    value = local.database_url
  }

  secret {
    name  = "gemini-api-key"
    value = var.gemini_api_key != "" ? var.gemini_api_key : "disabled"
  }

  ingress {
    # Red privada interna del Container Apps Environment: NO expuesto a Internet (DOC-06 / ADR-07)
    external_enabled = false
    target_port      = 8000
    transport        = "auto"

    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }

  template {
    min_replicas = var.min_replicas
    max_replicas = var.max_replicas

    container {
      name   = "ai-rag-api"
      image  = var.ai_rag_image
      cpu    = 0.5
      memory = "1Gi"

      env {
        name  = "NODE_ENV"
        value = var.environment == "prod" ? "production" : "development"
      }

      env {
        name  = "AI_RAG_API_PORT"
        value = "8000"
      }

      env {
        name        = "DATABASE_URL"
        secret_name = "database-url"
      }

      env {
        name  = "MAX_UPLOAD_SIZE_MB"
        value = "5"
      }

      env {
        name  = "ALLOWED_UPLOAD_MIMES"
        value = "application/pdf,image/jpeg,image/png"
      }

      env {
        name  = "ENABLE_TEMPLATE_FALLBACK"
        value = tostring(var.enable_template_fallback)
      }

      env {
        name  = "AUTO_SEED_RAG"
        value = "true"
      }

      env {
        name  = "EMBEDDING_PROVIDER"
        value = "local"
      }

      dynamic "env" {
        for_each = var.gemini_api_key != "" ? [1] : []
        content {
          name        = "GEMINI_API_KEY"
          secret_name = "gemini-api-key"
        }
      }
    }
  }

  depends_on = [
    azurerm_postgresql_flexible_server_configuration.pgvector,
    azurerm_postgresql_flexible_server_database.biotwin,
  ]
}

# Microservicio 1 (Público HTTPS): Node.js 22 + Express + TypeScript + DDD
resource "azurerm_container_app" "core_api" {
  name                         = "ca-${local.name_prefix}-core"
  container_app_environment_id = azurerm_container_app_environment.biotwin.id
  resource_group_name          = azurerm_resource_group.biotwin.name
  revision_mode                = "Single"
  tags                         = local.common_tags

  registry {
    server               = azurerm_container_registry.biotwin.login_server
    username             = azurerm_container_registry.biotwin.admin_username
    password_secret_name = "acr-password"
  }

  secret {
    name  = "acr-password"
    value = azurerm_container_registry.biotwin.admin_password
  }

  secret {
    name  = "database-url"
    value = local.database_url
  }

  secret {
    name  = "redis-url"
    value = local.redis_url
  }

  secret {
    name  = "jwt-secret"
    value = var.jwt_secret
  }

  dynamic "secret" {
    for_each = var.smtp_user != "" && var.smtp_password != "" ? [1] : []
    content {
      name  = "smtp-password"
      value = var.smtp_password
    }
  }

  ingress {
    external_enabled = true
    target_port      = 4000
    transport        = "auto"

    traffic_weight {
      latest_revision = true
      percentage      = 100
    }
  }

  template {
    min_replicas = var.min_replicas
    max_replicas = var.max_replicas

    container {
      name   = "core-api"
      image  = var.core_api_image
      cpu    = 0.5
      memory = "1Gi"

      env {
        name  = "NODE_ENV"
        value = var.environment == "prod" ? "production" : "development"
      }

      env {
        name  = "CORE_API_PORT"
        value = "4000"
      }

      env {
        name        = "DATABASE_URL"
        secret_name = "database-url"
      }

      env {
        name        = "REDIS_URL"
        secret_name = "redis-url"
      }

      env {
        name        = "JWT_SECRET"
        secret_name = "jwt-secret"
      }

      env {
        name  = "JWT_EXPIRES_IN"
        value = "7d"
      }

      env {
        name  = "MAX_UPLOAD_SIZE_MB"
        value = "5"
      }

      env {
        name  = "ALLOWED_UPLOAD_MIMES"
        value = "application/pdf,image/jpeg,image/png"
      }

      env {
        name  = "RATE_LIMIT_WINDOW_MS"
        value = "60000"
      }

      env {
        name  = "RATE_LIMIT_MAX_REQUESTS"
        value = "60"
      }

      env {
        name  = "AI_RAG_INTERNAL_URL"
        value = "https://${azurerm_container_app.ai_rag_api.ingress[0].fqdn}"
      }

      env {
        name  = "AUTO_MIGRATE"
        value = "true"
      }

      dynamic "env" {
        for_each = var.smtp_user != "" && var.smtp_password != "" ? [1] : []
        content {
          name  = "SMTP_USER"
          value = var.smtp_user
        }
      }

      dynamic "env" {
        for_each = var.smtp_user != "" && var.smtp_password != "" ? [1] : []
        content {
          name        = "SMTP_PASSWORD"
          secret_name = "smtp-password"
        }
      }
    }
  }

  lifecycle {
    precondition {
      condition     = (var.smtp_user == "") == (var.smtp_password == "")
      error_message = "smtp_user y smtp_password deben definirse juntos (o ambos vacíos), igual que en core-api (CORE-09)."
    }
  }
}
