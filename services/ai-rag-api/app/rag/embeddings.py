"""Embeddings ligeros de 384 dimensiones sin PyTorch (ADR-04).

Soporta:
- 'local' (por defecto): codificador clínico determinista de 384 dimensiones con numpy
  (0 descargas externas, <1 ms, ideal para CI y contenedores estudiantiles).
- 'fastembed': proveedor ONNX ligero opcional (~80 MB, sin PyTorch) si está instalado.
- 'gemini': API externa de embeddings (384 dims) enviando únicamente texto clínico anónimo.
"""

import hashlib
import re
import unicodedata

import httpx
import numpy as np

from app.core.config import Settings, get_settings
from app.predictor.engine import ZoneEvaluation

EMBEDDING_DIM = 384

# Anclas semánticas clínicas fijas en las primeras 24 dimensiones para precisión k-NN
_CLINICAL_ANCHORS: dict[str, int] = {
    "heart": 0,
    "corazon": 0,
    "metabolism": 1,
    "metabolismo": 1,
    "kidneys": 2,
    "rinones": 2,
    "muscle": 3,
    "musculo": 3,
    "optimal": 4,
    "optimo": 4,
    "attention": 5,
    "atencion": 5,
    "high": 6,
    "alto": 6,
    "glucose": 7,
    "glucosa": 7,
    "azucar": 7,
    "hba1c": 8,
    "triglycerides": 9,
    "trigliceridos": 9,
    "grasas": 9,
    "bp": 10,
    "presion": 10,
    "creatinine": 11,
    "creatinina": 11,
    "rising": 12,
    "ascenso": 12,
    "steps": 13,
    "pasos": 13,
    "caminar": 13,
    "hidratacion": 14,
    "agua": 14,
    "sueno": 15,
    "medico": 16,
    "cita": 16,
    "sedentario": 17,
    "activo": 18,
    "sal": 19,
    "sodio": 19,
    "fibra": 20,
    "bebidas": 21,
    "fuerza": 22,
    "preventivo": 23,
}

_TOKEN_RE = re.compile(r"[a-z0-9_]+")


def _normalize(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    ascii_text = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return ascii_text.lower()


def _hash_bucket(feature: str, offset: int, size: int) -> tuple[int, float]:
    digest = hashlib.sha256(feature.encode("utf-8")).digest()
    bucket = offset + (int.from_bytes(digest[:4], "big") % size)
    sign = 1.0 if (digest[4] & 1) == 0 else -1.0
    return bucket, sign


def embed_local_clinical(text: str, dim: int = EMBEDDING_DIM) -> list[float]:
    """Genera un vector denso normalizado (L2=1) de 384 dimensiones sin PyTorch."""
    vec = np.zeros(dim, dtype=np.float32)
    tokens = _TOKEN_RE.findall(_normalize(text))
    if not tokens:
        vec[0] = 1.0
        return vec.tolist()

    anchor_space = min(24, dim)
    hash_space = max(1, dim - anchor_space)

    for token in tokens:
        if token in _CLINICAL_ANCHORS and _CLINICAL_ANCHORS[token] < anchor_space:
            vec[_CLINICAL_ANCHORS[token]] += 2.5

        idx, sign = _hash_bucket(f"tok:{token}", anchor_space, hash_space)
        vec[idx] += sign * 1.0

        if len(token) >= 4:
            for start in range(len(token) - 2):
                trigram = token[start : start + 3]
                tri_idx, tri_sign = _hash_bucket(f"tri:{trigram}", anchor_space, hash_space)
                vec[tri_idx] += tri_sign * 0.35

    # Bigramas para capturar pares como "metabolism attention" o "glucose rising"
    for idx_tok in range(len(tokens) - 1):
        bigram = f"bi:{tokens[idx_tok]}_{tokens[idx_tok + 1]}"
        bi_idx, bi_sign = _hash_bucket(bigram, anchor_space, hash_space)
        vec[bi_idx] += bi_sign * 0.8

    norm = float(np.linalg.norm(vec))
    if norm > 0.0:
        vec /= norm
    else:
        vec[0] = 1.0
    return [round(float(x), 6) for x in vec]


def _embed_via_gemini(text: str, api_key: str, dim: int = EMBEDDING_DIM) -> list[float]:
    """Llama a Gemini Embeddings API (0 PII) solicitando exactamente 384 dimensiones."""
    endpoint = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        "text-embedding-004:embedContent"
    )
    payload = {
        "model": "models/text-embedding-004",
        "content": {"parts": [{"text": text}]},
        "outputDimensionality": dim,
    }
    response = httpx.post(
        endpoint,
        headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
        json=payload,
        timeout=10.0,
    )
    response.raise_for_status()
    values = response.json()["embedding"]["values"]
    arr = np.array(values[:dim], dtype=np.float32)
    norm = float(np.linalg.norm(arr))
    if norm > 0.0:
        arr /= norm
    return [round(float(x), 6) for x in arr]


def embed_clinical_text(text: str, settings: Settings | None = None) -> list[float]:
    """Devuelve el embedding de 384 dims según el proveedor configurado con respaldo local."""
    cfg = settings or get_settings()

    if cfg.embedding_provider == "fastembed":
        try:
            from fastembed import TextEmbedding  # type: ignore[import-not-found]

            model = TextEmbedding(model_name="BAAI/bge-small-en-v1.5")
            vec = next(iter(model.embed([text])))
            arr = np.array(vec[: cfg.embedding_dim], dtype=np.float32)
            norm = float(np.linalg.norm(arr))
            if norm > 0.0:
                arr /= norm
            return [round(float(x), 6) for x in arr]
        except Exception:
            return embed_local_clinical(text, dim=cfg.embedding_dim)

    if (
        cfg.embedding_provider == "gemini"
        and cfg.has_gemini_api_key
        and cfg.gemini_api_key is not None
    ):
        try:
            return _embed_via_gemini(
                text,
                cfg.gemini_api_key.get_secret_value(),
                dim=cfg.embedding_dim,
            )
        except Exception:
            return embed_local_clinical(text, dim=cfg.embedding_dim)

    return embed_local_clinical(text, dim=cfg.embedding_dim)


def build_zone_query_text(evaluation: ZoneEvaluation) -> str:
    """Construye una consulta semántica 100 % anónima para buscar casos similares en pgvector."""
    step_bucket = "activo pasos" if evaluation.avg_daily_steps >= 7000 else "sedentario pasos"
    parts = [
        f"zona {evaluation.zone.lower()} {evaluation.label.lower()}",
        f"riesgo {evaluation.status.lower()}",
        step_bucket,
    ]
    if evaluation.high_codes:
        parts.append("alto " + " ".join(c.lower() for c in evaluation.high_codes))
    if evaluation.attention_codes:
        parts.append("atencion " + " ".join(c.lower() for c in evaluation.attention_codes))
    if evaluation.rising_codes:
        parts.append("ascenso rising " + " ".join(c.lower() for c in evaluation.rising_codes))
    return " ".join(parts)
