import math

import pandas as pd

from ml.features import (
    FEATURE_META,
    MODEL_FEATURES,
    RAW_COLUMNS,
    add_derived_features,
    conditions_to_flags,
    record_from_patient,
    validate_record,
)

PATIENT = {
    "age": 78, "gender": "Female", "heightCm": 160, "smoking": "Former", "alcohol": "None",
    "livesAlone": True, "mobilityAid": False,
    "conditions": ["Hypertension", "Dementia", "Gout", "hypertension "],
    "medications": ["Amlodipine", "Donepezil", ""],
}
MEASUREMENTS = {
    "weightKg": 64, "systolic": 142, "diastolic": 84, "heartRate": 74, "spo2": 96,
    "glucose": 104, "activity": "Light", "sleepHours": 6.5, "falls12m": 1,
}


def test_condition_mapping_is_case_insensitive_and_grouped():
    flags = conditions_to_flags(["Heart failure", "ASTHMA", "Osteopenia", "Unknown thing"])
    assert flags["has_heart_disease"] == 1
    assert flags["has_lung_disease"] == 1
    assert flags["has_osteoporosis"] == 1
    assert flags["has_diabetes"] == 0


def test_record_from_patient_builds_complete_row():
    row = record_from_patient(PATIENT, MEASUREMENTS)
    assert list(row) == RAW_COLUMNS
    assert row["medication_count"] == 2               # blank entry ignored
    assert row["condition_count"] == 3                # duplicate "hypertension " de-duplicated
    assert row["has_hypertension"] == 1 and row["has_cognitive_impairment"] == 1
    assert row["lives_alone"] == 1 and row["uses_mobility_aid"] == 0
    assert row["activity_level"] == "Light"


def test_missing_measurements_become_none():
    row = record_from_patient(PATIENT, {**MEASUREMENTS, "glucose": None})
    assert row["glucose_mg_dl"] is None
    assert validate_record(row) == {}


def test_validate_record_ranges_vocab_and_bp():
    row = record_from_patient(PATIENT, MEASUREMENTS)
    assert validate_record({**row, "spo2": 101})["spo2"].startswith("must be between")
    assert "age" in validate_record({**row, "age": 45})
    assert "activity_level" in validate_record({**row, "activity_level": "Very active"})
    assert validate_record({**row, "diastolic_bp": 150, "systolic_bp": 140})["diastolic_bp"] == "must be lower than systolic"
    assert validate_record({**row, "heart_rate": "fast"})["heart_rate"] == "must be a number"


def test_derived_features_compute_bmi_and_order():
    row = record_from_patient(PATIENT, MEASUREMENTS)
    feats = add_derived_features(pd.DataFrame([row]))
    assert list(feats.columns) == MODEL_FEATURES
    assert feats.loc[0, "bmi"] == 25.0  # 64 / 1.6^2


def test_every_feature_has_display_metadata():
    assert set(FEATURE_META) == set(MODEL_FEATURES)
    assert FEATURE_META["spo2"].display(91) == "91%"
    assert FEATURE_META["bmi"].display(22.04) == "22.0 kg/m²"
    assert FEATURE_META["lives_alone"].display(1) == "Yes"
    assert FEATURE_META["glucose_mg_dl"].display(math.nan) == "Not recorded"
