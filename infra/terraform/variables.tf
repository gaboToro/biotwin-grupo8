# ==============================================================================
# Variables de entrada — BioTwin Azure Infrastructure (Plan Estudiante $100 USD)
# ==============================================================================

variable "project_name" {
  description = "Prefijo corto del proyecto usado en nombres de recursos de Azure."
  type        = string
  default     = "biotwin"

  validation {
    condition     = can(regex("^[a-z0-9]{3,12}$", var.project_name))
    error_message = "project_name debe tener entre 3 y 12 caracteres alfanuméricos en minúscula."
  }
}

variable "environment" {
  description = "Entorno de despliegue: dev (ahorro de créditos) o prod (defensa HA)."
  type        = string
  default     = "dev"

  validation {
    condition     = contains(["dev", "qa", "prod"], var.environment)
    error_message = "environment debe ser dev, qa o prod."
  }
}

variable "location" {
  description = "Región de Azure habilitada en Azure for Students (verificada: canadacentral)."
  type        = string
  default     = "canadacentral"
}

variable "min_replicas" {
  description = "ADR-05: 0 en desarrollo (protege créditos Azure Student) y 2 en defensa (Alta Disponibilidad sin cold start)."
  type        = number
  default     = 0

  validation {
    condition     = var.min_replicas >= 0 && var.min_replicas <= 5
    error_message = "min_replicas debe estar entre 0 y 5."
  }
}

variable "max_replicas" {
  description = "Límite superior de autoescalado horizontal en Azure Container Apps."
  type        = number
  default     = 3

  validation {
    condition     = var.max_replicas >= 1 && var.max_replicas <= 10
    error_message = "max_replicas debe estar entre 1 y 10."
  }
}

variable "postgres_admin_user" {
  description = "Usuario administrador de Azure Database for PostgreSQL Flexible Server."
  type        = string
  default     = "biotwin_admin"
}

variable "postgres_admin_password" {
  description = "Contraseña segura del servidor PostgreSQL (inyectar por variable de entorno TF_VAR_postgres_admin_password)."
  type        = string
  sensitive   = true
}

variable "postgres_db_name" {
  description = "Nombre de la base de datos compartida por core-api y ai-rag-api (pgvector)."
  type        = string
  default     = "biotwin_db"
}

variable "postgres_sku_name" {
  description = "SKU Burstable económico recomendado para Azure for Students."
  type        = string
  default     = "B_Standard_B1ms"
}

variable "enable_redis" {
  description = "Habilita Azure Cache for Redis Basic C0 (se puede desactivar en pruebas iniciales para ahorrar créditos)."
  type        = bool
  default     = true
}

variable "jwt_secret" {
  description = "Secreto JWT mínimo 32 caracteres para core-api (inyectar por TF_VAR_jwt_secret)."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.jwt_secret) >= 32
    error_message = "jwt_secret debe tener al menos 32 caracteres (ADR-07)."
  }
}

variable "gemini_api_key" {
  description = "Clave opcional de Gemini API (recibe solo biomarcadores numéricos anonimizados, 0 PII)."
  type        = string
  default     = ""
  sensitive   = true
}

variable "smtp_user" {
  description = "Correo Gmail opcional para envío de códigos de recompensas desde core-api (CORE-09)."
  type        = string
  default     = ""
}

variable "smtp_password" {
  description = "Contraseña de aplicación Gmail para core-api (inyectar por TF_VAR_smtp_password; obligatoria si se define smtp_user)."
  type        = string
  default     = ""
  sensitive   = true
}

variable "enable_template_fallback" {
  description = "ADR-03: mantiene respaldo determinista por plantillas Python en ai-rag-api."
  type        = bool
  default     = true
}

variable "ai_rag_image" {
  description = "Imagen inicial de ai-rag-api (se actualiza automáticamente desde CD con la imagen de ACR)."
  type        = string
  default     = "mcr.microsoft.com/azuredocs/containerapps-helloworld:latest"
}

variable "core_api_image" {
  description = "Imagen inicial de core-api (se actualiza automáticamente desde CD con la imagen de ACR)."
  type        = string
  default     = "mcr.microsoft.com/azuredocs/containerapps-helloworld:latest"
}
