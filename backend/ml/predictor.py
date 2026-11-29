"""
Load the trained model artefact and make explained predictions.

    from ml.predictor import RiskPredictor
    predictor = RiskPredictor.load()                 # ml/artifacts/model.joblib
    result = predictor.predict(raw_row)              # raw_row: dict of features.RAW_COLUMNS
    result = predictor.predict(raw_row, explain=False)

Output (see `PredictionResult` keys):
  category          "low" | "moderate" | "high"  (argmax of the class probabilities)
  probabilities     model's class-membership scores, summing to 1. NOT clinical probabilities.
  risk_index        0–100: 50·P(moderate) + 100·P(high)
  explanation       base_value + Σ contributions = risk_index (see ml/explain.py)
"""
from __future__ import annotations

import math
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from .explain import RiskExplainer, risk_index
from .features import CLASS_LABELS, CLASSES, FEATURE_META, MODEL_FEATURES, RAW_COLUMNS, add_derived_features, validate_record

ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"
DEFAULT_MODEL_PATH = ARTIFACT_DIR / "model.joblib"


class InvalidInputError(ValueError):
    def __init__(self, errors: dict[str, str]):
        super().__init__("; ".join(f"{k} {v}" for k, v in errors.items()))
        self.errors = errors


class ModelNotAvailableError(RuntimeError):
    pass


def _clean(value: Any) -> Any:
    if isinstance(value, float) and math.isnan(value):
        return None
    if hasattr(value, "item"):  # numpy scalar
        return value.item()
    return value


class RiskPredictor:
    def __init__(self, bundle: dict):
        self.bundle = bundle
        self.pipeline = bundle["pipeline"]
        self.classes = [str(c) for c in self.pipeline.classes_]
        self.model_version: str = bundle["model_version"]
        self.model_name: str = bundle["model_name"]
        self.model_label: str = bundle["model_label"]
        self._explainer: RiskExplainer | None = None

    @classmethod
    def load(cls, path: Path | str = DEFAULT_MODEL_PATH) -> "RiskPredictor":
        path = Path(path)
        if not path.exists():
            raise ModelNotAvailableError(f"No trained model at {path}. Run `python -m ml.train` first.")
        return cls(joblib.load(path))

    @property
    def explainer(self) -> RiskExplainer:
        if self._explainer is None:  # built lazily; cheap, but not needed for batch scoring
            self._explainer = RiskExplainer(self.pipeline, self.bundle["background"])
        return self._explainer

    def info(self) -> dict:
        b = self.bundle
        return {
            "model_version": b["model_version"],
            "model_name": b["model_name"],
            "model_label": b["model_label"],
            "trained_at": b["trained_at"],
            "classes": self.classes,
            "features": MODEL_FEATURES,
            "metrics": b["metrics"],
            "cv_results": b["cv_results"],
            "global_importance": b["global_importance"],
            "dataset": b["dataset"],
            "synthetic_data": True,
        }

    def predict(self, row: dict[str, Any], explain: bool = True, top_n: int | None = None) -> dict:
        return self.predict_many([row], explain=explain, top_n=top_n)[0]

    def predict_many(self, rows: list[dict[str, Any]], explain: bool = True, top_n: int | None = None) -> list[dict]:
        for row in rows:
            missing = [c for c in RAW_COLUMNS if c not in row]
            if missing:
                raise InvalidInputError({c: "is required (use None if not recorded)" for c in missing})
            errors = validate_record(row)
            if errors:
                raise InvalidInputError(errors)

        raw = pd.DataFrame([{c: r[c] for c in RAW_COLUMNS} for r in rows])
        proba = self.pipeline.predict_proba(raw)
        index = risk_index(proba, self.classes)
        features = add_derived_features(raw)
        explanations = self.explainer.explain(features) if explain else [None] * len(rows)

        results = []
        for i in range(len(rows)):
            probs = {c: float(proba[i][j]) for j, c in enumerate(self.classes)}
            category = max(probs, key=probs.get)
            result = {
                "category": category,
                "category_label": CLASS_LABELS[category],
                "probabilities": {c: round(probs[c], 4) for c in CLASSES},
                "risk_index": round(float(index[i]), 1),
                "model_version": self.model_version,
                "model_name": self.model_label,
                "explanation": None,
            }
            if explanations[i] is not None:
                result["explanation"] = self._format_explanation(features.iloc[i], explanations[i], top_n)
            results.append(result)
        return results

    @staticmethod
    def _format_explanation(feature_row: pd.Series, exp: dict, top_n: int | None) -> dict:
        items = []
        for name, points in exp["contributions"].items():
            meta = FEATURE_META[name]
            value = _clean(feature_row[name])
            items.append({
                "feature": name,
                "label": meta.label,
                "value": value,
                "display_value": meta.display(value),
                "contribution": round(points, 2),
                "direction": "increases" if points > 0.05 else "decreases" if points < -0.05 else "neutral",
            })
        items.sort(key=lambda d: abs(d["contribution"]), reverse=True)
        return {
            "method": "SHAP permutation explainer (model-agnostic) on the risk index",
            "units": "risk-index points (0–100 scale)",
            "base_value": round(exp["base_value"], 2),
            "output_value": round(exp["output_value"], 2),
            "contributions": items[:top_n] if top_n else items,
        }
