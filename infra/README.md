# BioTwin — Infraestructura como Código (Microsoft Azure + Terraform)

Aprovisionamiento declarativo de la nube de BioTwin sobre **Microsoft Azure (Plan Estudiante — \$100 USD)** alineado a Confluence `DOC-03` y `DOC-06` (`ADR-01`, `ADR-05`, `ADR-07`).

---

## Arquitectura Aprovisionada (`infra/terraform/`)

| Recurso Azure | Archivo | Función y Decisiones Clave |
| :--- | :--- | :--- |
| **Resource Group + Log Analytics** | `main.tf` | Aislamiento por entorno (`rg-biotwin-dev` / `rg-biotwin-prod`) y observabilidad centralizada. |
| **Azure Container Registry (`Basic`)** | `registry.tf` | Registro privado de imágenes Docker para `core-api` y `ai-rag-api`. |
| **PostgreSQL 16 Flexible Server (`B_Standard_B1ms`)** | `database.tf` | Base relacional + extensión **`pgvector`** (`azure.extensions = VECTOR`) para `clinical_rag_cases` y tablas transaccionales. |
| **Azure Cache for Redis (`Basic C0`)** | `redis.tf` | Caché de pasos diarios, rachas y resumen del Gemelo (opcional vía `enable_redis`). |
| **Azure Container Apps (`core-api` + `ai-rag-api`)** | `container_apps.tf` | `core-api` con HTTPS público automático; `ai-rag-api` en **red privada interna (`external_enabled = false`)** con 0 PII y `min_replicas = 0` en dev / `2` en defensa (`ADR-05`). |

---

## Despliegue Paso a Paso con Azure for Students

### 1. Instalar herramientas (una sola vez en Windows)

```powershell
winget install Microsoft.AzureCLI
winget install Hashicorp.Terraform
```

### 2. Iniciar sesión y validar una región sin restricciones de cuota

```powershell
az login
./infra/scripts/check-azure-regions.ps1
```

> **Nota Azure for Students (UCE):** Las suscripciones estudiantiles suelen restringir el despliegue por política a un subconjunto de regiones (en nuestro caso: `canadacentral`, `westus2`, `brazilsouth`, `spaincentral` y `francecentral`). Por defecto usamos **`canadacentral`** (misma zona horaria UTC-5 que Quito y soporte confirmado de PostgreSQL 16 `Standard_B1ms`, Redis y Container Apps).

### 3. Configurar variables locales y secretos por entorno (0 secretos en Git)

```powershell
Copy-Item infra/terraform/terraform.tfvars.example infra/terraform/terraform.tfvars
# Ajustar 'location' en terraform.tfvars según la región disponible detectada arriba

$env:ARM_SUBSCRIPTION_ID            = (az account show --query id -o tsv)
$env:TF_VAR_postgres_admin_password = "<PASSWORD_SEGURA_POSTGRES>"
$env:TF_VAR_jwt_secret              = "<SECRETO_JWT_MINIMO_32_CARACTERES>"
$env:TF_VAR_gemini_api_key          = "" # Opcional (el fallback determinista funciona sin clave)
$env:TF_VAR_smtp_user               = "" # Opcional: correo Gmail para envío de cupones (CORE-09)
$env:TF_VAR_smtp_password           = "" # Opcional: contraseña de aplicación Gmail (si se define smtp_user)
```

### 4. Planificar y aplicar infraestructura

```powershell
cd infra/terraform
terraform init
terraform validate
terraform plan
terraform apply
```

### 5. Activar Alta Disponibilidad (HA = 2 réplicas) antes de la defensa (`ADR-05`)

```powershell
# Antes de exponer (sin cold starts, 2 réplicas activas por microservicio):
./infra/scripts/set-ha-mode.ps1 -Mode defense -ResourceGroup rg-biotwin-dev

# Después de exponer (volver a 0 réplicas para proteger los $100 USD estudiantiles):
./infra/scripts/set-ha-mode.ps1 -Mode dev -ResourceGroup rg-biotwin-dev
```

### 6. Sembrar los 600 perfiles clínicos sintéticos en Azure PostgreSQL (`pgvector`)

```powershell
docker run --rm --env "DATABASE_URL=<AZURE_POSTGRES_URL_CON_SSLMODE_REQUIRE>" biotwinbull-ai-rag-api python -m scripts.seed_rag_cases
```
