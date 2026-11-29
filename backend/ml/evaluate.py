"""Evaluation metrics for the 3-class ordinal risk model."""
from __future__ import annotations

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    cohen_kappa_score,
    confusion_matrix,
    f1_score,
    log_loss,
    precision_recall_fscore_support,
    roc_auc_score,
)


def expected_calibration_error(y_true_idx: np.ndarray, proba: np.ndarray, n_bins: int = 10) -> float:
    """Top-label ECE: |accuracy - confidence| averaged over confidence bins, weighted by bin size."""
    conf = proba.max(axis=1)
    pred = proba.argmax(axis=1)
    correct = (pred == y_true_idx).astype(float)
    bins = np.linspace(0, 1, n_bins + 1)
    ece = 0.0
    for lo, hi in zip(bins[:-1], bins[1:]):
        mask = (conf > lo) & (conf <= hi)
        if mask.any():
            ece += mask.mean() * abs(correct[mask].mean() - conf[mask].mean())
    return float(ece)


def multiclass_brier(y_true_idx: np.ndarray, proba: np.ndarray) -> float:
    onehot = np.eye(proba.shape[1])[y_true_idx]
    return float(np.mean(np.sum((proba - onehot) ** 2, axis=1)))


def evaluate(y_true, y_pred, proba: np.ndarray, classes: list[str]) -> dict:
    """All test-set metrics. `classes` gives the column order of `proba` (low, moderate, high)."""
    y_true = np.asarray(y_true)
    y_pred = np.asarray(y_pred)
    idx = {c: i for i, c in enumerate(classes)}
    y_true_idx = np.array([idx[c] for c in y_true])

    p, r, f, s = precision_recall_fscore_support(y_true, y_pred, labels=classes, zero_division=0)
    per_class = {
        c: {"precision": float(p[i]), "recall": float(r[i]), "f1": float(f[i]), "support": int(s[i])}
        for i, c in enumerate(classes)
    }
    return {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "balanced_accuracy": float(balanced_accuracy_score(y_true, y_pred)),
        "precision_macro": float(np.mean(p)),
        "recall_macro": float(np.mean(r)),
        "f1_macro": float(f1_score(y_true, y_pred, labels=classes, average="macro")),
        "f1_weighted": float(f1_score(y_true, y_pred, labels=classes, average="weighted")),
        # Ordinal agreement: penalises Low<->High confusions more than adjacent ones.
        "quadratic_weighted_kappa": float(cohen_kappa_score(y_true, y_pred, labels=classes, weights="quadratic")),
        "roc_auc_ovr_macro": float(roc_auc_score(y_true_idx, proba, multi_class="ovr", average="macro")),
        "log_loss": float(log_loss(y_true_idx, proba, labels=list(range(len(classes))))),
        "brier_multiclass": multiclass_brier(y_true_idx, proba),
        "expected_calibration_error": expected_calibration_error(y_true_idx, proba),
        "per_class": per_class,
        "confusion_matrix": {
            "labels": classes,
            "matrix": confusion_matrix(y_true, y_pred, labels=classes).tolist(),  # rows = actual, cols = predicted
        },
        "test_size": int(len(y_true)),
    }
