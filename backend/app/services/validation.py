"""
Business validation for patient and measurement payloads.

Mirrors frontend/src/lib/patientSchema.js rule-for-rule (and message-for-message),
so the API rejects exactly what the form rejects. Errors are keyed by the form's
camelCase field names.
"""
from __future__ import annotations

import re

from ml.features import ACTIVITY_LEVELS, ALCOHOL_USE, GENDERS, SMOKING_STATUSES

from ..schemas import MeasurementsIn, PatientIn

PATIENT_CODE_PATTERN = re.compile(r"^EHR-\d{4}$")
# Same as the frontend's /^[\p{L}][\p{L}\s.'-]*$/u : a letter, then letters, spaces or . ' -
NAME_PATTERN = re.compile(r"[^\W\d_](?:[^\W\d_]|[\s.'-])*")
PHONE_PATTERN = re.compile(r"^\+?[\d\s()-]{7,20}$")

# key: (label, min, max, unit, integer)
NUMERIC_RULES: dict[str, tuple[str, float, float, str, bool]] = {
    "age": ("Age", 60, 120, "", True),
    "heightCm": ("Height", 120, 220, "cm", False),
    "weightKg": ("Weight", 30, 200, "kg", False),
    "systolic": ("Systolic BP", 70, 250, "mmHg", False),
    "diastolic": ("Diastolic BP", 40, 150, "mmHg", False),
    "heartRate": ("Heart rate", 30, 200, "bpm", False),
    "spo2": ("Oxygen saturation", 70, 100, "%", False),
    "glucose": ("Blood glucose", 40, 600, "mg/dL", False),
    "sleepHours": ("Sleep duration", 0, 16, "h/night", False),
    "falls12m": ("Falls in past 12 months", 0, 20, "", True),
}


def _fmt(n: float) -> str:
    return f"{n:g}"


def check_number(key: str, value: float | None, required: bool = True) -> str | None:
    label, lo, hi, unit, integer = NUMERIC_RULES[key]
    if value is None:
        # Lower-case only the first letter so acronyms survive ("Enter systolic BP").
        return f"Enter {label[0].lower()}{label[1:]}" if required else None
    if integer and float(value) != int(value):
        return f"{label} must be a whole number"
    if key == "age" and value < 60:
        return "This system is for adults aged 60 and over"
    if not lo <= value <= hi:
        return f"{label} must be between {_fmt(lo)} and {_fmt(hi)}{' ' + unit if unit else ''}"
    return None


def validate_measurements(m: MeasurementsIn, required: set[str] | None = None) -> dict[str, str]:
    """`required`: which measurement fields must be present (all by default)."""
    keys = ["weightKg", "systolic", "diastolic", "heartRate", "spo2", "glucose", "sleepHours", "falls12m"]
    required = set(keys) | {"activity"} if required is None else required
    values = m.model_dump(by_alias=True)
    errors: dict[str, str] = {}
    for key in keys:
        msg = check_number(key, values[key], key in required)
        if msg:
            errors[key] = msg
    s, d = values["systolic"], values["diastolic"]
    if s is not None and d is not None and "systolic" not in errors and "diastolic" not in errors and d >= s:
        errors["diastolic"] = "Diastolic must be lower than systolic"
    if values["activity"] is None:
        if "activity" in required:
            errors["activity"] = "Select an activity level"
    elif values["activity"] not in ACTIVITY_LEVELS:
        errors["activity"] = "Select an activity level"
    return errors


def validate_patient(p: PatientIn) -> dict[str, str]:
    e: dict[str, str] = {}
    code = p.code.strip().upper()
    if not code:
        e["code"] = "Enter a patient ID"
    elif not PATIENT_CODE_PATTERN.match(code):
        e["code"] = "Use the format EHR-0000"

    name = p.name.strip()
    if not name:
        e["name"] = "Enter the patient's full name"
    elif not 2 <= len(name) <= 80:
        e["name"] = "Name must be 2 to 80 characters"
    elif not NAME_PATTERN.fullmatch(name):
        e["name"] = "Use letters, spaces, apostrophes, hyphens or full stops"

    if p.gender not in GENDERS:
        e["gender"] = "Select a gender"
    if p.phone and p.phone.strip() and not PHONE_PATTERN.match(p.phone.strip()):
        e["phone"] = "Enter a valid phone number, digits and spaces only"
    if p.emergency_contact and len(p.emergency_contact) > 120:
        e["emergencyContact"] = "Keep this under 120 characters"

    for key, value in (("age", p.age), ("heightCm", p.height_cm)):
        msg = check_number(key, value)
        if msg:
            e[key] = msg

    e.update(validate_measurements(p.measurements))

    if p.smoking not in SMOKING_STATUSES:
        e["smoking"] = "Select smoking status"
    if p.alcohol not in ALCOHOL_USE:
        e["alcohol"] = "Select alcohol use"
    if len(p.conditions) > 25:
        e["conditions"] = "Record at most 25 conditions"
    if len(p.medications) > 30:
        e["medications"] = "Record at most 30 medications"
    if p.notes and len(p.notes) > 1000:
        e["notes"] = "Keep notes under 1,000 characters"
    return e


def clean_list(items: list[str], max_len: int = 60) -> list[str]:
    """Trim, collapse whitespace, drop blanks and case-insensitive duplicates (keeps first spelling)."""
    seen, out = set(), []
    for raw in items:
        v = re.sub(r"\s+", " ", (raw or "").strip())[:max_len]
        if v and v.lower() not in seen:
            seen.add(v.lower())
            out.append(v)
    return out
