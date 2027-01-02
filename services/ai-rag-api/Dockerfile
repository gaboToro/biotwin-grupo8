# Imagen ligera de producción Python 3.12 sin PyTorch (ADR-04 / DOC-06)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    AI_RAG_API_PORT=8000 \
    AUTO_SEED_RAG=true

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir --upgrade pip \
    && pip install --no-cache-dir -r requirements.txt

COPY pyproject.toml ./
COPY app ./app
COPY scripts ./scripts

RUN sed -i 's/\r$//' /app/scripts/entrypoint.sh \
    && chmod +x /app/scripts/entrypoint.sh \
    && useradd --create-home --shell /bin/bash biotwin \
    && chown -R biotwin:biotwin /app

USER biotwin

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.getenv('AI_RAG_API_PORT', '8000') + '/health', timeout=3)" || exit 1

ENTRYPOINT ["/app/scripts/entrypoint.sh"]
