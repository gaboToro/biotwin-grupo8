"""Genera y carga 600 casos clínicos sintéticos anonimizados en clinical_rag_cases (DOC-06).

Uso:
    python -m scripts.seed_rag_cases
"""

import sys
import time
from dataclasses import dataclass

from app.core.config import Settings, get_settings
from app.core.database import get_db_connection
from app.core.schemas import BodyZoneId, HealthStatus
from app.rag.embeddings import embed_clinical_text
from app.rag.schema import apply_rag_schema

# Bloqueo consultivo transaccional para evitar carreras entre réplicas en HA (ADR-05)
_SEED_ADVISORY_LOCK_ID = 84192002

CITATIONS: tuple[str, ...] = (
    "Shamanna et al., 2024 - Scientific Reports (Digital Twin Metabolic Outcomes)",
    "Paluch et al., 2022 - The Lancet Public Health (Daily Steps & Mortality)",
    "Paluch et al., 2023 - Circulation (Daily Steps & Cardiovascular Risk)",
    "Katsoulakis et al., 2024 - npj Digital Medicine (Digital Twins for Health)",
    "Hibbard & Greene, 2013 - Health Affairs (Patient Activation)",
    "Delbanco et al., 2012 - Annals of Internal Medicine (OpenNotes Study)",
)

AGE_BUCKETS: tuple[str, ...] = (
    "adulto joven 20-29",
    "adulto 30-39",
    "adulto 40-49",
    "adulto 50-59",
    "adulto mayor 60+",
)

STEP_PROFILES: tuple[tuple[str, str], ...] = (
    ("sedentario pasos <4000", "actividad física baja"),
    ("moderado pasos 4000-6999", "actividad física moderada"),
    ("activo pasos 7000-9500", "caminata regular diaria"),
    ("muy activo pasos >9500", "rutina activa sostenida"),
    ("en ascenso rising pasos", "progreso gradual de caminata"),
)

# Variaciones clínicas seguras (0 diagnósticos, 0 medicamentos) por (zona, nivel de riesgo)
SCENARIO_LIBRARY: dict[tuple[BodyZoneId, HealthStatus], tuple[tuple[str, str, str, str], ...]] = {
    ("HEART", "OPTIMAL"): (
        (
            "bp presion optimal corazon activo",
            "Tu presión arterial se mantiene dentro del rango saludable.",
            "Mantén tus caminatas diarias | Sostener entre 6,000 y 8,000 pasos protege tu corazón.",
            CITATIONS[2],
        ),
        (
            "bp triglycerides optimal corazon descanso",
            "Tus indicadores cardiovasculares reflejan un buen equilibrio preventivo.",
            "Cuida tu horario de sueño | Dormir 7 a 8 horas apoya una presión arterial estable.",
            CITATIONS[1],
        ),
    ),
    ("HEART", "ATTENTION"): (
        (
            "bp presion attention corazon sal",
            "Tu presión arterial salió ligeramente elevada; pequeños ajustes diarios ayudan.",
            (
                "Modera el exceso de sal | "
                "Preferir alimentos frescos apoya una presión más equilibrada."
            ),
            CITATIONS[2],
        ),
        (
            "triglycerides grasas bp attention corazon rising",
            "Tus grasas en sangre y tensión muestran una elevación leve en seguimiento.",
            "Camina 8,000 pasos al día | La actividad constante reduce el riesgo cardiovascular.",
            CITATIONS[2],
        ),
    ),
    ("HEART", "HIGH"): (
        (
            "bp presion high corazon cita medico",
            "Tu presión arterial superó el umbral alto y requiere revisión médica oportuna.",
            "Agenda una cita médica prioritaria | Comparte tus mediciones recientes con un médico.",
            CITATIONS[3],
        ),
        (
            "triglycerides bp high corazon alerta medico",
            "Tus indicadores cardiovasculares salieron en nivel alto y necesitan control médico.",
            "Solicita evaluación cardiovascular | Lleva tu historial de exámenes a tu médico.",
            CITATIONS[3],
        ),
    ),
    ("METABOLISM", "OPTIMAL"): (
        (
            "glucose hba1c optimal metabolismo agua",
            "Tu azúcar y grasas en sangre se mantienen dentro de la meta preventiva.",
            "Prioriza agua pura cada día | Mantener buena hidratación cuida tu metabolismo.",
            CITATIONS[0],
        ),
        (
            "glucose triglycerides optimal metabolismo pasos",
            "Tus indicadores metabólicos muestran un balance saludable constante.",
            "Sostén tu meta de pasos | Caminar a diario mantiene estable tu energía y glucosa.",
            CITATIONS[0],
        ),
    ),
    ("METABOLISM", "ATTENTION"): (
        (
            "glucose azucar hba1c attention metabolismo rising pasos",
            "Tu azúcar y grasas salieron un poco altos. Estos hábitos ayudan a bajarlos:",
            "Camina 8,000 pasos al día | Ayuda a bajar tu azúcar y grasas en unos 3 meses.",
            CITATIONS[0],
        ),
        (
            "glucose triglycerides attention metabolismo bebidas agua",
            "Tu perfil metabólico muestra una elevación leve con buen margen de mejora.",
            "Cambia las bebidas dulces por agua | Hábito con mayor impacto en casos similares.",
            CITATIONS[0],
        ),
    ),
    ("METABOLISM", "HIGH"): (
        (
            "glucose hba1c high metabolismo cita medico",
            "Tu glucosa o HbA1c están en rango alto y requieren acompañamiento médico pronto.",
            "Agenda control médico | Comparte estos resultados con tu médico de cabecera.",
            CITATIONS[3],
        ),
        (
            "triglycerides glucose high metabolismo alerta medico",
            "Tus valores metabólicos superaron el umbral alto y ameritan evaluación clínica.",
            (
                "Acude a valoración profesional | "
                "Lleva tus exámenes para un plan seguro y personalizado."
            ),
            CITATIONS[3],
        ),
    ),
    ("KIDNEYS", "OPTIMAL"): (
        (
            "creatinine creatinina optimal rinones agua hidratacion",
            "Tu creatinina refleja una filtración renal dentro del rango esperado.",
            "Hidratación constante con agua pura | Beber agua durante el día apoya tus riñones.",
            CITATIONS[4],
        ),
        (
            "creatinine optimal rinones preventivo controles",
            "Tus indicadores renales se mantienen estables y en meta preventiva.",
            "Conserva hábitos de hidratación | Evita excesos de bebidas azucaradas o energéticas.",
            CITATIONS[5],
        ),
    ),
    ("KIDNEYS", "ATTENTION"): (
        (
            "creatinine creatinina attention rinones hidratacion sodio",
            "Tu creatinina salió ligeramente sobre la meta y conviene reforzar cuidados diarios.",
            (
                "Prioriza hidratación con agua | "
                "Distribuir vasos de agua al día favorece el equilibrio renal."
            ),
            CITATIONS[4],
        ),
        (
            "creatinine attention rinones rising sal",
            "Tu indicador renal muestra una variación leve que amerita seguimiento preventivo.",
            (
                "Modera el sodio en comidas | "
                "Reducir sal añadida cuida el trabajo diario de tus riñones."
            ),
            CITATIONS[4],
        ),
    ),
    ("KIDNEYS", "HIGH"): (
        (
            "creatinine creatinina high rinones cita medico",
            "Tu creatinina superó el rango alto y requiere evaluación médica profesional.",
            "Agenda consulta médica | Un profesional debe valorar tus resultados renales.",
            CITATIONS[3],
        ),
        (
            "creatinine high rinones alerta medico",
            "Se detectó un valor renal elevado que necesita seguimiento médico oportuno.",
            "Solicita control clínico | Lleva tu examen reciente para evaluación especializada.",
            CITATIONS[3],
        ),
    ),
    ("MUSCLE", "OPTIMAL"): (
        (
            "muscle musculo optimal pasos activo fuerza",
            "Tu constancia de movimiento diario mantiene tu sistema muscular activo y fuerte.",
            "Mantén tu racha de 5 días | Sostener tus caminatas protege tu masa muscular.",
            CITATIONS[1],
        ),
        (
            "muscle musculo optimal activo caminar",
            "Tu promedio de pasos refleja un nivel de actividad física muy favorable.",
            (
                "Alterna caminata con movilidad | "
                "Estirar 5 minutos al terminar mejora tu recuperación."
            ),
            CITATIONS[1],
        ),
    ),
    ("MUSCLE", "ATTENTION"): (
        (
            "muscle musculo attention pasos sedentario caminar",
            "Tus pasos diarios están por debajo de la meta preventiva de 8,000 pasos.",
            "Suma caminatas cortas de 15 minutos | Caminar tras las comidas acerca tu meta diaria.",
            CITATIONS[1],
        ),
        (
            "muscle musculo attention sedentario pausas",
            "Aumentar gradualmente tu movimiento diario fortalecerá tu energía y masa muscular.",
            "Haz pausas activas cada 2 horas | Levantarte y caminar unos minutos activa tu cuerpo.",
            CITATIONS[2],
        ),
    ),
    ("MUSCLE", "HIGH"): (
        (
            "muscle musculo high alerta medico preventivo",
            "Antes de incrementar la exigencia física conviene realizar una valoración médica.",
            "Consulta preventiva previa | Acuerda con tu médico un progreso seguro de actividad.",
            CITATIONS[3],
        ),
        (
            "muscle musculo high cita medico",
            "Prioriza una evaluación profesional para retomar actividad física con seguridad.",
            (
                "Plan de actividad guiado | "
                "Inicia con caminatas suaves una vez autorizado por tu médico."
            ),
            CITATIONS[3],
        ),
    ),
}


@dataclass(frozen=True)
class SyntheticRagCase:
    """Registro sintético anonimizado listo para insertar en clinical_rag_cases."""

    case_code: str
    body_zone: BodyZoneId
    risk_level: HealthStatus
    embedding: list[float]
    plain_explanation: str
    habit_recommendation: str
    medical_citation: str


def generate_synthetic_clinical_cases(
    total_cases: int = 600,
    settings: Settings | None = None,
) -> list[SyntheticRagCase]:
    """Genera entre 500 y 1,000 perfiles clínicos sintéticos balanceados (DOC-06)."""
    cfg = settings or Settings(_env_file=None, EMBEDDING_PROVIDER="local")
    zone_risk_pairs = list(SCENARIO_LIBRARY.keys())
    cases: list[SyntheticRagCase] = []

    for idx in range(total_cases):
        zone, risk = zone_risk_pairs[idx % len(zone_risk_pairs)]
        variants = SCENARIO_LIBRARY[(zone, risk)]
        variant_idx = (idx // len(zone_risk_pairs)) % len(variants)
        keywords, explanation, habit, citation = variants[variant_idx]
        age_bucket = AGE_BUCKETS[(idx // 12) % len(AGE_BUCKETS)]
        step_kw, step_desc = STEP_PROFILES[(idx // 60) % len(STEP_PROFILES)]

        semantic_profile = (
            f"zona {zone.lower()} riesgo {risk.lower()} {keywords} "
            f"{age_bucket} {step_kw} {step_desc} perfil_{idx:04d}"
        )
        vector = embed_clinical_text(semantic_profile, cfg)
        cases.append(
            SyntheticRagCase(
                case_code=f"BT-{zone[:3]}-{risk[:3]}-{idx + 1:04d}",
                body_zone=zone,
                risk_level=risk,
                embedding=vector,
                plain_explanation=explanation,
                habit_recommendation=habit,
                medical_citation=citation,
            )
        )

    return cases


def seed_database(
    settings: Settings | None = None,
    *,
    total_cases: int = 600,
) -> int:
    """Crea el esquema vectorial y carga los casos sintéticos de forma idempotente y segura."""
    cfg = settings or get_settings()

    insert_sql = """
        INSERT INTO clinical_rag_cases (
            case_code,
            body_zone,
            risk_level,
            embedding,
            plain_explanation,
            habit_recommendation,
            medical_citation
        )
        VALUES (%s, %s, %s, %s::vector, %s, %s, %s)
        ON CONFLICT (case_code) DO NOTHING;
    """

    with get_db_connection(cfg, register_pgvector=False) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT pg_advisory_xact_lock(%s);", (_SEED_ADVISORY_LOCK_ID,))
            apply_rag_schema(cur)
            cur.execute("SELECT COUNT(*) FROM clinical_rag_cases;")
            row = cur.fetchone()
            existing = int(row[0]) if row else 0
            if existing >= total_cases:
                conn.commit()
                return existing

            cases = generate_synthetic_clinical_cases(total_cases=total_cases, settings=cfg)
            rows = [
                (
                    case.case_code,
                    case.body_zone,
                    case.risk_level,
                    "[" + ",".join(f"{v:.6f}" for v in case.embedding) + "]",
                    case.plain_explanation,
                    case.habit_recommendation,
                    case.medical_citation,
                )
                for case in cases
            ]
            cur.executemany(insert_sql, rows)
            cur.execute("SELECT COUNT(*) FROM clinical_rag_cases;")
            row = cur.fetchone()
            total_stored = int(row[0]) if row else 0
        conn.commit()

    return total_stored


def seed_on_startup(
    settings: Settings | None = None,
    *,
    total_cases: int = 600,
    max_attempts: int = 5,
    retry_delay_seconds: float = 2.0,
) -> int | None:
    """Ejecuta el seed idempotente al arrancar el contenedor con reintentos y respaldo ADR-03."""
    cfg = settings or get_settings()
    if not cfg.auto_seed_rag:
        print("[seed_rag_cases] AUTO_SEED_RAG=false; se omite el sembrado automático al inicio.")
        return None

    last_error: Exception | None = None
    for attempt in range(1, max_attempts + 1):
        try:
            stored = seed_database(cfg, total_cases=total_cases)
            print(
                f"[seed_rag_cases] clinical_rag_cases listo con {stored} "
                "perfiles clínicos sintéticos."
            )
            return stored
        except Exception as exc:
            last_error = exc
            print(
                f"[seed_rag_cases] Base de datos no disponible al iniciar "
                f"(intento {attempt}/{max_attempts}: {type(exc).__name__})."
            )
            if attempt < max_attempts:
                time.sleep(retry_delay_seconds)

    if cfg.enable_template_fallback:
        print(
            "[seed_rag_cases] Continuando en modo fallback determinista (ADR-03) "
            "porque ENABLE_TEMPLATE_FALLBACK=true."
        )
        return None

    if last_error is not None:
        raise last_error
    return None


if __name__ == "__main__":
    if "--startup" in sys.argv:
        seed_on_startup()
    else:
        stored = seed_database()
        print(
            f"[seed_rag_cases] clinical_rag_cases listo con {stored} "
            "perfiles clínicos sintéticos."
        )
