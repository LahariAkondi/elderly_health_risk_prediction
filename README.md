# Elderly Health Risk Prediction System

Academic machine learning prototype that estimates a health-risk category for adults aged 60+ and explains each prediction.

> **Not a medical device.** All patient data is **synthetic**. Risk categories are model outputs, not diagnoses or clinically validated probabilities.

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Frontend dashboard (React, Vite, Tailwind v4, Recharts) | Done |
| 2 | Patient management: register, list (search, filters, sort, paging), profile, edit, delete | Done |
| 3 | ML pipeline: synthetic dataset, model selection, evaluation, explainable predictor | Done |
| 4 | FastAPI backend: SQLite, patient CRUD, assessments with model predictions, dashboard API | Done |
| 5 | Assessment screens: patient picker, readings form with live model preview, explained results page | Done |
| 6 | Assessment history (search, result/period/change filters, paging) | Done |
| 7 | PDF reports (ReportLab, vector charts) and a Reports page | Done |
| 8 | Settings: workspace name for reports, model metrics viewer, restore demo data | Done |
| 9 | Hardening: per-page code splitting, tests, docs, responsive checks of every route | Done |

## Quick start

You need Python 3.12+ (developed on 3.14) and Node.js 20+. Use two terminals.

**1. Backend** (from `backend/`):

```bash
python -m venv .venv
.venv\Scripts\activate             # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --port 8000   # API at http://localhost:8000, docs at http://localhost:8000/docs
```

On first start the API creates `backend/data/app.db` and seeds **24 synthetic patients** with 59 assessments. The
trained model generates every assessment, which takes about 20 seconds once. The trained model is committed, so no
training step is needed.

**2. Frontend** (from `frontend/`):

```bash
npm install
npm run dev                         # http://localhost:5173
```

The Vite dev server proxies `/api` to `http://localhost:8000`, so no CORS or env setup is needed.
To run the UI without the backend, on in-browser mock data, start it with `VITE_USE_MOCK_API=true`.

## Deploy online (GitHub + Render)

The app ships as **one Docker container**: FastAPI serves both the API and the built React app, so a single URL works on
any device. `render.yaml` describes the service for [Render](https://render.com) (free plan).

1. **Create a GitHub repository** (private is fine) at https://github.com/new. Don't add a README or .gitignore.
2. **Push this project** from the project folder:
   ```bash
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
3. **Deploy on Render.** Sign in at https://dashboard.render.com with GitHub, choose **New > Blueprint**, select the
   repository and click **Apply**. The first build takes about 10 minutes. You then get a URL like
   `https://elder-health-risk.onrender.com`.
4. **Updates deploy automatically** on every push to `main`. GitHub Actions (`.github/workflows/ci.yml`) runs the tests
   on each push too.

Free-plan notes:
- The service sleeps after about 15 minutes idle, so the first visit afterwards takes 30–60 seconds.
- There's no persistent disk, so the SQLite database resets on every restart or deploy and the 24 synthetic patients
  are recreated automatically (about 20 seconds). To keep data, add a Render disk mounted at `/app/data` (paid).
- The URL is public and there's no login. Only synthetic data belongs in this prototype.

Run the same container locally (needs Docker): `docker build -t elder-health-risk .` then
`docker run -p 8000:8000 elder-health-risk` and open http://localhost:8000.

## Backend

```
backend/
  app/
    main.py            app factory: CORS, routers, error handlers; loads the model and seeds on startup
    config.py          settings from env / backend/.env (see .env.example)
    database.py        SQLAlchemy engine and sessions (SQLite, foreign keys on)
    models/            ORM: Patient, Assessment (each assessment stores a full input/output snapshot)
    schemas/           Pydantic request/response models (camelCase JSON)
    services/          validation, patients, assessments, guidance, dashboard, reports (PDF), settings, seed
    api/routes/        patients, assessments, system (health, dashboard, model info, demo reset)
    seed/              demo_patients.json (synthetic)
  ml/                  dataset generator, pipeline, training, evaluation, explainer, predictor
  scripts/             init_db.py [--reset], seed_demo_data.py [--reset]
  tests/               pytest: ML pipeline, API, reports, settings, frontend serving (51 tests)
```

### API (`/api/v1`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness, whether the model is loaded, model version |
| GET / POST | `/patients` | List patients (with latest assessment) / register a patient |
| GET | `/patients/next-code` | Suggest the next free patient ID |
| GET / PUT / DELETE | `/patients/{id}` | Profile with history / update / delete (cascades to assessments) |
| GET | `/patients/{id}/assessments` | A patient's assessments, newest first |
| POST | `/assessments` | Run the model for a patient and save the result |
| POST | `/assessments/preview` | Run the model without saving |
| GET | `/assessments` | All assessments with patient (`patientId`, `category`, `limit`, `offset`) |
| GET / DELETE | `/assessments/{id}` | One assessment with explanation and guidance / delete |
| GET | `/dashboard/summary` | Aggregates for the overview dashboard |
| GET | `/model/info` | Model version, test metrics, CV comparison, global feature importance |
| GET / PUT | `/settings` | Workspace name and "prepared by", shown on reports |
| GET | `/reports/assessments/{id}.pdf` | PDF report for one assessment (`?inline=true` to view in the browser) |
| POST | `/admin/reset-demo` | Delete all data and restore the synthetic demo dataset |

Every error uses one envelope: `{"error": {"code", "message", "details"}}`. `details` maps form field names to
messages (422 validation, 409 duplicate patient ID), and the frontend shows them inline. If no model file exists,
patient management still works and prediction endpoints return 503 `MODEL_UNAVAILABLE`.

An assessment response contains:
- `category`: the class with the highest model score
- `probabilities`: model class scores, not clinical probabilities
- `riskIndex`: `50 × P(moderate) + 100 × P(high)`, from 0 to 100
- `explanation`: SHAP contributions in risk-index points, where `baseValue + Σ contributions = riskIndex`
- `guidance`: general preventive tips from a fixed rule table, always ending with advice to consult a professional

```bash
python -m pytest                                  # all backend tests (~2 min)
python scripts/seed_demo_data.py --reset          # restore demo data
python scripts/init_db.py --reset                 # empty database
```

## Machine learning pipeline

From `backend/`:

```bash
python -m ml.generate_dataset        # writes ml/data/synthetic_elderly_health.csv (6,000 synthetic rows)
python -m ml.train                   # selects a model, evaluates it, writes ml/artifacts/ and docs/MODEL_CARD.md (~1 min)
```

| Module | Purpose |
|---|---|
| `ml/features.py` | Feature schema, categories, condition-to-flag mapping, input validation, `record_from_patient()` |
| `ml/generate_dataset.py` | Documented synthetic data generator and `load_dataset()` |
| `ml/pipeline.py` | Preprocessing (BMI derivation, imputation, scaling, one-hot) and three candidate models |
| `ml/train.py` | 5-fold CV model selection on the train split, single test evaluation, artefacts and model card |
| `ml/evaluate.py` | Accuracy, precision, recall, F1, confusion matrix, ROC-AUC, kappa, log loss, Brier, ECE |
| `ml/explain.py` | Deterministic SHAP permutation explanations of the 0–100 risk index |
| `ml/predictor.py` | `RiskPredictor.load().predict(row)`: category, class scores, risk index and explanation |

Current model: multinomial logistic regression, with test accuracy 0.81, macro-F1 0.81 and ROC-AUC 0.93 **on synthetic data**.
After retraining, restart the API so it loads the new model. See [docs/MODEL_CARD.md](docs/MODEL_CARD.md) for metrics
and limitations, and [docs/DATASET.md](docs/DATASET.md) for the data dictionary and generation method.

## Frontend

```bash
npm run build      # production build into frontend/dist
npm test           # unit tests (validation, filters, assessment form, mock API)
```

```
frontend/src/
  api/          patientsApi / dashboardApi: HTTP client for FastAPI, or the mock server with VITE_USE_MOCK_API=true
  mocks/        in-browser mock server and synthetic data (offline UI development)
  hooks/        useApi (loading/error/reload), useDebounce
  lib/          risk metadata, measurement ranges, patient schema + validation, list filters
  styles/       Tailwind v4 design tokens
  components/   ui/ forms/ layout/ charts/ dashboard/ patients/ profile/
  components/assessments/  patient picker, live preview, risk index meter, class scores, explanation chart, guidance
  pages/        Dashboard, Patient*, AssessmentNew, AssessmentResult, AssessmentHistory, Reports, Settings (lazy-loaded)
```

In mock mode, append `?mockError=1` to any URL to preview error states.

The risk colours (Low `#3a7bc8`, Moderate `#c98500`, High `#c2413a`) were checked for colour-vision-deficiency
separation and contrast, and they always appear with an icon and a text label.
