"""
ORM -> API response dicts (camelCase). These mirror the shapes the frontend's mock
server produced (frontend/src/mocks/selectors.js), so the UI works unchanged.
"""
from __future__ import annotations

from datetime import datetime, timezone

from ..models import Assessment, Patient

INT_KEYS = ("systolic", "diastolic", "heartRate", "spo2", "glucose", "falls12m")


def as_utc(dt: datetime) -> datetime:
    """SQLite returns naive datetimes; everything is stored in UTC."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def days_since(dt: datetime, now: datetime | None = None) -> int:
    return ((now or now_utc()).date() - as_utc(dt).date()).days


def bmi_of(weight_kg: float | None, height_cm: float | None) -> float | None:
    if not weight_kg or not height_cm:
        return None
    return round(weight_kg / (height_cm / 100) ** 2, 1)


def normalize_measurements(m: dict) -> dict:
    """Store whole-number readings as ints and round decimals, keeping missing values as None."""
    out = dict(m)
    for k in INT_KEYS:
        if out.get(k) is not None:
            out[k] = int(round(out[k]))
    for k in ("weightKg", "sleepHours"):
        if out.get(k) is not None:
            out[k] = round(float(out[k]), 1)
    return out


def assessment_out(a: Assessment, previous_category: str | None = None) -> dict:
    return {
        "id": a.id,
        "patientId": a.patient_id,
        "assessedAt": as_utc(a.assessed_at),
        "vitals": a.vitals,
        "category": a.category,
        "probabilities": a.probabilities,
        "riskIndex": a.risk_index,
        "modelVersion": a.model_version,
        "previousCategory": previous_category,
    }


def current_measurements(p: Patient, latest: Assessment | None) -> dict | None:
    """Latest readings: the newest assessment, or the registration readings if those are newer."""
    reg_at = as_utc(p.measurements_recorded_at) if p.measurements else None
    if latest and (reg_at is None or as_utc(latest.assessed_at) >= reg_at):
        return {**latest.vitals, "source": "assessment", "recordedAt": as_utc(latest.assessed_at)}
    if not p.measurements:
        return None
    return {
        **p.measurements,
        "bmi": bmi_of(p.measurements.get("weightKg"), p.height_cm),
        "medicationCount": len(p.medications or []),
        "source": "registration",
        "recordedAt": reg_at,
    }


def _sorted_assessments(p: Patient) -> list[Assessment]:
    return sorted(p.assessments, key=lambda a: as_utc(a.assessed_at))


def patient_row(p: Patient, now: datetime | None = None) -> dict:
    history = _sorted_assessments(p)
    latest = history[-1] if history else None
    previous = history[-2] if len(history) > 1 else None
    return {
        "id": p.id,
        "code": p.code,
        "name": p.name,
        "age": p.age,
        "gender": p.gender,
        "phone": p.phone,
        "emergencyContact": p.emergency_contact,
        "heightCm": p.height_cm,
        "conditions": p.conditions or [],
        "medications": p.medications or [],
        "smoking": p.smoking,
        "alcohol": p.alcohol,
        "livesAlone": p.lives_alone,
        "mobilityAid": p.mobility_aid,
        "notes": p.notes,
        "measurements": {**(p.measurements or {}), "recordedAt": as_utc(p.measurements_recorded_at).isoformat()},
        "registeredAt": as_utc(p.registered_at),
        "updatedAt": as_utc(p.updated_at),
        "isSynthetic": p.is_synthetic,
        "latest": assessment_out(latest, previous.category if previous else None) if latest else None,
        "current": current_measurements(p, latest),
        "previousCategory": previous.category if previous else None,
        "assessmentCount": len(history),
        "daysSinceAssessment": days_since(latest.assessed_at, now) if latest else None,
    }


def patient_detail(p: Patient, now: datetime | None = None) -> dict:
    history = _sorted_assessments(p)
    items = [assessment_out(a, history[i - 1].category if i > 0 else None) for i, a in enumerate(history)]
    return {**patient_row(p, now), "assessments": list(reversed(items))}
