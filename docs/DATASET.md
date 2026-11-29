# Dataset: synthetic elderly health risk

> **Every record in this dataset is synthetic.** It describes no real person, and it was not derived from any
> clinical or survey dataset. It exists so this academic prototype can be built, trained and demonstrated.

| | |
|---|---|
| File | `backend/ml/data/synthetic_elderly_health.csv` (metadata in `synthetic_elderly_health.meta.json`) |
| Generator | `backend/ml/generate_dataset.py`, deterministic for a given seed (default 42) |
| Rows | 6,000 adults aged 60–99 |
| Target | `risk_category`: `low` / `moderate` / `high` (≈ 45 / 35 / 20 %) |
| Licence | Generated for this project; free to reuse with the synthetic-data caveats below |

Regenerate with `python -m ml.generate_dataset [--rows N] [--seed S]` from `backend/`.
Always load the file with `ml.generate_dataset.load_dataset()`. Plain `pd.read_csv` turns the alcohol category
`"None"` into a missing value.

## Why synthetic?

No openly licensed dataset combines everything this system needs for people aged 60 and over: vitals including
SpO₂ and glucose, fall history, medication count, sleep, activity, comorbidities and living situation, all paired
with a risk label. Large ageing studies (HRS, ELSA, CHARLS) need data-use agreements. Openly available sets
(UCI heart disease, Framingham-style extracts) lack most of these features or aren't focused on older adults.
A documented synthetic generator is the honest option for a prototype.

## Data dictionary

| Column | Type | Range / values | Notes |
|---|---|---|---|
| `record_id` | string | `SYN-00001`… | Identifier only, not a model input |
| `age` | int | 60–99 | Right-skewed, mean ≈ 72 |
| `height_cm` | float | 135–200 | Depends on gender; falls slightly with age |
| `weight_kg` | float | 32–190 | From a simulated BMI × height² |
| `systolic_bp` | int | 85–215 mmHg | Rises with age and hypertension |
| `diastolic_bp` | int | 45–125 mmHg | Linked to systolic, always ≥ 18 below it |
| `heart_rate` | int | 42–140 bpm | Higher with heart or lung disease and frailty. **4 % missing** |
| `spo2` | int | 82–100 % | Lower with lung disease, heart disease and age. **4 % missing** |
| `glucose_mg_dl` | int | 62–420 mg/dL | Much higher with diabetes. **4 % missing** |
| `sleep_hours` | float | 3–12 | Longer with cognitive impairment. **4 % missing** |
| `falls_12m` | int | 0–12 | Poisson; rate rises with frailty, cognitive impairment, osteoporosis, mobility aid and medications |
| `medication_count` | int | 0–18 | Poisson; rises with number of conditions |
| `condition_count` | int | 0–11 | The flags below plus other conditions |
| `has_hypertension` | 0/1 | ≈ 61 % | |
| `has_diabetes` | 0/1 | ≈ 28 % | |
| `has_heart_disease` | 0/1 | ≈ 33 % | Coronary disease, heart failure or atrial fibrillation |
| `has_lung_disease` | 0/1 | ≈ 15 % | COPD or asthma; more likely in smokers |
| `has_stroke_history` | 0/1 | ≈ 10 % | |
| `has_ckd` | 0/1 | ≈ 19 % | Chronic kidney disease |
| `has_cognitive_impairment` | 0/1 | ≈ 16 % | Includes dementia; strongly age-linked |
| `has_arthritis` | 0/1 | ≈ 49 % | |
| `has_osteoporosis` | 0/1 | ≈ 31 % | More likely in women |
| `lives_alone` | 0/1 | ≈ 40 % | |
| `uses_mobility_aid` | 0/1 | ≈ 20 % | Driven by frailty and stroke |
| `gender` | category | Female, Male, Other | ≈ 53 / 46 / 1 % |
| `activity_level` | category | Sedentary, Light, Moderate, Active | Falls with frailty. **4 % missing** |
| `smoking_status` | category | Never, Former, Current | ≈ 55 / 33 / 12 % |
| `alcohol_use` | category | None, Moderate, Heavy | ≈ 53 / 36 / 6 %. **4 % missing** |
| `risk_category` | category | low, moderate, high | **Target** (see below) |

The model derives **BMI** from height and weight, and uses it in place of both.

## How the data is generated

1. **Demographics:** age (60 + Gamma(2, 6), capped at 99), gender, smoking and alcohol habits.
2. **Latent frailty:** a hidden per-person variable that rises with age. It drives activity level, mobility-aid use,
   falls and the likelihood of most conditions, so these features are correlated the way they tend to be in older adults.
3. **Conditions:** each flag is drawn from a logistic function of age, frailty and specific factors (smoking for lung
   disease, female sex for osteoporosis).
4. **Measurements:** drawn conditionally on the person's conditions (for example, diabetes shifts glucose from about
   97 to about 158 mg/dL), with Gaussian noise and clipping to plausible ranges.
5. **Latent risk score:** a weighted sum of risk factors (table below) plus Gaussian noise (sd 0.35).
6. **Target:** the score is split at its 45th and 80th percentiles into low / moderate / high. Then **3 % of labels
   are moved to an adjacent class** at random, so no model can reach 100 %.
7. **Missingness:** 4 % of values in six columns are blanked completely at random *after* labelling, to exercise
   the pipeline's imputation.

### Latent risk score weights

These weights are the author's heuristics. They are informed by commonly cited geriatric risk factors, such as
fall history, polypharmacy, low oxygen saturation, multimorbidity, inactivity, cognitive impairment and social
isolation. **They are not estimated from, or validated against, real outcomes.**

| Factor | Weight |
|---|---|
| Age, per year over 60 | +0.045 |
| Each fall in past 12 months (max 4) | +0.35 |
| 5 or more medications / 9 or more (extra) | +0.50 / +0.30 |
| SpO₂ < 92 % / 92–94 % | +0.55 / +0.25 |
| Systolic ≥ 160 / 140–159 / < 100 mmHg | +0.35 / +0.15 / +0.30 |
| Glucose ≥ 200 / 140–199 mg/dL | +0.35 / +0.15 |
| Activity: Sedentary / Light / Moderate / Active | +0.50 / +0.20 / 0 / −0.25 |
| Sleep < 6 h or > 9 h | +0.20 |
| Smoking: Former / Current | +0.10 / +0.35 |
| Heavy alcohol use | +0.25 |
| Each medical condition | +0.12 |
| Heart disease / lung disease / cognitive impairment / CKD / previous stroke (extra) | +0.20 / +0.20 / +0.35 / +0.15 / +0.20 |
| Uses a mobility aid / lives alone | +0.35 / +0.15 |
| BMI < 18.5 / ≥ 35 | +0.35 / +0.20 |
| Interaction: any fall **and** lives alone | +0.25 |
| Interaction: cognitive impairment **and** lives alone | +0.20 |

## Caveats

- The target is a **composite synthetic category**, not a real outcome such as hospitalisation, falls or death.
- A model trained here learns this generator. Its test metrics measure how well it recovers these rules,
  **not real-world predictive accuracy**.
- Prevalences are plausible but not calibrated to any real population.
- Missingness is completely random, which is rarely true of real clinical data.
