import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Database, Loader2, RotateCcw, Save } from "lucide-react";
import { adminApi, modelApi, settingsApi, USE_MOCK_API } from "../api/index.js";
import { ApiError } from "../api/errors.js";
import { useApi } from "../hooks/useApi.js";
import { PageHeader } from "../components/layout/PageHeader.jsx";
import { Card, CardHeader } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Modal } from "../components/ui/Modal.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { Field, TextInput } from "../components/forms/controls.jsx";
import { RISK, RISK_ORDER } from "../lib/risk.js";
import { formatDate } from "../lib/format.js";

function WorkspaceCard() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(() => settingsApi.get());
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data) setValues(data);
  }, [data]);

  const dirty = values && data && (values.organizationName !== data.organizationName || values.preparedBy !== data.preparedBy);

  async function save(e) {
    e.preventDefault();
    const errs = {};
    if (!values.organizationName.trim()) errs.organizationName = "Enter an organisation name";
    else if (values.organizationName.length > 80) errs.organizationName = "Keep this under 80 characters";
    if (values.preparedBy.length > 80) errs.preparedBy = "Keep this under 80 characters";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const saved = await settingsApi.update(values);
      toast.success("Settings saved", "New reports will use these details.");
      setValues(saved);
      reload();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) setErrors(err.fieldErrors);
      else toast.error("Couldn't save settings", err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card aria-labelledby="workspace-title">
      <CardHeader id="workspace-title" title="Workspace" description="Shown in the header of every PDF report." />
      <div className="px-5 pt-4 pb-5">
        {loading && !data && <Skeleton className="h-32" />}
        {error && <ErrorState title="Couldn't load settings" error={error} onRetry={reload} className="py-6" />}
        {values && (
          <form onSubmit={save} noValidate className="space-y-4">
            <Field label="Organisation name" error={errors.organizationName}>
              {(aria) => (
                <TextInput {...aria} value={values.organizationName} onChange={(e) => setValues({ ...values, organizationName: e.target.value })} />
              )}
            </Field>
            <Field label="Prepared by" optional error={errors.preparedBy} hint="Name shown as the person preparing reports">
              {(aria) => <TextInput {...aria} value={values.preparedBy} onChange={(e) => setValues({ ...values, preparedBy: e.target.value })} />}
            </Field>
            <Button type="submit" variant="primary" disabled={!dirty || saving}>
              {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Save aria-hidden="true" />}
              {saving ? "Saving" : "Save changes"}
            </Button>
          </form>
        )}
      </div>
    </Card>
  );
}

const pct = (x) => `${(x * 100).toFixed(1)}%`;

function Metric({ label, value, hint }) {
  return (
    <div className="rounded-control border border-line px-3.5 py-3">
      <p className="text-[12.5px] text-ink-3">{label}</p>
      <p className="tabular mt-0.5 text-[20px] font-semibold text-ink">{value}</p>
      {hint && <p className="text-[11.5px] text-ink-3">{hint}</p>}
    </div>
  );
}

function ModelCard() {
  const { data: m, error, loading, reload } = useApi(() => modelApi.info());
  if (loading && !m) return <Skeleton className="h-96 rounded-card" />;
  if (error) {
    return (
      <Card>
        <ErrorState title="Model information unavailable" error={error} onRetry={reload} />
      </Card>
    );
  }
  const t = m.metrics;
  const cm = t.confusionMatrix.matrix;
  const maxCell = Math.max(...cm.flat());
  const topFeatures = m.globalImportance.slice(0, 8);
  const maxShap = topFeatures[0]?.meanAbsShap || 1;

  return (
    <Card aria-labelledby="model-title">
      <CardHeader
        id="model-title"
        title="Risk model"
        description={`${m.modelLabel}, trained ${formatDate(m.trainedAt)} on ${m.dataset.rows.toLocaleString()} synthetic records`}
      />
      <div className="space-y-6 px-5 pt-4 pb-5">
        <p className="tabular rounded-control bg-sunken px-3 py-2 text-[12.5px] text-ink-2 ring-1 ring-line">Version {m.modelVersion}</p>

        <div>
          <h3 className="text-[13.5px] font-semibold text-ink">Held-out test performance ({t.testSize.toLocaleString()} synthetic records)</h3>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Metric label="Accuracy" value={pct(t.accuracy)} />
            <Metric label="Macro F1" value={t.f1Macro.toFixed(3)} />
            <Metric label="ROC-AUC" value={t.rocAucOvrMacro.toFixed(3)} hint="One-vs-rest, macro" />
            <Metric label="Ordinal kappa" value={t.quadraticWeightedKappa.toFixed(3)} hint="Quadratic weighted" />
          </div>
          <p className="mt-2 text-[12.5px] text-ink-3">
            These figures show how well the model recovers the rules of the synthetic data generator. They are not real-world or clinical accuracy.
          </p>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <div>
            <h3 className="text-[13.5px] font-semibold text-ink">Per category</h3>
            <table className="mt-2 w-full text-left text-[13px]">
              <thead className="text-[12px] text-ink-3">
                <tr>
                  <th scope="col" className="py-1.5 font-medium">Category</th>
                  <th scope="col" className="py-1.5 text-right font-medium">Precision</th>
                  <th scope="col" className="py-1.5 text-right font-medium">Recall</th>
                  <th scope="col" className="py-1.5 text-right font-medium">F1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {RISK_ORDER.map((k) => (
                  <tr key={k}>
                    <th scope="row" className="py-1.5 font-medium text-ink">{RISK[k].label}</th>
                    {["precision", "recall", "f1"].map((s) => (
                      <td key={s} className="tabular py-1.5 text-right text-ink-2">
                        {t.perClass[k][s].toFixed(3)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3 className="text-[13.5px] font-semibold text-ink">Confusion matrix</h3>
            <table className="mt-2 w-full text-[13px]">
              <caption className="sr-only">Rows are actual categories, columns are predicted categories</caption>
              <thead className="text-[12px] text-ink-3">
                <tr>
                  <th scope="col" className="py-1.5 text-left font-medium">Actual / predicted</th>
                  {RISK_ORDER.map((k) => (
                    <th key={k} scope="col" className="py-1.5 font-medium">{RISK[k].label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {RISK_ORDER.map((k, i) => (
                  <tr key={k}>
                    <th scope="row" className="py-0.5 text-left font-medium text-ink">{RISK[k].label}</th>
                    {cm[i].map((v, j) => (
                      <td key={j} className="p-0.5">
                        <span
                          className={`tabular block rounded-[6px] py-1.5 text-center font-semibold ${i === j ? "text-white" : "text-ink"}`}
                          style={{ background: i === j ? `rgba(14,94,90,${0.45 + 0.55 * (v / maxCell)})` : v ? `rgba(14,94,90,${0.06 + 0.25 * (v / maxCell)})` : "#f3f5f6" }}
                        >
                          {v}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <div>
            <h3 className="text-[13.5px] font-semibold text-ink">Model selection (5-fold cross-validation)</h3>
            <ul className="mt-2 divide-y divide-line">
              {Object.entries(m.cvResults).map(([name, r]) => (
                <li key={name} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                  <span className={name === m.modelName ? "font-semibold text-ink" : "text-ink-2"}>
                    {r.label}
                    {name === m.modelName && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-[11.5px] font-medium text-brand-ink">Selected</span>}
                  </span>
                  <span className="tabular text-ink-2">
                    F1 {r.cvF1Macro.toFixed(3)} <span className="text-ink-3">± {r.cvF1MacroStd.toFixed(3)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-[13.5px] font-semibold text-ink">Strongest drivers overall</h3>
            <p className="text-[12px] text-ink-3">Mean absolute effect on the risk index, in points</p>
            <ul className="mt-2 space-y-1.5">
              {topFeatures.map((f) => (
                <li key={f.feature} className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)_36px] items-center gap-2 text-[12.5px]">
                  <span className="truncate text-ink">{f.label}</span>
                  <span className="h-2 rounded-full bg-sunken" aria-hidden="true">
                    <span className="block h-full rounded-full bg-brand/70" style={{ width: `${(f.meanAbsShap / maxShap) * 100}%` }} />
                  </span>
                  <span className="tabular text-right text-ink-2">{f.meanAbsShap.toFixed(1)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Card>
  );
}

function DataCard() {
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef(null);

  async function reset() {
    setBusy(true);
    try {
      const r = await adminApi.resetDemo();
      toast.success("Demo data restored", `${r.patients} synthetic patients and ${r.assessments} assessments were recreated by the model.`);
      setOpen(false);
      navigate("/");
    } catch (err) {
      toast.error("Couldn't restore demo data", err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card aria-labelledby="data-title">
      <CardHeader id="data-title" title="Demo data" description="Every record in this workspace is synthetic." />
      <div className="space-y-4 px-5 pt-4 pb-5">
        <p className="flex items-start gap-2 text-[13.5px] text-ink-2">
          <Database className="mt-0.5 size-4 shrink-0 text-ink-3" aria-hidden="true" />
          {USE_MOCK_API ? "Running on in-browser mock data." : "Connected to the FastAPI backend (SQLite)."}
        </p>
        <div className="rounded-control border border-risk-high/25 p-4">
          <p className="text-[14px] font-semibold text-ink">Restore demo data</p>
          <p className="mt-1 text-[13px] text-ink-2">
            Deletes every patient and assessment, then recreates the 24 synthetic patients. The model runs again for each assessment (about 20 seconds).
          </p>
          <Button variant="danger-outline" className="mt-3" onClick={() => setOpen(true)} disabled={USE_MOCK_API}>
            <RotateCcw aria-hidden="true" />
            Restore demo data
          </Button>
        </div>
      </div>
      <Modal
        open={open}
        onClose={busy ? () => {} : () => setOpen(false)}
        dismissible={!busy}
        size="sm"
        initialFocusRef={cancelRef}
        title="Restore demo data?"
        description="All patients and assessments, including ones you added, will be permanently deleted and replaced with the original synthetic dataset."
        footer={
          <>
            <Button ref={cancelRef} onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={reset} disabled={busy}>
              {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
              {busy ? "Restoring" : "Delete and restore"}
            </Button>
          </>
        }
      />
    </Card>
  );
}

export default function SettingsPage() {
  return (
    <div className="animate-rise">
      <PageHeader title="Settings" description="Workspace details for reports, the model behind every result, and demo data." />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-5">
          <WorkspaceCard />
          <DataCard />
        </div>
        <ModelCard />
      </div>
    </div>
  );
}
