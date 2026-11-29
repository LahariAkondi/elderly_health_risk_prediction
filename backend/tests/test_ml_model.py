"""
End-to-end model tests. Trains a small model once per session in a temp folder
(quick grids, 1,500 rows) so tests are fast and never touch ml/artifacts.
"""
import json

import pytest

from ml.features import CLASSES, MODEL_FEATURES, record_from_patient
from ml.generate_dataset import generate
from ml.predictor import InvalidInputError, ModelNotAvailableError, RiskPredictor
from ml.train import train


@pytest.fixture(scope="session")
def trained(tmp_path_factory):
    d = tmp_path_factory.mktemp("ml")
    df, meta = generate(1500, seed=11)
    data = d / "data.csv"
    df.to_csv(data, index=False)
    data.with_suffix(".meta.json").write_text(json.dumps(meta))
    model_path = d / "model.joblib"
    report = train(data, model_path, quick=True, write_docs=False, verbose=False)
    return report, RiskPredictor.load(model_path)


HIGH_RISK = record_from_patient(
    {"age": 91, "gender": "Male", "heightCm": 172, "smoking": "Current", "alcohol": "Heavy",
     "livesAlone": True, "mobilityAid": True,
     "conditions": ["COPD", "Heart failure", "Previous stroke", "Dementia", "Chronic kidney disease"],
     "medications": [f"med{i}" for i in range(9)]},
    {"weightKg": 52, "systolic": 168, "diastolic": 92, "heartRate": 101, "spo2": 89, "glucose": 230,
     "activity": "Sedentary", "sleepHours": 4.5, "falls12m": 4},
)
LOW_RISK = record_from_patient(
    {"age": 62, "gender": "Female", "heightCm": 165, "smoking": "Never", "alcohol": "None",
     "livesAlone": False, "mobilityAid": False, "conditions": [], "medications": []},
    {"weightKg": 62, "systolic": 118, "diastolic": 74, "heartRate": 64, "spo2": 98, "glucose": 90,
     "activity": "Active", "sleepHours": 7.5, "falls12m": 0},
)


def test_report_has_required_metrics(trained):
    report, _ = trained
    m = report["metrics"]
    for key in ["accuracy", "precision_macro", "recall_macro", "f1_macro", "roc_auc_ovr_macro",
                "log_loss", "quadratic_weighted_kappa", "expected_calibration_error"]:
        assert 0 <= m[key] <= (10 if key == "log_loss" else 1), key
    assert m["confusion_matrix"]["labels"] == CLASSES
    assert sum(map(sum, m["confusion_matrix"]["matrix"])) == m["test_size"]
    assert set(report["cv_results"]) == {"logistic_regression", "random_forest", "hist_gradient_boosting"}
    assert report["model_name"] in report["cv_results"]
    assert m["f1_macro"] > 0.6  # learns the generator well above chance (0.33)


def test_extreme_profiles_get_expected_categories(trained):
    _, predictor = trained
    assert predictor.predict(HIGH_RISK, explain=False)["category"] == "high"
    assert predictor.predict(LOW_RISK, explain=False)["category"] == "low"


def test_output_contract(trained):
    _, predictor = trained
    r = predictor.predict(HIGH_RISK)
    assert set(r["probabilities"]) == set(CLASSES)
    assert abs(sum(r["probabilities"].values()) - 1) < 1e-3
    assert 0 <= r["risk_index"] <= 100
    assert r["category"] == max(r["probabilities"], key=r["probabilities"].get)
    assert r["model_version"] == predictor.model_version


def test_explanation_is_additive_and_complete(trained):
    _, predictor = trained
    r = predictor.predict(HIGH_RISK)
    e = r["explanation"]
    assert {c["feature"] for c in e["contributions"]} == set(MODEL_FEATURES)
    total = e["base_value"] + sum(c["contribution"] for c in e["contributions"])
    assert abs(total - r["risk_index"]) < 0.5  # rounding only
    top = [c["feature"] for c in e["contributions"][:8]]
    assert "falls_12m" in top or "age" in top
    assert all(c["direction"] in {"increases", "decreases", "neutral"} for c in e["contributions"])


def test_explanations_are_deterministic(trained):
    _, predictor = trained
    a = predictor.predict(LOW_RISK)["explanation"]["contributions"]
    b = predictor.predict(LOW_RISK)["explanation"]["contributions"]
    assert a == b


def test_missing_values_are_imputed(trained):
    _, predictor = trained
    row = {**LOW_RISK, "glucose_mg_dl": None, "sleep_hours": None, "activity_level": None}
    r = predictor.predict(row)
    glucose = next(c for c in r["explanation"]["contributions"] if c["feature"] == "glucose_mg_dl")
    assert glucose["display_value"] == "Not recorded"


def test_invalid_input_is_rejected(trained):
    _, predictor = trained
    with pytest.raises(InvalidInputError) as exc:
        predictor.predict({**LOW_RISK, "spo2": 140})
    assert "spo2" in exc.value.errors
    with pytest.raises(InvalidInputError):
        predictor.predict({k: v for k, v in LOW_RISK.items() if k != "age"})


def test_missing_model_file_raises_clear_error(tmp_path):
    with pytest.raises(ModelNotAvailableError):
        RiskPredictor.load(tmp_path / "nope.joblib")
