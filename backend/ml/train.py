"""
Train, select, evaluate and save the risk model.

    python -m ml.train                 # uses ml/data/synthetic_elderly_health.csv (generated if missing)
    python -m ml.train --quick         # smaller grids, for a fast smoke run

Steps
  1. Stratified 80/20 train/test split (seed 42). The test set is used exactly once.
  2. For each candidate: 5-fold stratified CV grid search on the TRAIN split, scored by macro-F1.
  3. Select the best CV macro-F1; within TIE_TOLERANCE, prefer the simpler model.
  4. Evaluate the refitted winner on the test split.
  5. Global importance: permutation importance (macro-F1 drop) and mean |SHAP| on test rows.
  6. Save ml/artifacts/model.joblib + metrics.json, and regenerate docs/MODEL_CARD.md.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.inspection import permutation_importance
from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split

from .evaluate import evaluate
from .explain import RiskExplainer
from .features import CLASSES, FEATURE_META, MODEL_FEATURES, RAW_COLUMNS, TARGET, add_derived_features
from .generate_dataset import DEFAULT_OUT, generate, load_dataset
from .pipeline import CANDIDATES, RANDOM_STATE, TIE_TOLERANCE, build_pipeline
from .predictor import ARTIFACT_DIR, DEFAULT_MODEL_PATH

DOCS_DIR = Path(__file__).resolve().parents[2] / "docs"
BACKGROUND_SIZE = 60
SHAP_IMPORTANCE_ROWS = 200


def _select(cv_results: dict) -> str:
    best = max(r["cv_f1_macro"] for r in cv_results.values())
    for name in CANDIDATES:  # ordered simplest -> most complex
        if cv_results[name]["cv_f1_macro"] >= best - TIE_TOLERANCE:
            return name
    raise RuntimeError("unreachable")


def train(data_path: Path = DEFAULT_OUT, out_path: Path = DEFAULT_MODEL_PATH, quick: bool = False,
          write_docs: bool = True, verbose: bool = True) -> dict:
    log = print if verbose else (lambda *a, **k: None)
    t_start = time.time()

    if not data_path.exists():
        log(f"Dataset not found at {data_path}; generating it.")
        df, meta = generate()
        data_path.parent.mkdir(parents=True, exist_ok=True)
        df.to_csv(data_path, index=False)
        data_path.with_suffix(".meta.json").write_text(json.dumps(meta, indent=2))
    df = load_dataset(data_path)
    data_hash = hashlib.sha256(data_path.read_bytes()).hexdigest()[:8]

    X, y = df[RAW_COLUMNS], df[TARGET]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=RANDOM_STATE
    )
    log(f"Data: {len(df):,} synthetic rows ({len(X_train):,} train / {len(X_test):,} test), hash {data_hash}")

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    cv_results, searches = {}, {}
    for name, spec in CANDIDATES.items():
        grid = spec["param_grid"]
        if quick:
            grid = {k: v[:1] for k, v in grid.items()}
        t0 = time.time()
        search = GridSearchCV(
            build_pipeline(clone(spec["estimator"])),
            grid,
            cv=cv,
            scoring={"f1_macro": "f1_macro", "accuracy": "accuracy", "balanced_accuracy": "balanced_accuracy"},
            refit="f1_macro",
            n_jobs=-1,
        )
        search.fit(X_train, y_train)
        i = search.best_index_
        res = search.cv_results_
        cv_results[name] = {
            "label": spec["label"],
            "cv_f1_macro": float(res["mean_test_f1_macro"][i]),
            "cv_f1_macro_std": float(res["std_test_f1_macro"][i]),
            "cv_accuracy": float(res["mean_test_accuracy"][i]),
            "cv_balanced_accuracy": float(res["mean_test_balanced_accuracy"][i]),
            "best_params": {k.replace("model__", ""): v for k, v in search.best_params_.items()},
            "fit_seconds": round(time.time() - t0, 1),
        }
        searches[name] = search
        r = cv_results[name]
        log(f"  {spec['label']:<34} CV macro-F1 {r['cv_f1_macro']:.4f} +/- {r['cv_f1_macro_std']:.4f}  {r['best_params']}")

    winner = _select(cv_results)
    pipeline = searches[winner].best_estimator_
    classes = [str(c) for c in pipeline.classes_]
    log(f"Selected: {CANDIDATES[winner]['label']}")

    # --- Test-set evaluation (single use) -------------------------------------------
    proba = pipeline.predict_proba(X_test)
    proba = proba[:, [classes.index(c) for c in CLASSES]]  # reorder to low, moderate, high
    y_pred = np.array(CLASSES)[proba.argmax(axis=1)]
    metrics = evaluate(y_test, y_pred, proba, CLASSES)
    log(f"Test: accuracy {metrics['accuracy']:.4f}, macro-F1 {metrics['f1_macro']:.4f}, "
        f"QWK {metrics['quadratic_weighted_kappa']:.4f}, ROC-AUC {metrics['roc_auc_ovr_macro']:.4f}")

    # --- Global importance ------------------------------------------------------------
    feats_test = add_derived_features(X_test)
    perm = permutation_importance(
        pipeline[1:], feats_test, y_test, scoring="f1_macro", n_repeats=5, random_state=RANDOM_STATE, n_jobs=-1
    )
    feats_train = add_derived_features(X_train)
    background = feats_train.dropna().sample(BACKGROUND_SIZE, random_state=RANDOM_STATE)
    explainer = RiskExplainer(pipeline, background)
    shap_rows = feats_test.sample(min(SHAP_IMPORTANCE_ROWS, len(feats_test)), random_state=RANDOM_STATE)
    t0 = time.time()
    exps = explainer.explain(shap_rows)
    mean_abs = {f: float(np.mean([abs(e["contributions"][f]) for e in exps])) for f in MODEL_FEATURES}
    log(f"SHAP importance on {len(shap_rows)} test rows in {time.time() - t0:.1f}s")
    global_importance = sorted(
        [
            {
                "feature": f,
                "label": FEATURE_META[f].label,
                "mean_abs_shap": round(mean_abs[f], 3),
                "permutation_importance": round(float(perm.importances_mean[i]), 4),
                "permutation_importance_std": round(float(perm.importances_std[i]), 4),
            }
            for i, f in enumerate(MODEL_FEATURES)
        ],
        key=lambda d: d["mean_abs_shap"],
        reverse=True,
    )

    trained_at = datetime.now(timezone.utc)
    version = f"{trained_at:%Y.%m.%d}-{winner.replace('_', '-')}-{data_hash}"
    dataset_meta = json.loads(data_path.with_suffix(".meta.json").read_text()) if data_path.with_suffix(".meta.json").exists() else {}
    dataset_info = {
        "file": data_path.name,
        "rows": len(df),
        "train_rows": len(X_train),
        "test_rows": len(X_test),
        "sha256_prefix": data_hash,
        "class_counts": df[TARGET].value_counts().reindex(CLASSES).astype(int).to_dict(),
        "synthetic": True,
        "generator_seed": dataset_meta.get("seed"),
    }

    bundle = {
        "pipeline": pipeline,
        "background": background,
        "model_name": winner,
        "model_label": CANDIDATES[winner]["label"],
        "model_version": version,
        "trained_at": trained_at.isoformat(),
        "classes": CLASSES,
        "features": MODEL_FEATURES,
        "raw_columns": RAW_COLUMNS,
        "metrics": metrics,
        "cv_results": cv_results,
        "global_importance": global_importance,
        "dataset": dataset_info,
        "explainer_base_value": explainer.base_value,
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, out_path, compress=3)

    report = {k: v for k, v in bundle.items() if k not in ("pipeline", "background")}
    report["total_seconds"] = round(time.time() - t_start, 1)
    (out_path.parent / "metrics.json").write_text(json.dumps(report, indent=2))
    if write_docs:
        DOCS_DIR.mkdir(exist_ok=True)
        (DOCS_DIR / "MODEL_CARD.md").write_text(render_model_card(report), encoding="utf-8")
    log(f"Saved {out_path} (version {version}) in {report['total_seconds']}s")
    return report


def _pct(x: float) -> str:
    return f"{x * 100:.1f}%"


def render_model_card(r: dict) -> str:
    m = r["metrics"]
    cm = m["confusion_matrix"]["matrix"]
    labels = [c.capitalize() for c in m["confusion_matrix"]["labels"]]
    cv_rows = "\n".join(
        f"| {v['label']}{' **(selected)**' if k == r['model_name'] else ''} | {v['cv_f1_macro']:.3f} ± {v['cv_f1_macro_std']:.3f} "
        f"| {v['cv_accuracy']:.3f} | {v['cv_balanced_accuracy']:.3f} | `{json.dumps(v['best_params'])}` |"
        for k, v in r["cv_results"].items()
    )
    per_class = "\n".join(
        f"| {c.capitalize()} | {d['precision']:.3f} | {d['recall']:.3f} | {d['f1']:.3f} | {d['support']} |"
        for c, d in m["per_class"].items()
    )
    cm_rows = "\n".join(f"| **{labels[i]}** | " + " | ".join(str(v) for v in row) + " |" for i, row in enumerate(cm))
    imp_rows = "\n".join(
        f"| {i + 1} | {g['label']} | {g['mean_abs_shap']:.2f} | {g['permutation_importance']:.4f} |"
        for i, g in enumerate(r["global_importance"][:12])
    )
    return f"""# Model card: Elderly health risk classifier

> Generated by `python -m ml.train` on {r['trained_at'][:10]}. Do not edit by hand; re-run training instead.

**Version:** `{r['model_version']}`
**Algorithm:** {r['model_label']} (scikit-learn), selected by cross-validation from three candidates.

## Intended use

An **academic prototype** that sorts adults aged 60 and over into a *Low / Moderate / High* composite
health-risk category and explains which inputs drove the result.

**Not intended for** diagnosis, treatment decisions, triage or any clinical use. The model has never
been trained or tested on real patient data, and it has **no clinical validation**.

## Training data

- **Synthetic only.** {r['dataset']['rows']:,} rows from `ml/generate_dataset.py` (seed {r['dataset']['generator_seed']}); see [DATASET.md](DATASET.md).
- The target is a *composite synthetic risk category* produced by a hand-weighted rule plus noise. It is not a real
  clinical outcome such as hospitalisation, falls or mortality.
- Class counts: {", ".join(f"{k.capitalize()} {v:,}" for k, v in r['dataset']['class_counts'].items())}.
- Split: stratified 80/20, giving {r['dataset']['train_rows']:,} training and {r['dataset']['test_rows']:,} test rows. Model selection used only the training split.

## Model outputs

| Output | Definition |
|---|---|
| Predicted category | The class with the highest model score |
| Class scores | `predict_proba` outputs for Low, Moderate and High (summing to 1). These are model scores, **not** clinical probabilities. |
| Risk index (0–100) | `50 × P(Moderate) + 100 × P(High)`. A single summary of the class scores. |
| Explanation | SHAP permutation values over the original features, in risk-index points. `base value + Σ contributions = risk index`. |

## Model selection (5-fold stratified CV on the training split)

| Candidate | Macro-F1 (mean ± sd) | Accuracy | Balanced accuracy | Best hyperparameters |
|---|---|---|---|---|
{cv_rows}

All candidates use `class_weight="balanced"`. Ties within {TIE_TOLERANCE} macro-F1 go to the simpler model.

## Test-set performance (held-out {m['test_size']:,} rows, used once)

| Metric | Value |
|---|---|
| Accuracy | {m['accuracy']:.3f} |
| Balanced accuracy | {m['balanced_accuracy']:.3f} |
| Macro precision / recall / F1 | {m['precision_macro']:.3f} / {m['recall_macro']:.3f} / {m['f1_macro']:.3f} |
| Weighted F1 | {m['f1_weighted']:.3f} |
| Quadratic weighted kappa (ordinal agreement) | {m['quadratic_weighted_kappa']:.3f} |
| ROC-AUC (one-vs-rest, macro) | {m['roc_auc_ovr_macro']:.3f} |
| Log loss | {m['log_loss']:.3f} |
| Multiclass Brier score | {m['brier_multiclass']:.3f} |
| Expected calibration error (top label, 10 bins) | {m['expected_calibration_error']:.3f} |

### Per class

| Class | Precision | Recall | F1 | Support |
|---|---|---|---|---|
{per_class}

### Confusion matrix (rows = actual, columns = predicted)

| | {" | ".join(labels)} |
|---|{"---|" * len(labels)}
{cm_rows}

## What drives predictions (global)

Mean |SHAP| is the average absolute contribution in risk-index points across test patients. Permutation importance is
the drop in macro-F1 when a feature is shuffled.

| Rank | Feature | Mean \\|SHAP\\| (points) | Permutation importance (ΔF1) |
|---|---|---|---|
{imp_rows}

## Limitations and caveats

- **Synthetic target.** Metrics show how well the model recovers the generator's own rule, which the generator
  defines with noise and {_pct(0.03)} label flips. High scores here say nothing about real-world accuracy.
- **No clinical validation.** Weights in the generator are heuristics informed by general geriatric risk-factor
  literature, not estimates from outcome data.
- **Calibration.** Balanced class weights shift scores towards the minority (High) class, so class scores should
  not be read as probabilities.
- **Missing inputs** are imputed (median or most frequent), which pulls predictions towards typical values.
- **Fairness** has not been assessed. Gender is an input only because the generator links it to some conditions.
- **Explanations** describe the model's behaviour, not causal effects on a person's health.
"""


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Train the elderly health-risk model.")
    parser.add_argument("--data", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--out", type=Path, default=DEFAULT_MODEL_PATH)
    parser.add_argument("--quick", action="store_true", help="single-point grids for a fast run")
    args = parser.parse_args(argv)
    train(args.data, args.out, quick=args.quick)


if __name__ == "__main__":
    main()
