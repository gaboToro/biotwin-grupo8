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
| **Azure Container Apps (`core-api` + `ai-rag-api`)** | `container_apps.tf` | `core-api` con HTTPS público automático y `AUTO_MIGRATE=true`; `ai-rag-api` en **red privada interna (`external_enabled = false`)** con 0 PII, `AUTO_SEED_RAG=true` y `min_replicas = 0` en dev / `2` en defensa (`ADR-05`). |

---

## Inicialización Automática al Desplegar (Zero-Touch Bootstrap)

Ambos microservicios se auto-inicializan de forma idempotente y segura bajo múltiples réplicas en Alta Disponibilidad (`min_replicas = 2`):

1. **`core-api` (`AUTO_MIGRATE=true`):** `services/core-api/scripts/entrypoint.sh` adquiere un bloqueo consultivo en PostgreSQL (`pg_advisory_lock`) antes de ejecutar `node dist/shared/database/migrate.js up` y luego cede PID 1 a `node dist/server.js`.
2. **`ai-rag-api` (`AUTO_SEED_RAG=true`):** `services/ai-rag-api/scripts/entrypoint.sh` adquiere un bloqueo transaccional (`pg_advisory_xact_lock`), crea la extensión `vector` y la tabla `clinical_rag_cases` si faltan, y siembra los 600 perfiles sintéticos solo cuando aún no están cargados.

---

## Pipelines de CI/CD en GitHub Actions (`.github/workflows/`)

| Workflow | Disparador | Qué valida / despliega |
| :--- | :--- | :--- |
| `ci-core-api.yml` | PR / push (`qa`, `main`) en `services/core-api/**` | `npm ci`, `typecheck`, `jest`, `npm run build` y `docker build`. |
| `ci-ai-rag.yml` | PR / push (`qa`, `main`) en `services/ai-rag-api/**`, `docker-compose.yml` | `ruff`, `pytest` (con `pgvector` real), `docker compose config` y `docker build`. |
| `ci-infra.yml` | PR / push (`qa`, `main`) en `infra/terraform/**` | `terraform fmt -check`, `terraform init -backend=false` y `terraform validate`. |
| `cd-azure-core-api.yml` | Push a `main` o `workflow_dispatch` (`dev` / `defense`) | Build/push a ACR y `az containerapp update` para `core-api`. |
| `cd-azure-ai-rag.yml` | Push a `main` o `workflow_dispatch` (`dev` / `defense`) | Build/push a ACR y `az containerapp update` para `ai-rag-api`. |

**Secretos requeridos en GitHub Actions para CD automático:** `AZURE_CREDENTIALS`, `AZURE_ACR_NAME`, `AZURE_RESOURCE_GROUP`, `AZURE_CORE_API_APP_NAME` y `AZURE_AI_RAG_APP_NAME`.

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

### 5. Publicar imágenes reales en Azure Container Registry y actualizar Container Apps

```powershell
$ACR_SERVER = terraform -chdir=infra/terraform output -raw acr_login_server
$ACR_NAME   = ($ACR_SERVER -split '\.')[0]
$RG         = terraform -chdir=infra/terraform output -raw resource_group_name
az acr login --name $ACR_NAME
if ($LASTEXITCODE -ne 0) { throw "Error autenticando con ACR." }

docker build -t "$ACR_SERVER/biotwin-ai-rag-api:latest" ./services/ai-rag-api
if ($LASTEXITCODE -ne 0) { throw "Error construyendo ai-rag-api." }
docker push "$ACR_SERVER/biotwin-ai-rag-api:latest"
if ($LASTEXITCODE -ne 0) { throw "Error subiendo ai-rag-api." }

docker build -t "$ACR_SERVER/biotwin-core-api:latest" ./services/core-api
if ($LASTEXITCODE -ne 0) { throw "Error construyendo core-api." }
docker push "$ACR_SERVER/biotwin-core-api:latest"
if ($LASTEXITCODE -ne 0) { throw "Error subiendo core-api." }

az containerapp update --name (terraform -chdir=infra/terraform output -raw ai_rag_app_name) --resource-group $RG --image "$ACR_SERVER/biotwin-ai-rag-api:latest"
if ($LASTEXITCODE -ne 0) { throw "Error actualizando ai-rag-api." }
az containerapp update --name (terraform -chdir=infra/terraform output -raw core_api_app_name) --resource-group $RG --image "$ACR_SERVER/biotwin-core-api:latest"
if ($LASTEXITCODE -ne 0) { throw "Error actualizando core-api." }
```

Al arrancar cada revisión, `ai-rag-api` siembra automáticamente los 600 casos en `clinical_rag_cases` (`AUTO_SEED_RAG=true`) y `core-api` aplica las migraciones SQL pendientes (`AUTO_MIGRATE=true`).

### 6. Activar Alta Disponibilidad (HA = 2 réplicas) antes de la defensa (`ADR-05`)

```powershell
# Antes de exponer (sin cold starts, 2 réplicas activas por microservicio):
./infra/scripts/set-ha-mode.ps1 -Mode defense -ResourceGroup rg-biotwin-dev

# Después de exponer (volver a 0 réplicas para proteger los $100 USD estudiantiles):
./infra/scripts/set-ha-mode.ps1 -Mode dev -ResourceGroup rg-biotwin-dev
```
