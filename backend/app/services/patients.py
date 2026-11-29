"""Patient CRUD."""
from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from ..core.errors import AppError, not_found, validation_error
from ..models import Patient
from ..schemas import PatientIn
from .serializers import normalize_measurements, now_utc
from .validation import clean_list, validate_patient


def _query():
    return select(Patient).options(selectinload(Patient.assessments))


def list_patients(db: Session) -> list[Patient]:
    return list(db.scalars(_query().order_by(Patient.name)))


def get_patient(db: Session, patient_id: int) -> Patient:
    p = db.scalars(_query().where(Patient.id == patient_id)).first()
    if p is None:
        raise not_found("patient", patient_id)
    return p


def next_code(db: Session) -> str:
    codes = db.scalars(select(Patient.code)).all()
    nums = [int(c[4:]) for c in codes if c[4:].isdigit()]
    return f"EHR-{(max(nums, default=0) + 1):04d}"


def _assert_valid(db: Session, payload: PatientIn, ignore_id: int | None = None) -> str:
    errors = validate_patient(payload)
    if errors:
        raise validation_error(errors)
    code = payload.code.strip().upper()
    clash = db.scalars(select(Patient).where(func.upper(Patient.code) == code, Patient.id != (ignore_id or -1))).first()
    if clash:
        raise AppError(
            409, "DUPLICATE_CODE", f"Patient ID {code} is already used by {clash.name}.",
            {"code": f"{code} is already in use. Choose another ID."},
        )
    return code


def _apply(p: Patient, payload: PatientIn, code: str) -> None:
    p.code = code
    p.name = " ".join(payload.name.split())
    p.age = int(payload.age)
    p.gender = payload.gender
    p.phone = (payload.phone or "").strip() or None
    p.emergency_contact = (payload.emergency_contact or "").strip() or None
    p.height_cm = round(float(payload.height_cm), 1)
    p.conditions = clean_list(payload.conditions)
    p.medications = clean_list(payload.medications)
    p.smoking = payload.smoking
    p.alcohol = payload.alcohol
    p.lives_alone = payload.lives_alone
    p.mobility_aid = payload.mobility_aid
    p.notes = (payload.notes or "").strip() or None


def create_patient(db: Session, payload: PatientIn, *, is_synthetic: bool = False, registered_at=None) -> Patient:
    code = _assert_valid(db, payload)
    now = registered_at or now_utc()
    p = Patient(is_synthetic=is_synthetic, registered_at=now, updated_at=now, measurements_recorded_at=now)
    _apply(p, payload, code)
    p.measurements = normalize_measurements(payload.measurements.model_dump(by_alias=True))
    db.add(p)
    db.commit()
    return get_patient(db, p.id)


def update_patient(db: Session, patient_id: int, payload: PatientIn) -> Patient:
    p = get_patient(db, patient_id)
    code = _assert_valid(db, payload, ignore_id=patient_id)
    _apply(p, payload, code)
    new_measurements = normalize_measurements(payload.measurements.model_dump(by_alias=True))
    if new_measurements != p.measurements:  # only re-date readings that actually changed
        p.measurements = new_measurements
        p.measurements_recorded_at = now_utc()
    p.updated_at = now_utc()
    db.commit()
    return get_patient(db, patient_id)


def delete_patient(db: Session, patient_id: int) -> None:
    p = get_patient(db, patient_id)
    db.delete(p)
    db.commit()
