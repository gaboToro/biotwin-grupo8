"""Motor predictivo longitudinal basado en series históricas y actividad diaria (DOC-05)."""

from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Literal

import numpy as np

from app.core.schemas import (
    BiomarkerCode,
    BiomarkerInput,
    BodyZoneId,
    EvaluateTwinRequest,
    HealthStatus,
    HistoryPoint,
)
from app.predictor.thresholds import (
    BIOMARKER_ZONES,
    HIGH_UPPER_THRESHOLDS,
    ZONE_LABELS,
    ZONE_ORDER,
    BiomarkerDirection,
    classify_biomarker,
    classify_biomarker_direction,
    to_numeric_value,
    worst_status,
)

TrendDirection = Literal["RISING", "STABLE", "IMPROVING"]

# Pendiente anual mínima significativa para declarar tendencia por biomarcador
MIN_SLOPE_BY_CODE: dict[BiomarkerCode, float] = {
    "GLUCOSE": 2.0,
    "HBA1C": 0.15,
    "TRIGLYCERIDES": 8.0,
    "BP": 2.5,
    "CREATININE": 0.05,
}


@dataclass(frozen=True)
class BiomarkerTrend:
    """Resultado de evaluación puntual + proyección longitudinal para un biomarcador."""

    code: BiomarkerCode
    current_value: float | int | str
    numeric_value: float
    status: HealthStatus
    slope_per_year: float
    projected_next_value: float
    direction: TrendDirection
    projected_high_risk: bool
    value_direction: BiomarkerDirection = "OPTIMAL"


@dataclass(frozen=True)
class ZoneEvaluation:
    """Estado clínico y señal predictiva consolidada para una zona corporal."""

    zone: BodyZoneId
    label: str
    status: HealthStatus
    trends: tuple[BiomarkerTrend, ...] = field(default_factory=tuple)
    high_codes: tuple[BiomarkerCode, ...] = field(default_factory=tuple)
    high_critical_codes: tuple[BiomarkerCode, ...] = field(default_factory=tuple)
    low_critical_codes: tuple[BiomarkerCode, ...] = field(default_factory=tuple)
    attention_codes: tuple[BiomarkerCode, ...] = field(default_factory=tuple)
    low_attention_codes: tuple[BiomarkerCode, ...] = field(default_factory=tuple)
    rising_codes: tuple[BiomarkerCode, ...] = field(default_factory=tuple)
    projected_high_codes: tuple[BiomarkerCode, ...] = field(default_factory=tuple)
    avg_daily_steps: int = 0
    age: int | None = None
    requires_doctor_signal: bool = False


def _extract_year(point: HistoryPoint, fallback_year: int) -> int:
    """Obtiene el año numérico de un punto histórico desde year o measuredAt."""
    if point.year is not None:
        return point.year
    if point.measured_at and len(point.measured_at) >= 4 and point.measured_at[:4].isdigit():
        return int(point.measured_at[:4])
    return fallback_year


def _compute_linear_trend(
    code: BiomarkerCode,
    current_numeric: float,
    history_points: list[HistoryPoint],
    *,
    reference_year: int | None = None,
) -> tuple[float, float, TrendDirection, bool]:
    """Calcula pendiente anual (OLS) y proyección al próximo periodo anual."""
    current_year = reference_year if reference_year is not None else datetime.now(UTC).year
    series: list[tuple[int, float]] = []
    for idx, pt in enumerate(history_points):
        yr = _extract_year(pt, current_year - (len(history_points) - idx))
        series.append((yr, to_numeric_value(code, pt.value)))

    series.sort(key=lambda pair: pair[0])

    if series:
        next_year = max(series[-1][0] + 1, current_year)
        if series[-1][0] == current_year:
            series[-1] = (current_year, current_numeric)
            next_year = current_year + 1
        else:
            series.append((next_year, current_numeric))
            next_year = next_year + 1
    else:
        return 0.0, current_numeric, "STABLE", False

    if len(series) < 2:
        return 0.0, current_numeric, "STABLE", False

    xs = np.array([float(p[0]) for p in series], dtype=np.float64)
    ys = np.array([float(p[1]) for p in series], dtype=np.float64)

    if float(np.std(xs)) == 0.0:
        return 0.0, current_numeric, "STABLE", False

    slope, intercept = np.polyfit(xs, ys, 1)
    slope_val = round(float(slope), 3)
    projected = round(float(slope * float(next_year) + intercept), 2)

    min_slope = MIN_SLOPE_BY_CODE[code]
    if slope_val >= min_slope:
        direction: TrendDirection = "RISING"
    elif slope_val <= -min_slope:
        direction = "IMPROVING"
    else:
        direction = "STABLE"

    projected_high = direction == "RISING" and projected >= HIGH_UPPER_THRESHOLDS[code]
    return slope_val, projected, direction, projected_high


def evaluate_biomarker_trends(
    current_biomarkers: list[BiomarkerInput],
    history: list[HistoryPoint],
    *,
    reference_year: int | None = None,
) -> list[BiomarkerTrend]:
    """Evalúa cada biomarcador actual junto a su historial longitudinal."""
    history_by_code: dict[BiomarkerCode, list[HistoryPoint]] = {}
    for point in history:
        history_by_code.setdefault(point.code, []).append(point)

    trends: list[BiomarkerTrend] = []
    for item in current_biomarkers:
        numeric = to_numeric_value(item.code, item.value)
        status = classify_biomarker(item.code, item.value)
        value_direction = classify_biomarker_direction(item.code, item.value)
        slope, projected, direction, projected_high = _compute_linear_trend(
            item.code,
            numeric,
            history_by_code.get(item.code, []),
            reference_year=reference_year,
        )
        trends.append(
            BiomarkerTrend(
                code=item.code,
                current_value=item.value,
                numeric_value=numeric,
                status=status,
                slope_per_year=slope,
                projected_next_value=projected,
                direction=direction,
                projected_high_risk=projected_high,
                value_direction=value_direction,
            )
        )
    return trends


def evaluate_twin_zones(
    request: EvaluateTwinRequest,
    *,
    reference_year: int | None = None,
) -> list[ZoneEvaluation]:
    """Consolida la evaluación predictiva de las 4 zonas del Gemelo Digital (DOC-05 / DOC-09)."""
    all_trends = evaluate_biomarker_trends(
        request.current_biomarkers,
        request.history,
        reference_year=reference_year,
    )
    trends_by_zone: dict[BodyZoneId, list[BiomarkerTrend]] = {z: [] for z in ZONE_ORDER}

    for trend in all_trends:
        for zone in BIOMARKER_ZONES[trend.code]:
            trends_by_zone[zone].append(trend)

    evaluations: list[ZoneEvaluation] = []
    for zone in ZONE_ORDER:
        zone_trends = trends_by_zone[zone]
        if zone == "MUSCLE":
            # Músculo se evalúa principalmente por adherencia de actividad física (meta 8,000 pasos)
            muscle_status: HealthStatus = (
                "OPTIMAL" if request.avg_daily_steps >= 6000 else "ATTENTION"
            )
            evaluations.append(
                ZoneEvaluation(
                    zone="MUSCLE",
                    label=ZONE_LABELS["MUSCLE"],
                    status=muscle_status,
                    avg_daily_steps=request.avg_daily_steps,
                    age=request.age,
                    requires_doctor_signal=False,
                )
            )
            continue

        high_codes = tuple(t.code for t in zone_trends if t.status == "HIGH")
        high_critical_codes = tuple(
            t.code for t in zone_trends if t.status == "HIGH" and t.value_direction == "HIGH"
        )
        low_critical_codes = tuple(
            t.code for t in zone_trends if t.status == "HIGH" and t.value_direction == "LOW"
        )
        attention_codes = tuple(t.code for t in zone_trends if t.status == "ATTENTION")
        low_attention_codes = tuple(
            t.code for t in zone_trends if t.status == "ATTENTION" and t.value_direction == "LOW"
        )
        rising_codes = tuple(t.code for t in zone_trends if t.direction == "RISING")
        projected_high_codes = tuple(t.code for t in zone_trends if t.projected_high_risk)

        base_status = worst_status([t.status for t in zone_trends])
        if base_status == "OPTIMAL" and rising_codes:
            # Alerta preventiva temprana si sube sostenidamente aunque aún esté cerca de la meta
            base_status = "ATTENTION"

        requires_doctor = bool(high_codes or projected_high_codes)

        evaluations.append(
            ZoneEvaluation(
                zone=zone,
                label=ZONE_LABELS[zone],
                status=base_status,
                trends=tuple(zone_trends),
                high_codes=high_codes,
                high_critical_codes=high_critical_codes,
                low_critical_codes=low_critical_codes,
                attention_codes=attention_codes,
                low_attention_codes=low_attention_codes,
                rising_codes=rising_codes,
                projected_high_codes=projected_high_codes,
                avg_daily_steps=request.avg_daily_steps,
                age=request.age,
                requires_doctor_signal=requires_doctor,
            )
        )

    return evaluations
