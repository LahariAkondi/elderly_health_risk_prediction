"""
Single source of truth for the model's feature schema.

Imported by the dataset generator, the training pipeline, the predictor and
(later) the FastAPI request schemas, so names, types, categories and labels
cannot drift between components.

Column naming: snake_case here; the frontend uses camelCase. `record_from_patient`
converts the frontend/API shape into a model input row.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Iterable

import numpy as np
import pandas as pd

TARGET = "risk_category"
CLASSES = ["low", "moderate", "high"]  # ordinal, low -> high
CLASS_LABELS = {"low": "Low", "moderate": "Moderate", "high": "High"}

# Weight of each class in the risk index (0 = certainly Low, 100 = certainly High).
RISK_INDEX_WEIGHTS = {"low": 0.0, "moderate": 50.0, "high": 100.0}

# --- Categorical vocabularies (must match the frontend option lists) -------------
GENDERS = ["Female", "Male", "Other"]
ACTIVITY_LEVELS = ["Sedentary", "Light", "Moderate", "Active"]
SMOKING_STATUSES = ["Never", "Former", "Current"]
ALCOHOL_USE = ["None", "Moderate", "Heavy"]

CATEGORIES: dict[str, list[str]] = {
    "gender": GENDERS,
    "activity_level": ACTIVITY_LEVELS,
    "smoking_status": SMOKING_STATUSES,
    "alcohol_use": ALCOHOL_USE,
}

# --- Condition grouping -----------------------------------------------------------
# Free-text conditions from the UI are mapped to model flags. Anything unmapped
# still counts towards `condition_count`.
CONDITION_GROUPS: dict[str, list[str]] = {
    "has_hypertension": ["hypertension", "high blood pressure"],
    "has_diabetes": ["type 2 diabetes", "type 1 diabetes", "diabetes"],
    "has_heart_disease": ["coronary artery disease", "heart failure", "atrial fibrillation", "heart disease"],
    "has_lung_disease": ["copd", "asthma", "chronic obstructive pulmonary disease"],
    "has_stroke_history": ["previous stroke", "stroke"],
    "has_ckd": ["chronic kidney disease", "ckd"],
    "has_cognitive_impairment": ["cognitive impairment", "dementia", "alzheimer's disease"],
    "has_arthritis": ["osteoarthritis", "rheumatoid arthritis", "arthritis"],
    "has_osteoporosis": ["osteoporosis", "osteopenia"],
}
CONDITION_FLAGS = list(CONDITION_GROUPS)

# --- Raw input columns (what callers provide) --------------------------------------
RAW_NUMERIC = [
    "age", "height_cm", "weight_kg", "systolic_bp", "diastolic_bp", "heart_rate",
    "spo2", "glucose_mg_dl", "sleep_hours", "falls_12m", "medication_count", "condition_count",
]
RAW_BINARY = [*CONDITION_FLAGS, "lives_alone", "uses_mobility_aid"]
RAW_CATEGORICAL = list(CATEGORIES)
RAW_COLUMNS = [*RAW_NUMERIC, *RAW_BINARY, *RAW_CATEGORICAL]

# --- Model features (after derivation) --------------------------------------------
# height/weight are replaced by BMI; everything else is used directly.
NUMERIC_FEATURES = [
    "age", "bmi", "systolic_bp", "diastolic_bp", "heart_rate", "spo2",
    "glucose_mg_dl", "sleep_hours", "falls_12m", "medication_count", "condition_count",
]
BINARY_FEATURES = RAW_BINARY
CATEGORICAL_FEATURES = RAW_CATEGORICAL
MODEL_FEATURES = [*NUMERIC_FEATURES, *BINARY_FEATURES, *CATEGORICAL_FEATURES]

# Plausibility limits for inputs (mirrors frontend/src/lib/measurements.js).
INPUT_LIMITS: dict[str, tuple[float, float]] = {
    "age": (60, 120),
    "height_cm": (120, 220),
    "weight_kg": (30, 200),
    "systolic_bp": (70, 250),
    "diastolic_bp": (40, 150),
    "heart_rate": (30, 200),
    "spo2": (70, 100),
    "glucose_mg_dl": (40, 600),
    "sleep_hours": (0, 16),
    "falls_12m": (0, 20),
    "medication_count": (0, 40),
    "condition_count": (0, 40),
}


@dataclass(frozen=True)
class FeatureMeta:
    label: str
    unit: str = ""
    kind: str = "numeric"  # numeric | binary | categorical
    decimals: int = 0

    def display(self, value: Any) -> str:
        if value is None or (isinstance(value, float) and math.isnan(value)):
            return "Not recorded"
        if self.kind == "binary":
            return "Yes" if bool(value) else "No"
        if self.kind == "categorical":
            return str(value)
        v = float(value)
        text = f"{v:.{self.decimals}f}" if self.decimals else f"{round(v):d}"
        return f"{text} {self.unit}".strip() if self.unit and self.unit != "%" else f"{text}{self.unit}"


FEATURE_META: dict[str, FeatureMeta] = {
    "age": FeatureMeta("Age", "years"),
    "bmi": FeatureMeta("BMI", "kg/m²", decimals=1),
    "systolic_bp": FeatureMeta("Systolic blood pressure", "mmHg"),
    "diastolic_bp": FeatureMeta("Diastolic blood pressure", "mmHg"),
    "heart_rate": FeatureMeta("Heart rate", "bpm"),
    "spo2": FeatureMeta("Oxygen saturation (SpO₂)", "%"),
    "glucose_mg_dl": FeatureMeta("Blood glucose", "mg/dL"),
    "sleep_hours": FeatureMeta("Sleep duration", "h/night", decimals=1),
    "falls_12m": FeatureMeta("Falls in past 12 months"),
    "medication_count": FeatureMeta("Number of medications"),
    "condition_count": FeatureMeta("Number of medical conditions"),
    "has_hypertension": FeatureMeta("Hypertension", kind="binary"),
    "has_diabetes": FeatureMeta("Diabetes", kind="binary"),
    "has_heart_disease": FeatureMeta("Heart disease", kind="binary"),
    "has_lung_disease": FeatureMeta("Chronic lung disease", kind="binary"),
    "has_stroke_history": FeatureMeta("Previous stroke", kind="binary"),
    "has_ckd": FeatureMeta("Chronic kidney disease", kind="binary"),
    "has_cognitive_impairment": FeatureMeta("Cognitive impairment", kind="binary"),
    "has_arthritis": FeatureMeta("Arthritis", kind="binary"),
    "has_osteoporosis": FeatureMeta("Osteoporosis", kind="binary"),
    "lives_alone": FeatureMeta("Lives alone", kind="binary"),
    "uses_mobility_aid": FeatureMeta("Uses a mobility aid", kind="binary"),
    "gender": FeatureMeta("Gender", kind="categorical"),
    "activity_level": FeatureMeta("Activity level", kind="categorical"),
    "smoking_status": FeatureMeta("Smoking status", kind="categorical"),
    "alcohol_use": FeatureMeta("Alcohol use", kind="categorical"),
}
assert set(FEATURE_META) == set(MODEL_FEATURES), "every model feature needs metadata"


def add_derived_features(df: pd.DataFrame) -> pd.DataFrame:
    """Raw inputs -> model features. Module-level so the fitted pipeline pickles cleanly."""
    out = df.copy()
    h = pd.to_numeric(out["height_cm"], errors="coerce") / 100.0
    w = pd.to_numeric(out["weight_kg"], errors="coerce")
    out["bmi"] = (w / (h * h)).round(1)
    for col in RAW_BINARY:
        out[col] = pd.to_numeric(out[col], errors="coerce")
    for col in RAW_NUMERIC:
        out[col] = pd.to_numeric(out[col], errors="coerce")
    for col in RAW_CATEGORICAL:
        out[col] = out[col].astype("object").where(out[col].notna(), np.nan)
    return out[MODEL_FEATURES]


def conditions_to_flags(conditions: Iterable[str]) -> dict[str, int]:
    names = {c.strip().lower() for c in conditions if c and c.strip()}
    return {flag: int(any(n in names for n in aliases)) for flag, aliases in CONDITION_GROUPS.items()}


def record_from_patient(patient: dict[str, Any], measurements: dict[str, Any]) -> dict[str, Any]:
    """
    Build one raw model input row from the frontend/API shapes:
      patient:      { age, gender, heightCm, conditions[], medications[], smoking, alcohol, livesAlone, mobilityAid }
      measurements: { weightKg, systolic, diastolic, heartRate, spo2, glucose, activity, sleepHours, falls12m }
    Missing values are passed through as None and imputed by the pipeline.
    """
    conditions = [c for c in patient.get("conditions") or [] if c and str(c).strip()]
    medications = [m for m in patient.get("medications") or [] if m and str(m).strip()]
    m = measurements or {}
    row = {
        "age": patient.get("age"),
        "height_cm": patient.get("heightCm"),
        "weight_kg": m.get("weightKg"),
        "systolic_bp": m.get("systolic"),
        "diastolic_bp": m.get("diastolic"),
        "heart_rate": m.get("heartRate"),
        "spo2": m.get("spo2"),
        "glucose_mg_dl": m.get("glucose"),
        "sleep_hours": m.get("sleepHours"),
        "falls_12m": m.get("falls12m"),
        "medication_count": len(medications),
        "condition_count": len({c.strip().lower() for c in conditions}),
        "lives_alone": int(bool(patient.get("livesAlone"))),
        "uses_mobility_aid": int(bool(patient.get("mobilityAid"))),
        "gender": patient.get("gender"),
        "activity_level": m.get("activity"),
        "smoking_status": patient.get("smoking"),
        "alcohol_use": patient.get("alcohol"),
        **conditions_to_flags(conditions),
    }
    return {k: row[k] for k in RAW_COLUMNS}


def validate_record(row: dict[str, Any]) -> dict[str, str]:
    """Range/vocabulary checks on a raw input row. Returns {column: message}; None values are allowed."""
    errors: dict[str, str] = {}
    for col, (lo, hi) in INPUT_LIMITS.items():
        v = row.get(col)
        if v is None:
            continue
        try:
            fv = float(v)
        except (TypeError, ValueError):
            errors[col] = "must be a number"
            continue
        if math.isnan(fv):
            continue
        if not lo <= fv <= hi:
            errors[col] = f"must be between {lo:g} and {hi:g}"
    for col, vocab in CATEGORIES.items():
        v = row.get(col)
        if v is not None and v not in vocab:
            errors[col] = f"must be one of {', '.join(vocab)}"
    sys_bp, dia_bp = row.get("systolic_bp"), row.get("diastolic_bp")
    if sys_bp is not None and dia_bp is not None and "systolic_bp" not in errors and "diastolic_bp" not in errors:
        if float(dia_bp) >= float(sys_bp):
            errors["diastolic_bp"] = "must be lower than systolic"
    return errors
