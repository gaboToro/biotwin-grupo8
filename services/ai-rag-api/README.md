# BioTwin — `services/ai-rag-api` (Python 3.12 + FastAPI + pgvector)

Microservicio privado interno responsable de:

1. **OCR Foto/PDF (`app/ocr/`):** extracción de los 5 biomarcadores oficiales (`TRIGLYCERIDES`, `HBA1C`, `GLUCOSE`, `BP`, `CREATININE`) en memoria con `pdfplumber`, validación estricta anti-abuso (≤ 5 MB, MIME, *magic bytes* e integridad de PDF/imagen con HTTP `415` si el archivo está dañado), descarte de rangos de referencia previos o posteriores al resultado, exclusión de pruebas no equivalentes (creatinina en orina, glucosa postprandial/2h) y soporte opcional de Gemini Vision sin PII. Jamás fabrica valores sintéticos para fotos ilegibles (devuelve `[]`).
2. **Motor Predictivo Longitudinal (`app/predictor/`):** clasificación exacta según umbrales de `DOC-05` distinguiendo valores críticamente bajos vs. altos (`LOW` / `OPTIMAL` / `HIGH`) y regresión lineal histórica (OLS) para proyectar tendencias de riesgo.
3. **Recuperación Vectorial RAG (`app/rag/` + `scripts/`):** tabla `clinical_rag_cases` en PostgreSQL 16 + `pgvector` (`embedding vector(384)` + índice HNSW coseno), embeddings ligeros sin PyTorch (`ADR-04`), seed idempotente de **600 casos clínicos sintéticos**, recomendaciones direccionales seguras para lecturas por debajo de rango (ej. glucosa < 70 mg/dL o presión < 90/60 mmHg) y fallback determinista por plantillas (`ENABLE_TEMPLATE_FALLBACK=true`, `ADR-03`).
4. **Filtro Clínico Ético y Guardia Anti-PII (`app/ethics/`):** cumple estrictamente LOPDP (`ADR-07`) rechazando cualquier dato personal (nombre, correo, cédula), prohibiendo diagnósticos, recetas médicas o consejos contraindicados (como reducir azúcares ante hipoglucemia) y forzando `requiresDoctor: true` ante valores o proyecciones fuera de rango seguro.

---

## Estructura de Carpetas

```text
services/ai-rag-api/
├── app/
│   ├── api/
│   │   ├── ocr_router.py         # POST /internal/extract-biomarkers
│   │   └── twin_router.py        # POST /internal/evaluate-twin
│   ├── core/
│   │   ├── config.py             # Configuración validada alineada a .env.example
│   │   ├── database.py           # Conexión psycopg3 + pgvector
│   │   └── schemas.py            # Contratos Pydantic 1:1 con DOC-09
│   ├── ethics/
│   │   ├── pii_guard.py          # Rechazo recursivo CERO PII (LOPDP)
│   │   └── clinical_filter.py    # Filtro Clínico Ético determinista
│   ├── ocr/
│   │   ├── validator.py          # MIME, magic bytes, <= 5 MB e integridad Pillow
│   │   ├── parser.py             # Parser clínico español/inglés sin PII
│   │   └── extractor.py          # pdfplumber + Gemini opcional + fallback
│   ├── predictor/
│   │   ├── thresholds.py         # Umbrales exactos DOC-05 y zonas corporales
│   │   └── engine.py             # Regresión longitudinal OLS y evaluación por zona
│   ├── rag/
│   │   ├── schema.py             # DDL idempotente de clinical_rag_cases
│   │   ├── embeddings.py         # Embeddings 384d ligeros sin PyTorch (ADR-04)
│   │   ├── repository.py         # Consultas k-NN por coseno (<=>) en pgvector
│   │   ├── templates.py          # Plantillas de respaldo en español coloquial
│   │   └── synthesizer.py        # Orquestador k-NN + redacción opcional + filtro ético
│   └── main.py                   # Aplicación FastAPI y GET /health
├── scripts/
│   ├── entrypoint.sh             # Arranque con auto-seed idempotente (AUTO_SEED_RAG) + Uvicorn
│   ├── init_pgvector.sql         # CREATE EXTENSION IF NOT EXISTS vector;
│   └── seed_rag_cases.py         # Seed idempotente (600 perfiles) con pg_advisory_xact_lock
├── tests/                        # Suite Pytest (config, OCR, predictor, ética, RAG y API)
├── Dockerfile                    # Imagen python:3.12-slim sin PyTorch y usuario no-root
├── pyproject.toml                # Configuración de Pytest y Ruff
├── requirements.txt              # Dependencias de producción
└── requirements-dev.txt          # Dependencias de pruebas y lint
```

---

## Cómo Levantarlo Localmente con Docker Compose

Desde la raíz del monorepo (`biotwin-grupo8/`):

```bash
# 1. Copiar variables de entorno locales (si aún no existe .env)
cp .env.example .env

# 2. Levantar todo el backend: PostgreSQL 16 (pgvector), Redis 7, ai-rag-api y core-api
docker compose up -d --build

# 3. Verificar salud de ai-rag-api (el auto-seed de 600 casos corre al arrancar si AUTO_SEED_RAG=true)
curl http://localhost:8000/health

# (Opcional) Ejecutar el seed manualmente si desactivaste AUTO_SEED_RAG=false
docker exec biotwin-ai-rag-api python -m scripts.seed_rag_cases
```

> **Arranque automático en Docker y Azure (`AUTO_SEED_RAG=true`):** `scripts/entrypoint.sh` ejecuta `python -m scripts.seed_rag_cases --startup` antes de iniciar Uvicorn usando un bloqueo consultivo transaccional (`pg_advisory_xact_lock`) seguro para múltiples réplicas en HA (`ADR-05`). Si ya existen los 600 registros en `clinical_rag_cases`, termina en milisegundos sin recomputar embeddings; si la BD no responde y `ENABLE_TEMPLATE_FALLBACK=true`, arranca en modo respaldo (`ADR-03`).

---

## Variables de Entorno Clave

| Variable | Valor por defecto | Descripción |
| :--- | :--- | :--- |
| `AI_RAG_API_PORT` | `8000` | Puerto interno HTTP del servicio FastAPI. |
| `DATABASE_URL` | `postgresql://...` | Cadena de conexión a PostgreSQL 16 con extensión `pgvector`. |
| `AUTO_SEED_RAG` | `true` | Ejecuta el sembrado idempotente de 600 casos al arrancar el contenedor. |
| `ENABLE_TEMPLATE_FALLBACK` | `true` | Activa plantillas clínicas deterministas si falla la BD o Gemini (`ADR-03`). |
| `EMBEDDING_PROVIDER` | `local` | Motor de embeddings 384d sin PyTorch (`local`, `fastembed` o `gemini`, `ADR-04`). |
| `GEMINI_API_KEY` | *(vacía)* | Opcional; recibe únicamente biomarcadores numéricos anónimos (0 PII). |
| `MAX_UPLOAD_SIZE_MB` | `5` | Límite máximo de archivos PDF/JPG/PNG aceptados por OCR (`ADR-07`). |

---

## Contratos Internos Oficiales (`DOC-09`)

> **Regla LOPDP (CERO PII):** `core-api` nunca debe enviar nombre, correo, cédula ni identificadores personales hacia `ai-rag-api`. Cualquier payload con PII es rechazado con HTTP `422`.

### 1. `GET /health`
Verifica conectividad con PostgreSQL/`pgvector` y estado del respaldo por plantillas.

### 2. `POST /internal/extract-biomarkers`
* **Entrada:** `multipart/form-data` con campo `file` (`PDF`, `JPG` o `PNG`, máx. `5 MB`).
* **Errores controlados:** `400` (archivo vacío), `413` (> 5 MB), `415` (MIME no permitido, firma binaria inválida o PDF/imagen dañada). Si una imagen es válida pero ilegible y no hay `GEMINI_API_KEY`, devuelve `200 OK` con `{"biomarkers": []}` (nunca inventa lecturas).
* **Reglas del parser clínico:** ignora cabeceras con PII, descarta rangos/cotas de referencia (`70 - 99`, `< 5.7`, `< 150`, `< 120/80`) antes o después del resultado y excluye exámenes no equivalentes (creatinina en orina/depuración, glucosa postprandial/2h/aleatoria).
* **Respuesta `200 OK`:**
  ```json
  {
    "biomarkers": [
      { "code": "TRIGLYCERIDES", "value": 212, "unit": "mg/dL" },
      { "code": "HBA1C", "value": 6.1, "unit": "%" },
      { "code": "GLUCOSE", "value": 114, "unit": "mg/dL" },
      { "code": "BP", "value": "118/76", "unit": "mmHg" },
      { "code": "CREATININE", "value": 0.9, "unit": "mg/dL" }
    ]
  }
  ```

### 3. `POST /internal/evaluate-twin`
* **Entrada (`application/json`, 0 PII):**
  ```json
  {
    "age": 29,
    "avgDailySteps": 7420,
    "currentBiomarkers": [
      { "code": "GLUCOSE", "value": 114 },
      { "code": "HBA1C", "value": 6.1 },
      { "code": "TRIGLYCERIDES", "value": 212 }
    ],
    "history": [
      { "year": 2024, "code": "GLUCOSE", "value": 103 },
      { "year": 2025, "code": "GLUCOSE", "value": 109 }
    ]
  }
  ```
* **Respuesta `200 OK`:** arreglo `zones` con las 4 zonas (`HEART`, `METABOLISM`, `KIDNEYS`, `MUSCLE`) listas para `GET /api/twin/summary` en `core-api` y `03 · Salud` en `apps/mobile`.

---

## Pruebas y Calidad (`Ruff` + `Pytest`)

```bash
# Con entorno Python 3.12 local
cd services/ai-rag-api
pip install -r requirements-dev.txt
ruff check app scripts tests
pytest -v

# Incluyendo prueba de integración real contra PostgreSQL 16 + pgvector
BIOTWIN_RUN_PGVECTOR_TESTS=1 pytest -v
```
