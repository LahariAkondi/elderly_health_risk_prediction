# Elderly Health Risk Prediction System: Project Plan

> **Status (20 Nov 2026): all planned modules are implemented.** See the README for setup and the module list.
> Build order differed from the table below: frontend first on mock data, then ML, backend, assessments, history, reports, settings.

> Academic machine learning prototype. **It is not a medical device.** Predictions are model outputs
> trained on **synthetic data** and are not clinical diagnoses or validated probabilities.

---

## 1. Requirements analysis

### What the system must do
| Area | Requirement | Notes |
|---|---|---|
| Users | A single operator: a student, researcher or demo user | No authentication by default (see Open decisions) |
| Population | Adults aged 60 and over | Enforced by validation on both the frontend and the backend |
| Core flow | Register patient, run assessment, view explained result, export PDF | Every step is persisted |
| ML | Real trained model, evaluated, saved, and served by an API | No hardcoded outputs |
| Explainability | Per-prediction feature attributions | SHAP, with a documented fallback |
| Data | SQLite and CRUD, 20+ synthetic demo patients | Works immediately after setup |
| Honesty | Synthetic data labelled everywhere, no clinical claims | A disclaimer appears in the UI, the PDF, the README and the model card |

### Key constraints and risks
1. **No public dataset has all the requested features.** The requested set covers SpO₂, glucose, falls,
   sleep, activity, medications and comorbidities. Public options either lack features (UCI heart disease,
   Framingham), require registration or data-use agreements (CHARLS, ELSA, HRS), or are not elderly-focused.
   **Decision: use a documented synthetic dataset** (see §5).
2. **The local runtime is Python 3.14.** `shap` depends on `numba`, which can lag behind new Python releases.
   Phase 0 verifies the install. If it fails, the fallback is (a) a Python 3.12 venv, or (b) exact
   per-prediction contributions computed from the model (linear model: coefficient × standardized value;
   trees: `TreeExplainer`-equivalent path attribution). Either way the API contract stays the same.
3. **Scope creep.** Nine modules is a lot of work, so we build vertical slices: each phase ends in something
   runnable.

---

## 2. Architecture

```
┌──────────────────────────── Browser ────────────────────────────┐
│ React + Vite SPA (Tailwind v4, Recharts, Lucide, React Router)  │
│  pages → hooks (useApi) → api/*.js (fetch wrapper)              │
└───────────────────────────────┬─────────────────────────────────┘
                                │ JSON over HTTP  (/api/v1/*)
┌───────────────────────────────▼─────────────────────────────────┐
│ FastAPI                                                          │
│  api/routes  → validation (Pydantic v2) → services               │
│   ├─ patient_service      CRUD                                   │
│   ├─ prediction_service   loads model artefact once at startup   │
│   ├─ explanation_service  SHAP → ranked, human-readable factors  │
│   ├─ guidance_service     rule-based general preventive tips     │
│   ├─ dashboard_service    aggregate queries                      │
│   └─ report_service       ReportLab PDF (tables + vector charts) │
│  SQLAlchemy 2.0 ORM ─────────────► SQLite (data/app.db)          │
└───────────────────────────────┬─────────────────────────────────┘
                                │ joblib load
┌───────────────────────────────▼─────────────────────────────────┐
│ ml/  (offline)                                                   │
│  features.py  ← single source of truth for the feature schema    │
│  generate_dataset.py → data/synthetic_elderly_health.csv         │
│  train.py → artifacts/model.joblib, metrics.json, model_card.md  │
└──────────────────────────────────────────────────────────────────┘
```

**Design principles**
- **One feature schema.** `ml/features.py` defines feature names, types, ranges and human-readable labels.
  Training, the API validation and the explanation labels all import it, so they cannot drift apart.
- **Assessments are snapshots.** Vitals change over time, so each assessment stores its own input values,
  outputs, explanation and `model_version`. History therefore stays reproducible after the model is retrained.
- **Thin routes, logic in services.** This makes services testable without HTTP.
- **Seeded assessments come from the real model.** The seed script calls the prediction service. It does not
  write precomputed labels.

### Database schema (SQLite)
| Table | Key columns |
|---|---|
| `patients` | id, patient_code (unique, e.g. `EHR-0001`), name, date_of_birth/age, gender, height_cm, phone/notes (optional), conditions (JSON list), medications (JSON list), smoking_status, alcohol_use, lives_alone, uses_mobility_aid, is_synthetic, created_at, updated_at |
| `assessments` | id, patient_id (FK, cascade), assessed_at, weight_kg, bmi, systolic_bp, diastolic_bp, heart_rate, spo2, glucose_mg_dl, activity_level, sleep_hours, falls_last_12m, medication_count, input_snapshot (JSON), predicted_category, scores (JSON per class), explanation (JSON), guidance (JSON), model_version, notes |
| `app_settings` | key, value (organisation name for reports, units, and so on) |

### REST API (`/api/v1`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness, model loaded, model version |
| GET/POST | `/patients` | List (search, filter by latest risk, sort, paginate) / create |
| GET/PUT/DELETE | `/patients/{id}` | Read / update / delete |
| GET | `/patients/{id}/assessments` | One patient's history |
| POST | `/assessments` | Run a prediction for a patient and persist it |
| POST | `/assessments/preview` | Predict without saving ("what-if") |
| GET/DELETE | `/assessments/{id}` | Read / delete |
| GET | `/assessments` | Global history (filters: risk, date range, patient) |
| GET | `/dashboard/summary` | KPIs, risk distribution, age bands, activity timeline |
| GET | `/model/info` | Algorithm, features, metrics, confusion matrix, global importance |
| GET | `/reports/assessments/{id}.pdf` | PDF download |
| GET/PUT | `/settings` | App settings |
| POST | `/admin/reset-demo` | Restore the synthetic demo data (from Settings) |

Errors use one JSON shape, `{ "error": { "code", "message", "details" } }`, with 404, 409 for duplicate patient
codes, 422 for validation errors, and 503 when the model is not loaded.

---

## 3. Folder structure

```
Elderly_health_risk_prediction/
├── README.md
├── .gitignore
├── docs/
│   ├── PROJECT_PLAN.md          ← this file
│   ├── DATASET.md               data dictionary + generation method
│   └── MODEL_CARD.md            metrics, limitations, intended use
├── backend/
│   ├── requirements.txt
│   ├── .env.example             DATABASE_URL, MODEL_PATH, CORS_ORIGINS
│   ├── app/
│   │   ├── main.py              app factory, CORS, routers, lifespan (model load)
│   │   ├── config.py            pydantic-settings
│   │   ├── database.py          engine, session dependency
│   │   ├── core/errors.py       exception handlers
│   │   ├── models/              SQLAlchemy ORM (patient.py, assessment.py, setting.py)
│   │   ├── schemas/             Pydantic request/response models
│   │   ├── api/routes/          patients, assessments, dashboard, reports, model, settings
│   │   └── services/            prediction, explanation, guidance, dashboard, report
│   ├── ml/
│   │   ├── features.py
│   │   ├── generate_dataset.py
│   │   ├── pipeline.py          ColumnTransformer + estimator builders
│   │   ├── train.py             CV model selection, test evaluation, saving
│   │   ├── data/                synthetic_elderly_health.csv (committed)
│   │   └── artifacts/           model.joblib, metrics.json, figures
│   ├── scripts/
│   │   ├── init_db.py           create tables
│   │   └── seed_demo_data.py    24 synthetic patients + assessment history
│   └── tests/                   test_features, test_pipeline, test_api_patients,
│                                test_api_assessments, test_reports
└── frontend/
    ├── package.json  vite.config.js  index.html  .env.example (VITE_API_URL)
    └── src/
        ├── main.jsx  App.jsx  (routes)
        ├── api/                 client.js (fetch + error normalisation), patients.js, ...
        ├── hooks/               useApi, useDebounce
        ├── lib/                 format.js, risk.js (colours/labels), constants.js
        ├── styles/index.css     Tailwind v4 @theme tokens
        ├── components/
        │   ├── ui/              Button, Card, Badge, Input, Select, Field, Table, Modal,
        │   │                    Tabs, Skeleton, EmptyState, ErrorState, Toast, Stat
        │   ├── layout/          AppShell, Sidebar, Topbar, PageHeader, SyntheticBanner
        │   ├── charts/          RiskDonut, AgeBars, ActivityArea, FactorBars, VitalsTrend
        │   ├── patients/        PatientForm, PatientTable, PatientCard
        │   └── assessments/     AssessmentForm, RiskResult, ExplanationPanel, GuidanceList
        └── pages/               Dashboard, PatientList, PatientNew, PatientProfile,
                                 AssessmentNew, AssessmentResult, History, Reports, Settings
```

---

## 4. Implementation roadmap

Each phase ends with a runnable checkpoint and is reviewed before the next phase starts.

| # | Phase | Deliverables | Checkpoint |
|---|---|---|---|
| 0 | Scaffolding & environment | venv, requirements, Vite + Tailwind app, `.env.example`, `.gitignore`, git init, **SHAP/Python 3.14 compatibility check** | `uvicorn` and `npm run dev` both start |
| 1 | **ML pipeline** | features.py, dataset generator, DATASET.md, preprocessing pipeline, 3-model comparison, test-set evaluation, saved artefact, MODEL_CARD.md, ML tests | `python -m ml.train` prints metrics and writes `model.joblib` |
| 2 | Backend data layer | ORM models, schemas, patient CRUD API, error handling, init_db, API tests | Swagger UI can do CRUD on patients |
| 3 | Prediction & explanation API | prediction, explanation and guidance services; assessments API; seed script (uses the real model) | `POST /assessments` returns a category, scores and factors |
| 4 | Frontend foundation | design tokens, UI kit, AppShell (sidebar, top bar, mobile drawer), routing, API client, loading/empty/error components | The app shell renders and navigates |
| 5 | Patients | Registration form (validated), list (search, filter, sort, paginate), profile (details, vitals trend, history), edit and delete | Full CRUD from the UI |
| 6 | Assessment & results | Select a patient and enter vitals (pre-filled from the last assessment), result page with category, scores, explanation chart, input summary and guidance | End-to-end prediction from the UI |
| 7 | Dashboard | KPIs, risk donut, age distribution, 30-day activity, recent assessments, high-risk table, quick actions | Live aggregate data |
| 8 | History | Global filterable assessment log, compare against previous assessment | — |
| 9 | Reports | ReportLab PDF (header, disclaimer, patient info, inputs, risk, factor chart, guidance) and a Reports page | PDF downloads from the UI |
| 10 | Settings | Organisation name for reports, model info/metrics viewer, reset demo data | — |
| 11 | Hardening | Responsive QA (mobile, tablet, desktop), accessibility pass, frontend unit tests (Vitest), README, final verification | Fresh-clone setup works |

**Dependencies:** backend: fastapi, uvicorn, sqlalchemy, pydantic-settings, scikit-learn, pandas, numpy,
joblib, shap, reportlab, pytest, httpx. Frontend: react, react-dom, react-router-dom, recharts,
lucide-react, tailwindcss, @tailwindcss/vite, vitest and @testing-library/react (dev). No state-management,
form or UI-kit libraries are needed.

---

## 5. Dataset & ML approach

### Dataset: synthetic, rule-informed, clearly labelled
`generate_dataset.py` (seeded and reproducible) produces about **6,000 records**.

1. **Demographics.** Age is 60–95, right-skewed. Gender is roughly 50/50. Height depends on gender.
2. **Correlated health state.** The number of conditions rises with age. Diabetes shifts the glucose
   distribution upward. Hypertension shifts blood pressure upward. COPD lowers SpO₂. Medication count
   correlates with the number of conditions. Activity level correlates negatively with age and frailty.
3. **Latent risk score.** This is a weighted sum of geriatric risk factors that are well documented in the
   literature: prior falls, polypharmacy (5 or more medications), low SpO₂, uncontrolled BP, hyperglycaemia,
   BMI extremes, sedentary lifestyle, short or long sleep, current smoking, multimorbidity, mobility-aid use,
   living alone and advanced age. It also includes **interaction terms** and **Gaussian noise**.
4. **Target.** The score is binned into **Low / Moderate / High** risk (roughly 45 / 35 / 20 %). About 3 % of
   labels are then flipped at random so the problem is not perfectly learnable.
5. **Missingness.** About 3–5 % MCAR is injected into some vitals so that imputation is genuinely exercised.

**Honest framing (in DATASET.md, MODEL_CARD.md and the UI):** the weights are the author's heuristics. They
are informed by general geriatric risk factors and are **not** derived from or validated against clinical
outcomes. The target is a *composite synthetic health-risk category*, not a real clinical outcome. Model
metrics measure how well the model recovers the generator's rules, not real-world accuracy.

### Features (about 20 model inputs)
| Group | Features |
|---|---|
| Demographics | age, gender |
| Anthropometrics | height, weight → **BMI** (derived) |
| Vitals | systolic BP, diastolic BP, heart rate, SpO₂, blood glucose (mg/dL) |
| Lifestyle | activity level (sedentary / light / moderate / active), sleep hours, smoking (never / former / current), alcohol use (none / moderate / heavy) |
| History | conditions: hypertension, diabetes, heart disease, COPD, stroke history, arthritis, osteoporosis, cognitive impairment, CKD (binary flags + count); falls in the last 12 months; medication count (→ polypharmacy flag) |
| Social / functional | lives alone, uses a mobility aid |

Patient ID, name and free-text medication names are stored but **not** used as model features. Medication
names feed `medication_count`.

### Modelling
- **Preprocessing (`ColumnTransformer`):** numeric features get a median imputer and `StandardScaler`.
  Categorical features get a most-frequent imputer and `OneHotEncoder(handle_unknown="ignore")`. Binary
  flags are passed through.
- **Split:** stratified 80/20 train/test. Model selection uses 5-fold stratified CV on the train split only.
  The test set is touched exactly once.
- **Candidates:** multinomial logistic regression (interpretable baseline), random forest and
  HistGradientBoosting, all with balanced class weights. Macro-F1 decides; ties within 0.005 go to the simpler model.
- **Metrics reported:** accuracy, precision/recall/F1 per class and macro, confusion matrix, one-vs-rest
  ROC-AUC, log-loss, and a calibration check.
- **Artefact:** `joblib` bundle of {pipeline, feature schema, class labels, metrics, version, trained_at}.

### Model output, defined precisely
- **Predicted risk category** is the argmax class.
- **Model score** is the classifier's estimated class-membership score for each category (0–100 %). It is
  labelled in the UI as *"model confidence score: how strongly the model associates these inputs with each
  category in synthetic training data. It is not a clinical probability."*

### Explainability (as implemented)
- **What is explained:** the *risk index*, `50 × P(Moderate) + 100 × P(High)` on a 0–100 scale. It is a single
  ordinal summary, so "increases risk" and "decreases risk" have a clear meaning.
- **Method:** SHAP's model-agnostic permutation explainer over the *original* features. Categoricals are integer-coded
  for masking, so one-hot columns are never split. Contributions are in risk-index points and exactly additive:
  `base value + Σ contributions = risk index`. Each row gets a freshly seeded explainer, so the same input always
  gets the same explanation.
- **Change from the original plan:** the plan proposed choosing TreeExplainer or LinearExplainer by model type.
  Their outputs are in different units (probability vs log-odds), and TreeExplainer doesn't support multiclass
  `GradientBoostingClassifier`. One model-agnostic method keeps explanations consistent whichever model wins.
  It runs in about 0.2 s per patient.
- **Global:** mean |SHAP| over 200 test patients, plus sklearn permutation importance (macro-F1 drop).
- **Guidance:** a deterministic rule table maps flagged inputs (for example SpO₂ < 92 %, falls ≥ 1,
  6+ medications) to *general* wellness and prevention messages, always ending with "discuss with a
  qualified healthcare professional." Guidance is never generated from free text.

---

## 6. Design system: "Clinical Calm"

Goal: something that reads like a considered healthcare SaaS product (calm, legible, trustworthy) rather
than a default template. No purple gradients, glassmorphism or emoji.

**Typography**
- UI and headings: **Plus Jakarta Sans** (warm, geometric, distinctive at display sizes).
- Numbers and vitals: **JetBrains Mono** with tabular figures, so measurements align and read as data.
- Type scale: 12 / 13 / 14 (body) / 16 / 20 / 24 / 32. Tight letter-spacing on headings. Uppercase
  11px tracked labels for overlines.

**Colour (tokens in Tailwind v4 `@theme`)**
| Token | Use | Value (approx.) |
|---|---|---|
| `canvas` | App background | warm off-white `#F7F6F3` |
| `surface` | Cards | `#FFFFFF` with a 1px `#E7E5E0` border |
| `ink` / `ink-muted` | Text | `#1C1F23` / `#5F6670` |
| `primary` | Actions, active nav | deep clinical teal `#0F5F5C` (hover `#0B4A48`) |
| `accent` | Highlights, focus ring | soft teal `#D5EBE8` |
| `risk-low` | Low risk | sage `#3F7D58` on `#E6F2EA` |
| `risk-moderate` | Moderate risk | ochre `#B07A12` on `#FBF1DC` |
| `risk-high` | High risk | brick `#B23A32` on `#FBE5E2` |

Risk colours are muted, and they are never the only signal: each badge also carries an icon and a text
label, which matters for colour-blind users.

**Layout and components**
- 8pt spacing grid. Radius 8 (inputs) and 14 (cards). Elevation comes from borders, with one soft shadow
  level for popovers and modals.
- Sidebar is 248px (collapses to an icon rail on tablet and an off-canvas drawer on mobile). Top bar holds
  global patient search, a "New assessment" primary action and a persistent **"Synthetic demo data"** pill.
- Content max-width is 1280px. Dashboard grid: 4 KPI columns, then 8/4 split chart rows, then a full-width table.
- Tables have sticky headers, row hover, and become card lists below 640px.
- Forms are grouped into sections (Identity, Measurements, Lifestyle, History) with inline validation,
  units as input suffixes and helper ranges.
- States: skeleton loaders shaped like the content, empty states with a clear next action, and error
  states with a retry button.
- Motion: 150–200ms ease-out on hover and focus, fade-and-rise on page enter, and an animated count-up on
  the risk result. All of it respects `prefers-reduced-motion`.
- Accessibility: WCAG AA contrast, visible focus rings, labelled controls, full keyboard navigation.

---

## 7. Open decisions (defaults chosen; tell me to change any)
1. **Authentication:** none (single-user academic prototype). Login can be added later.
2. **Risk classes:** three (Low / Moderate / High).
3. **Units:** metric (kg, cm) and glucose in mg/dL.
4. **Seed size:** 24 demo patients, each with 1–4 historical assessments so trends and history have data.
