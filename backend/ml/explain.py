"""
Per-prediction explanations.

What is explained
-----------------
The *risk index*: a single, bounded summary of the model's class probabilities,

    risk_index = 0 * P(low) + 50 * P(moderate) + 100 * P(high)      (0 to 100)

It is a model output, not a clinical probability.

How
---
SHAP's model-agnostic permutation explainer, run over the ORIGINAL model features
(categoricals are integer-coded for masking and decoded before the pipeline runs).
So:
  * one-hot columns are never split: "Activity level" gets one contribution;
  * contributions are in risk-index points, comparable across model types;
  * they are exactly additive:  base_value + sum(contributions) = this patient's risk index,
    where base_value is the mean risk index over a fixed background sample of
    (synthetic) training patients.

Using the same method for every candidate model keeps explanations consistent
whichever model wins selection.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
import shap

from .features import CATEGORIES, CLASSES, MODEL_FEATURES, RISK_INDEX_WEIGHTS

EXPLAINER_SEED = 0
# Model evaluations per explanation. With ~26 features this gives ~19 antithetic
# permutations: enough that repeated runs agree closely, while staying well under a second.
MAX_EVALS = 1000


def risk_index(proba: np.ndarray, classes: list[str]) -> np.ndarray:
    weights = np.array([RISK_INDEX_WEIGHTS[c] for c in classes])
    return proba @ weights


class RiskExplainer:
    def __init__(self, fitted_pipeline, background: pd.DataFrame, seed: int = EXPLAINER_SEED):
        """
        fitted_pipeline: full Pipeline (features -> preprocess -> model).
        background: model-feature frame (output of add_derived_features), no missing values.
        """
        self._model = fitted_pipeline[1:]  # skip feature derivation; we work in model-feature space
        self.classes = [str(c) for c in fitted_pipeline.classes_]
        assert set(self.classes) == set(CLASSES)
        self.seed = seed
        self._bg = self.encode(background[MODEL_FEATURES])
        self._masker = shap.maskers.Independent(self._bg, max_samples=len(self._bg))
        self.base_value = float(self._predict_index(self._bg).mean())

    # --- encoding between DataFrame (strings) and a numeric matrix for masking -------
    @staticmethod
    def encode(df: pd.DataFrame) -> np.ndarray:
        out = df[MODEL_FEATURES].copy()
        for col, vocab in CATEGORIES.items():
            codes = {v: float(i) for i, v in enumerate(vocab)}
            out[col] = out[col].map(codes)
        return out.astype(float).to_numpy()

    @staticmethod
    def decode(z: np.ndarray) -> pd.DataFrame:
        df = pd.DataFrame(z, columns=MODEL_FEATURES)
        for col, vocab in CATEGORIES.items():
            codes = df[col]
            df[col] = [vocab[int(c)] if not np.isnan(c) else np.nan for c in codes]
            df[col] = df[col].astype("object")
        return df

    def _predict_index(self, z: np.ndarray) -> np.ndarray:
        proba = self._model.predict_proba(self.decode(np.atleast_2d(z)))
        return risk_index(proba, self.classes)

    # --- public API ----------------------------------------------------------------------
    def explain(self, features: pd.DataFrame) -> list[dict]:
        """
        features: model-feature frame (one or more rows).
        Returns per row: {"base_value", "output_value", "contributions": {feature: points}}.
        """
        z = self.encode(features)
        results = []
        for i in range(len(z)):
            # A freshly seeded explainer per row makes each explanation depend only on that
            # row's inputs, so the same patient always gets the same explanation.
            explainer = shap.PermutationExplainer(self._predict_index, self._masker, seed=self.seed)
            sv = explainer(z[i : i + 1], max_evals=MAX_EVALS, silent=True)
            values = sv.values[0]
            base = float(sv.base_values[0])
            results.append({
                "base_value": base,
                "output_value": base + float(values.sum()),
                "contributions": {f: float(v) for f, v in zip(MODEL_FEATURES, values)},
            })
        return results
