"""Guardia estricta anti-PII para cumplir la LOPDP en todas las llamadas internas (ADR-07)."""

import re

FORBIDDEN_PII_KEYS: frozenset[str] = frozenset(
    {
        "fullname",
        "full_name",
        "name",
        "nombre",
        "nombres",
        "apellido",
        "apellidos",
        "email",
        "correo",
        "mail",
        "nationalid",
        "national_id",
        "cedula",
        "dni",
        "passport",
        "pasaporte",
        "phone",
        "telefono",
        "celular",
        "address",
        "direccion",
        "patientname",
        "patient_name",
        "patientid",
        "patient_id",
        "userid",
        "user_id",
    }
)

_EMAIL_VALUE_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_ECUADOR_ID_RE = re.compile(r"(?<!\d)(?:0[1-9]|1\d|2[0-4])\d{8}(?!\d)")


class PiiViolationError(ValueError):
    """Se dispara cuando un payload hacia ai-rag-api contiene datos personales (PII)."""

    def __init__(self, offending_fields: list[str]) -> None:
        self.offending_fields = sorted(set(offending_fields))
        fields_str = ", ".join(self.offending_fields)
        super().__init__(
            f"Violación LOPDP (CERO PII): el payload contiene datos personales prohibidos "
            f"en los campos [{fields_str}]."
        )


def _normalize_key(key: str) -> str:
    return re.sub(r"[\s\-]+", "_", key.strip().lower())


def find_pii_violations(payload: object, path: str = "") -> list[str]:
    """Recorre recursivamente un objeto JSON buscando claves o valores con PII."""
    violations: list[str] = []

    if isinstance(payload, dict):
        for raw_key, value in payload.items():
            key_str = str(raw_key)
            current_path = f"{path}.{key_str}" if path else key_str
            normalized = _normalize_key(key_str)
            if normalized in FORBIDDEN_PII_KEYS:
                violations.append(current_path)
            else:
                violations.extend(find_pii_violations(value, current_path))
    elif isinstance(payload, list):
        for idx, item in enumerate(payload):
            violations.extend(find_pii_violations(item, f"{path}[{idx}]"))
    elif isinstance(payload, str):
        if _EMAIL_VALUE_RE.search(payload) or _ECUADOR_ID_RE.search(payload):
            violations.append(path or "root")

    return violations


def assert_no_pii(payload: object) -> None:
    """Valida que un payload esté 100 % libre de PII antes de evaluarlo o enviarlo a un LLM."""
    violations = find_pii_violations(payload)
    if violations:
        raise PiiViolationError(violations)
