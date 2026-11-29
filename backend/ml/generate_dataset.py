"""
Generate the SYNTHETIC elderly health-risk dataset.

    python -m ml.generate_dataset                # 6,000 rows -> ml/data/synthetic_elderly_health.csv
    python -m ml.generate_dataset --rows 10000 --seed 7

What this is
------------
A reproducible, rule-informed simulation of adults aged 60+. Health measurements
are correlated in plausible directions (for example, diabetes raises glucose,
lung disease lowers SpO₂, frailty lowers activity and raises falls). The target
`risk_category` is produced by binning a *latent risk score*: a hand-weighted sum
of commonly cited geriatric risk factors, plus interaction terms and random noise.

What this is NOT
----------------
- Not real patient data, and not derived from any clinical dataset.
- The weights below are the author's heuristics. They are informed by general
  geriatric risk-factor literature but are NOT estimated from, or validated
  against, real outcomes.
- A model trained on this data learns the generator's rules. Its metrics show
  how well it recovers those rules, not real-world predictive performance.

See docs/DATASET.md for the full data dictionary.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd

from .features import (
    ACTIVITY_LEVELS,
    ALCOHOL_USE,
    CLASSES,
    CONDITION_FLAGS,
    RAW_COLUMNS,
    SMOKING_STATUSES,
    TARGET,
)

DATA_DIR = Path(__file__).resolve().parent / "data"
DEFAULT_OUT = DATA_DIR / "synthetic_elderly_health.csv"

# Target class shares, applied as quantile cut-points on the latent score.
CLASS_SHARES = {"low": 0.45, "moderate": 0.35, "high": 0.20}
LABEL_NOISE = 0.03      # share of labels moved to an adjacent class
MISSING_RATE = 0.04     # MCAR missingness per affected column
MISSING_COLUMNS = ["heart_rate", "glucose_mg_dl", "sleep_hours", "spo2", "activity_level", "alcohol_use"]

# Weights of the latent risk score. Documented in docs/DATASET.md.
RISK_WEIGHTS = {
    "age_per_year_over_60": 0.045,
    "fall": 0.35,                     # per fall, capped at 4
    "polypharmacy_5plus": 0.50,
    "polypharmacy_9plus": 0.30,       # additional
    "spo2_below_92": 0.55,
    "spo2_92_to_94": 0.25,
    "systolic_160plus": 0.35,
    "systolic_140_to_159": 0.15,
    "systolic_below_100": 0.30,
    "glucose_200plus": 0.35,
    "glucose_140_to_199": 0.15,
    "activity": {"Sedentary": 0.50, "Light": 0.20, "Moderate": 0.0, "Active": -0.25},
    "sleep_below_6_or_above_9": 0.20,
    "smoking": {"Never": 0.0, "Former": 0.10, "Current": 0.35},
    "alcohol_heavy": 0.25,
    "per_condition": 0.12,
    "has_heart_disease": 0.20,
    "has_lung_disease": 0.20,
    "has_cognitive_impairment": 0.35,
    "has_ckd": 0.15,
    "has_stroke_history": 0.20,
    "uses_mobility_aid": 0.35,
    "lives_alone": 0.15,
    "bmi_below_18_5": 0.35,
    "bmi_35plus": 0.20,
    "falls_and_lives_alone": 0.25,    # interaction
    "cognitive_and_lives_alone": 0.20,  # interaction
    "noise_sd": 0.35,
}


def _sigmoid(x):
    return 1.0 / (1.0 + np.exp(-x))


def _simulate_population(n: int, rng: np.random.Generator) -> pd.DataFrame:
    age = np.clip(60 + rng.gamma(shape=2.0, scale=6.0, size=n), 60, 99).round().astype(int)
    a10 = (age - 60) / 10.0  # decades over 60

    gender = rng.choice(["Female", "Male", "Other"], size=n, p=[0.54, 0.45, 0.01])
    female = gender == "Female"

    # Latent frailty: rises with age, drives activity, mobility, falls and multimorbidity.
    frailty = rng.normal(0, 1, n) + 0.45 * a10

    smoking = rng.choice(SMOKING_STATUSES, size=n, p=[0.55, 0.33, 0.12])
    alcohol = rng.choice(ALCOHOL_USE, size=n, p=[0.55, 0.38, 0.07])
    smoker = (smoking != "Never").astype(float) + (smoking == "Current")

    def condition(base, age_w=0.0, frail_w=0.0, extra=0.0):
        return (rng.random(n) < _sigmoid(base + age_w * a10 + frail_w * frailty + extra)).astype(int)

    flags = {
        "has_hypertension": condition(0.0, 0.35, 0.2),
        "has_diabetes": condition(-1.3, 0.15, 0.25),
        "has_heart_disease": condition(-1.5, 0.45, 0.35),
        "has_lung_disease": condition(-2.6, 0.15, 0.3, 0.7 * smoker),
        "has_stroke_history": condition(-2.9, 0.4, 0.3),
        "has_ckd": condition(-2.2, 0.45, 0.25),
        "has_cognitive_impairment": condition(-3.2, 0.9, 0.35),
        "has_arthritis": condition(-0.6, 0.3, 0.3),
        "has_osteoporosis": condition(-2.0, 0.35, 0.2, 1.1 * female),
    }
    flag_sum = sum(flags.values())
    other_conditions = rng.poisson(0.4 + 0.15 * np.clip(frailty, 0, None))
    condition_count = flag_sum + other_conditions

    medication_count = np.clip(rng.poisson(0.4 + 1.25 * condition_count), 0, 18)

    height = np.where(female, rng.normal(158, 6.5, n), rng.normal(171, 7.0, n)) - 0.8 * a10
    height = np.clip(height, 135, 200).round(1)
    bmi = rng.normal(26.5, 4.3, n) + 2.0 * flags["has_diabetes"] - 0.9 * np.clip(frailty - 1, 0, None)
    bmi = np.clip(bmi, 15, 48)
    weight = np.clip(bmi * (height / 100) ** 2, 32, 190).round(1)

    systolic = 124 + 4.0 * a10 + 15 * flags["has_hypertension"] + rng.normal(0, 13, n)
    systolic = np.clip(systolic, 85, 215).round()
    diastolic = 0.42 * systolic + 22 + rng.normal(0, 7, n)
    diastolic = np.clip(np.minimum(diastolic, systolic - 18), 45, 125).round()

    heart_rate = 71 + 6 * flags["has_heart_disease"] + 5 * flags["has_lung_disease"] + 2 * frailty + rng.normal(0, 9, n)
    heart_rate = np.clip(heart_rate, 42, 140).round()

    spo2 = 97.2 - 3.8 * flags["has_lung_disease"] - 0.8 * flags["has_heart_disease"] - 0.35 * a10 + rng.normal(0, 1.2, n)
    spo2 = np.clip(spo2, 82, 100).round()

    glucose = np.where(flags["has_diabetes"] == 1, rng.normal(158, 42, n), rng.normal(97, 13, n))
    glucose = np.clip(glucose, 62, 420).round()

    activity_score = -frailty - 0.5 * flags["has_lung_disease"] - 0.4 * flags["has_arthritis"] + rng.normal(0, 0.8, n)
    activity = np.select(
        [activity_score < -1.7, activity_score < -0.45, activity_score < 0.7],
        ACTIVITY_LEVELS[:3],
        default=ACTIVITY_LEVELS[3],
    )

    sleep = rng.normal(7.0, 1.15, n) + 0.7 * flags["has_cognitive_impairment"] - 0.2 * (alcohol == "Heavy")
    sleep = np.clip(sleep, 3, 12).round(1)

    mobility_aid = (rng.random(n) < _sigmoid(-2.6 + 1.1 * frailty + 0.25 * a10 + 0.8 * flags["has_stroke_history"])).astype(int)
    lives_alone = (rng.random(n) < _sigmoid(-1.0 + 0.25 * a10 + 0.3 * female)).astype(int)

    fall_rate = np.exp(-1.7 + 0.55 * frailty + 0.5 * flags["has_cognitive_impairment"]
                       + 0.4 * flags["has_osteoporosis"] + 0.3 * mobility_aid + 0.04 * medication_count)
    falls = np.clip(rng.poisson(fall_rate), 0, 12)

    df = pd.DataFrame({
        "age": age,
        "height_cm": height,
        "weight_kg": weight,
        "systolic_bp": systolic,
        "diastolic_bp": diastolic,
        "heart_rate": heart_rate,
        "spo2": spo2,
        "glucose_mg_dl": glucose,
        "sleep_hours": sleep,
        "falls_12m": falls,
        "medication_count": medication_count,
        "condition_count": condition_count,
        **flags,
        "lives_alone": lives_alone,
        "uses_mobility_aid": mobility_aid,
        "gender": gender,
        "activity_level": activity,
        "smoking_status": smoking,
        "alcohol_use": alcohol,
    })
    return df


def latent_risk_score(df: pd.DataFrame, rng: np.random.Generator | None = None) -> np.ndarray:
    """Latent score from complete (pre-missingness) data. Noise is added only when `rng` is given."""
    w = RISK_WEIGHTS
    bmi = df["weight_kg"] / (df["height_cm"] / 100) ** 2
    meds = df["medication_count"]
    falls = df["falls_12m"].clip(upper=4)
    s = (
        w["age_per_year_over_60"] * (df["age"] - 60)
        + w["fall"] * falls
        + w["polypharmacy_5plus"] * (meds >= 5)
        + w["polypharmacy_9plus"] * (meds >= 9)
        + w["spo2_below_92"] * (df["spo2"] < 92)
        + w["spo2_92_to_94"] * df["spo2"].between(92, 94)
        + w["systolic_160plus"] * (df["systolic_bp"] >= 160)
        + w["systolic_140_to_159"] * df["systolic_bp"].between(140, 159)
        + w["systolic_below_100"] * (df["systolic_bp"] < 100)
        + w["glucose_200plus"] * (df["glucose_mg_dl"] >= 200)
        + w["glucose_140_to_199"] * df["glucose_mg_dl"].between(140, 199)
        + df["activity_level"].map(w["activity"])
        + w["sleep_below_6_or_above_9"] * ((df["sleep_hours"] < 6) | (df["sleep_hours"] > 9))
        + df["smoking_status"].map(w["smoking"])
        + w["alcohol_heavy"] * (df["alcohol_use"] == "Heavy")
        + w["per_condition"] * df["condition_count"]
        + w["has_heart_disease"] * df["has_heart_disease"]
        + w["has_lung_disease"] * df["has_lung_disease"]
        + w["has_cognitive_impairment"] * df["has_cognitive_impairment"]
        + w["has_ckd"] * df["has_ckd"]
        + w["has_stroke_history"] * df["has_stroke_history"]
        + w["uses_mobility_aid"] * df["uses_mobility_aid"]
        + w["lives_alone"] * df["lives_alone"]
        + w["bmi_below_18_5"] * (bmi < 18.5)
        + w["bmi_35plus"] * (bmi >= 35)
        + w["falls_and_lives_alone"] * ((df["falls_12m"] > 0) & (df["lives_alone"] == 1))
        + w["cognitive_and_lives_alone"] * ((df["has_cognitive_impairment"] == 1) & (df["lives_alone"] == 1))
    ).astype(float).to_numpy()
    if rng is not None:
        s = s + rng.normal(0, w["noise_sd"], len(s))
    return s


def generate(n_rows: int = 6000, seed: int = 42) -> tuple[pd.DataFrame, dict]:
    rng = np.random.default_rng(seed)
    df = _simulate_population(n_rows, rng)

    score = latent_risk_score(df, rng)
    cut_low = float(np.quantile(score, CLASS_SHARES["low"]))
    cut_high = float(np.quantile(score, CLASS_SHARES["low"] + CLASS_SHARES["moderate"]))
    idx = np.digitize(score, [cut_low, cut_high])  # 0 low, 1 moderate, 2 high

    # Label noise: move a small random share of rows to an adjacent class.
    flip = rng.random(n_rows) < LABEL_NOISE
    step = np.where(idx == 0, 1, np.where(idx == 2, -1, rng.choice([-1, 1], n_rows)))
    idx = np.where(flip, idx + step, idx)

    df[TARGET] = np.array(CLASSES)[idx]
    df.insert(0, "record_id", [f"SYN-{i:05d}" for i in range(1, n_rows + 1)])

    # MCAR missingness, introduced after labelling so the target reflects complete data.
    for col in MISSING_COLUMNS:
        mask = rng.random(n_rows) < MISSING_RATE
        df.loc[mask, col] = np.nan

    meta = {
        "generator": "ml.generate_dataset",
        "synthetic": True,
        "rows": n_rows,
        "seed": seed,
        "class_shares_target": CLASS_SHARES,
        "class_counts": df[TARGET].value_counts().reindex(CLASSES).astype(int).to_dict(),
        "latent_score_cutpoints": {"low_moderate": round(cut_low, 4), "moderate_high": round(cut_high, 4)},
        "label_noise_rate": LABEL_NOISE,
        "labels_flipped": int(flip.sum()),
        "missing_rate": MISSING_RATE,
        "missing_columns": MISSING_COLUMNS,
        "risk_weights": RISK_WEIGHTS,
        "columns": ["record_id", *RAW_COLUMNS, TARGET],
        "condition_flags": CONDITION_FLAGS,
    }
    return df[["record_id", *RAW_COLUMNS, TARGET]], meta


def load_dataset(path: Path = DEFAULT_OUT) -> pd.DataFrame:
    """
    Load the CSV with explicit missing-value handling. Only empty cells are missing:
    pandas would otherwise read the category "None" (alcohol use) as NaN.
    """
    return pd.read_csv(path, keep_default_na=False, na_values=[""])


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Generate the synthetic elderly health-risk dataset.")
    parser.add_argument("--rows", type=int, default=6000)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args(argv)

    df, meta = generate(args.rows, args.seed)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(args.out, index=False)
    args.out.with_suffix(".meta.json").write_text(json.dumps(meta, indent=2))

    print(f"Wrote {len(df):,} SYNTHETIC rows to {args.out}")
    print("Class counts:", meta["class_counts"])
    print("Missing values per column:", {c: int(df[c].isna().sum()) for c in MISSING_COLUMNS})


if __name__ == "__main__":
    main()
