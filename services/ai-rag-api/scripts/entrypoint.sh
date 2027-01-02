#!/bin/sh
set -eu

if [ "${AUTO_SEED_RAG:-true}" != "false" ]; then
  python -m scripts.seed_rag_cases --startup
fi

exec uvicorn app.main:app --host 0.0.0.0 --port "${AI_RAG_API_PORT:-8000}"
