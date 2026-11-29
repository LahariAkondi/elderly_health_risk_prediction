"""Risk assessments: build model input, predict + explain, attach guidance, persist."""
from __future__ import annotations

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ml.features import record_from_patient
from ml.predictor import InvalidInputError, RiskPredictor

from ..core.errors import AppError, not_found, validation_error
from ..models import Assessment, Patient
from ..schemas import MeasurementsIn
from .guidance import guidance_for
from .patients import get_patient
from .serializers import as_utc, bmi_of, normalize_measurements, now_utc
from .validation import validate_measurements

DISCLAIMER = (
    "Model output from an academic prototype trained on synthetic data. "
    "This is not a diagnosis or a clinically validated probability."
)

# Required for an assessment; the rest may be left blank and are imputed by the model.
REQUIRED_MEASUREMENTS = {"weightKg", "systolic", "diastolic", "falls12m"}

# ml.features raw column -> frontend field name (for mapping model errors back onto the form)
_RAW_TO_FIELD = {
    "weight_kg": "weightKg", "systolic_bp": "systolic", "diastolic_bp": "diastolic", "heart_rate": "heartRate",
    "spo2": "spo2", "glucose_mg_dl": "glucose", "sleep_hours": "sleepHours", "falls_12m": "falls12m",
    "activity_level": "activity", "age": "age", "height_cm": "heightCm",
}


def _patient_dict(p: Patient) -> dict:
    return {
        "age": p.age, "gender": p.gender, "heightCm": p.height_cm, "conditions": p.conditions,
        "medications": p.medications, "smoking": p.smoking, "alcohol": p.alcohol,
        "livesAlone": p.lives_alone, "mobilityAid": p.mobility_aid,
    }


def _predict(predictor: RiskPredictor | None, p: Patient, measurements: MeasurementsIn, explain: bool = True):
    if predictor is None:
        raise AppError(503, "MODEL_UNAVAILABLE",
                       "The risk model isn't loaded. Train it with `python -m ml.train`, then restart the API.")
    errors = validate_measurements(measurements, required=REQUIRED_MEASUREMENTS)
    if errors:
        raise validation_error(errors)
    m = normalize_measurements(measurements.model_dump(by_alias=True))
    row = record_from_patient(_patient_dict(p), m)
    try:
        result = predictor.predict(row, explain=explain)
    except InvalidInputError as exc:
        raise validation_error({_RAW_TO_FIELD.get(k, k): v for k, v in exc.errors.items()}) from exc
    vitals = {**m, "bmi": bmi_of(m.get("weightKg"), p.height_cm), "medicationCount": row["medication_count"]}
    guidance = guidance_for(row, vitals["bmi"])
    return row, vitals, result, guidance


def preview(db: Session, predictor: RiskPredictor | None, patient_id: int, measurements: MeasurementsIn) -> dict:
    p = get_patient(db, patient_id)
    _, _, result, guidance = _predict(predictor, p, measurements)
    return {
        "category": result["category"],
        "categoryLabel": result["category_label"],
        "probabilities": result["probabilities"],
        "riskIndex": result["risk_index"],
        "modelVersion": result["model_version"],
        "modelName": result["model_name"],
        "explanation": _camel_explanation(result["explanation"]),
        "guidance": guidance,
        "disclaimer": DISCLAIMER,
    }


def create(db: Session, predictor: RiskPredictor | None, patient_id: int, measurements: MeasurementsIn,
           notes: str | None = None, assessed_at: datetime | None = None, explain: bool = True) -> Assessment:
    p = get_patient(db, patient_id)
    row, vitals, result, guidance = _predict(predictor, p, measurements, explain=explain)
    when = as_utc(assessed_at) if assessed_at else now_utc()
    if when > now_utc():
        raise validation_error({"assessedAt": "Assessment date can't be in the future"})
    a = Assessment(
        patient_id=p.id,
        assessed_at=when,
        vitals=vitals,
        model_input=row,
        category=result["category"],
        probabilities=result["probabilities"],
        risk_index=result["risk_index"],
        explanation=_camel_explanation(result["explanation"]),
        guidance=guidance,
        model_version=result["model_version"],
        notes=(notes or "").strip() or None,
    )
    db.add(a)
    db.commit()
    db.refresh(a)
    return a


def _camel_explanation(exp: dict | None) -> dict | None:
    if exp is None:
        return None
    return {
        "method": exp["method"],
        "units": exp["units"],
        "baseValue": exp["base_value"],
        "outputValue": exp["output_value"],
        "contributions": [
            {
                "feature": c["feature"], "label": c["label"], "value": c["value"],
                "displayValue": c["display_value"], "contribution": c["contribution"], "direction": c["direction"],
            }
            for c in exp["contributions"]
        ],
    }


def list_assessments(db: Session, patient_id: int | None = None, category: str | None = None,
                     limit: int = 200, offset: int = 0) -> list[Assessment]:
    q = select(Assessment).options(selectinload(Assessment.patient)).order_by(Assessment.assessed_at.desc())
    if patient_id is not None:
        q = q.where(Assessment.patient_id == patient_id)
    if category:
        q = q.where(Assessment.category == category)
    return list(db.scalars(q.limit(limit).offset(offset)))


def previous_categories(db: Session) -> dict[int, str | None]:
    """assessment id -> previous assessment's category for the same patient, computed in one query."""
    rows = db.execute(
        select(Assessment.id, Assessment.patient_id, Assessment.category).order_by(Assessment.patient_id, Assessment.assessed_at)
    ).all()
    out, last = {}, {}
    for aid, pid, cat in rows:
        out[aid] = last.get(pid)
        last[pid] = cat
    return out


def list_item(a: Assessment, prev: str | None) -> dict:
    from .serializers import assessment_out

    return {
        **assessment_out(a, prev),
        "patient": {"id": a.patient.id, "name": a.patient.name, "code": a.patient.code, "age": a.patient.age},
    }


def get_assessment(db: Session, assessment_id: int) -> Assessment:
    a = db.scalars(
        select(Assessment).options(selectinload(Assessment.patient)).where(Assessment.id == assessment_id)
    ).first()
    if a is None:
        raise not_found("assessment", assessment_id)
    return a


def previous_assessment(db: Session, a: Assessment) -> Assessment | None:
    return db.scalars(
        select(Assessment)
        .where(Assessment.patient_id == a.patient_id, Assessment.assessed_at < a.assessed_at)
        .order_by(Assessment.assessed_at.desc())
    ).first()


def previous_category(db: Session, a: Assessment) -> str | None:
    prev = previous_assessment(db, a)
    return prev.category if prev else None


def detail(db: Session, a: Assessment) -> dict:
    from .serializers import assessment_out

    prev = previous_assessment(db, a)
    return {
        **assessment_out(a, prev.category if prev else None),
        "previous": (
            {"id": prev.id, "category": prev.category, "riskIndex": prev.risk_index, "assessedAt": as_utc(prev.assessed_at)}
            if prev else None
        ),
        "modelInput": a.model_input,
        "explanation": a.explanation,
        "guidance": a.guidance,
        "notes": a.notes,
        "patient": {"id": a.patient.id, "name": a.patient.name, "code": a.patient.code, "age": a.patient.age},
        "disclaimer": DISCLAIMER,
    }


def delete(db: Session, assessment_id: int) -> None:
    db.delete(get_assessment(db, assessment_id))
    db.commit()
