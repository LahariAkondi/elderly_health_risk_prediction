"""
Preprocessing + model pipeline definitions.

Pipeline (raw input row -> class probabilities):
  1. features    add_derived_features: BMI from height/weight, type coercion, column order
  2. preprocess  numeric: median impute + standardise
                 binary:  most-frequent impute
                 categorical: most-frequent impute + one-hot (fixed vocabularies)
  3. model       one of the candidate classifiers below

All candidates use class_weight="balanced" because the High class is the smallest
and, for a screening-style tool, missing High cases is the costlier error.
"""
from __future__ import annotations

from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer, OneHotEncoder, StandardScaler

from .features import (
    BINARY_FEATURES,
    CATEGORICAL_FEATURES,
    CATEGORIES,
    NUMERIC_FEATURES,
    add_derived_features,
)

RANDOM_STATE = 42


def build_preprocessor() -> ColumnTransformer:
    numeric = Pipeline([
        ("impute", SimpleImputer(strategy="median")),
        ("scale", StandardScaler()),
    ])
    binary = SimpleImputer(strategy="most_frequent")
    categorical = Pipeline([
        ("impute", SimpleImputer(strategy="most_frequent")),
        ("onehot", OneHotEncoder(
            categories=[CATEGORIES[c] for c in CATEGORICAL_FEATURES],
            handle_unknown="ignore",
            sparse_output=False,
        )),
    ])
    return ColumnTransformer(
        [
            ("num", numeric, NUMERIC_FEATURES),
            ("bin", binary, BINARY_FEATURES),
            ("cat", categorical, CATEGORICAL_FEATURES),
        ],
        verbose_feature_names_out=False,
    )


def build_pipeline(estimator) -> Pipeline:
    return Pipeline([
        ("features", FunctionTransformer(add_derived_features, validate=False)),
        ("preprocess", build_preprocessor()),
        ("model", estimator),
    ])


# Candidates in order of increasing complexity. When cross-validated scores are
# within TIE_TOLERANCE of the best, the simpler model wins.
TIE_TOLERANCE = 0.005

CANDIDATES = {
    "logistic_regression": {
        "label": "Multinomial logistic regression",
        "estimator": LogisticRegression(max_iter=2000, class_weight="balanced"),
        "param_grid": {"model__C": [0.1, 1.0, 10.0]},
    },
    "random_forest": {
        "label": "Random forest",
        "estimator": RandomForestClassifier(
            n_estimators=300, class_weight="balanced", random_state=RANDOM_STATE, n_jobs=-1
        ),
        "param_grid": {"model__max_depth": [None, 14], "model__min_samples_leaf": [1, 5]},
    },
    "hist_gradient_boosting": {
        "label": "Histogram gradient boosting",
        "estimator": HistGradientBoostingClassifier(class_weight="balanced", random_state=RANDOM_STATE),
        "param_grid": {
            "model__learning_rate": [0.05, 0.1],
            "model__max_depth": [None, 6],
            "model__max_iter": [200, 400],
        },
    },
}
