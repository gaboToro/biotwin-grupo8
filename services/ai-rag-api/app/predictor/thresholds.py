"""Reglas exactas de clasificación clínica y mapeo de zonas corporales (DOC-05)."""

from typing import Literal

from app.core.schemas import BiomarkerCode, BodyZoneId, HealthStatus

BiomarkerDirection = Literal["LOW", "OPTIMAL", "HIGH"]

STATUS_RANK: dict[HealthStatus, int] = {
    "OPTIMAL": 0,
    "ATTENTION": 1,
    "HIGH": 2,
}

ZONE_LABELS: dict[BodyZoneId, str] = {
    "HEART": "Corazón",
    "METABOLISM": "Metabolismo",
    "KIDNEYS": "Riñones",
    "MUSCLE": "Músculo",
}

ZONE_ORDER: tuple[BodyZoneId, ...] = ("HEART", "METABOLISM", "KIDNEYS", "MUSCLE")

BIOMARKER_ZONES: dict[BiomarkerCode, tuple[BodyZoneId, ...]] = {
    "GLUCOSE": ("METABOLISM",),
    "HBA1C": ("METABOLISM",),
    "TRIGLYCERIDES": ("METABOLISM", "HEART"),
    "BP": ("HEART",),
    "CREATININE": ("KIDNEYS",),
}

# Umbrales altos (derivación médica obligatoria) para proyecciones longitudinales
HIGH_UPPER_THRESHOLDS: dict[BiomarkerCode, float] = {
    "GLUCOSE": 126.0,
    "HBA1C": 6.5,
    "TRIGLYCERIDES": 200.0,
    "BP": 140.0,  # Presión sistólica >= 140 mmHg
    "CREATININE": 1.31,  # > 1.3 mg/dL
}


def parse_blood_pressure(value: float | int | str) -> tuple[float, float]:
    """Convierte presión arterial 'SYS/DIA' o sistólica numérica a (sistólica, diastólica)."""
    if isinstance(value, (int, float)):
        return float(value), 75.0
    text = str(value).strip()
    if "/" not in text:
        return float(text.replace(",", ".")), 75.0
    sys_raw, dia_raw = text.split("/", maxsplit=1)
    return float(sys_raw.strip().replace(",", ".")), float(dia_raw.strip().replace(",", "."))


def to_numeric_value(code: BiomarkerCode, value: float | int | str) -> float:
    """Normaliza cualquier lectura de biomarcador a un valor numérico comparable."""
    if code == "BP":
        systolic, _ = parse_blood_pressure(value)
        return systolic
    return float(str(value).strip().replace(",", "."))


def classify_biomarker(code: BiomarkerCode, value: float | int | str) -> HealthStatus:
    """Clasifica un biomarcador siguiendo exactamente los umbrales de DOC-05."""
    if code == "BP":
        systolic, diastolic = parse_blood_pressure(value)
        if systolic < 90.0 or diastolic < 60.0 or systolic >= 140.0 or diastolic >= 90.0:
            return "HIGH"
        if systolic < 120.0 and diastolic < 80.0:
            return "OPTIMAL"
        return "ATTENTION"

    numeric = to_numeric_value(code, value)

    if code == "GLUCOSE":
        if numeric < 70.0 or numeric >= 126.0:
            return "HIGH"
        if 70.0 <= numeric < 100.0:
            return "OPTIMAL"
        return "ATTENTION"

    if code == "HBA1C":
        if numeric >= 6.5:
            return "HIGH"
        if numeric < 5.7:
            return "OPTIMAL"
        return "ATTENTION"

    if code == "TRIGLYCERIDES":
        if numeric >= 200.0:
            return "HIGH"
        if numeric < 150.0:
            return "OPTIMAL"
        return "ATTENTION"

    if code == "CREATININE":
        if numeric < 0.5 or numeric > 1.3:
            return "HIGH"
        if 0.6 <= numeric <= 1.1:
            return "OPTIMAL"
        return "ATTENTION"

    return "ATTENTION"


def classify_biomarker_direction(
    code: BiomarkerCode,
    value: float | int | str,
) -> BiomarkerDirection:
    """Indica si una lectura está por debajo ('LOW'), en meta ('OPTIMAL') o elevada ('HIGH')."""
    if code == "BP":
        systolic, diastolic = parse_blood_pressure(value)
        if systolic >= 140.0 or diastolic >= 90.0:
            return "HIGH"
        if systolic < 90.0 or diastolic < 60.0:
            return "LOW"
        if systolic < 120.0 and diastolic < 80.0:
            return "OPTIMAL"
        return "HIGH"

    numeric = to_numeric_value(code, value)

    if code == "GLUCOSE":
        if numeric < 70.0:
            return "LOW"
        if numeric < 100.0:
            return "OPTIMAL"
        return "HIGH"

    if code == "CREATININE":
        if numeric < 0.6:
            return "LOW"
        if numeric <= 1.1:
            return "OPTIMAL"
        return "HIGH"

    if code == "HBA1C":
        return "OPTIMAL" if numeric < 5.7 else "HIGH"

    if code == "TRIGLYCERIDES":
        return "OPTIMAL" if numeric < 150.0 else "HIGH"

    return "OPTIMAL"


def worst_status(statuses: list[HealthStatus]) -> HealthStatus:
    """Devuelve el nivel de severidad más alto dentro de una lista de estados."""
    if not statuses:
        return "OPTIMAL"
    return max(statuses, key=lambda st: STATUS_RANK[st])
