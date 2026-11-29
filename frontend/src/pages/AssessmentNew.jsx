import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CircleAlert, Info, Loader2, Pencil } from "lucide-react";
import { assessmentsApi, patientsApi } from "../api/index.js";
import { ApiError } from "../api/errors.js";
import { useApi } from "../hooks/useApi.js";
import { Breadcrumbs } from "../components/layout/Breadcrumbs.jsx";
import { PageHeader } from "../components/layout/PageHeader.jsx";
import { Card } from "../components/ui/Card.jsx";
import { Button } from "../components/ui/Button.jsx";
import { Avatar } from "../components/ui/Avatar.jsx";
import { RiskBadge } from "../components/ui/RiskBadge.jsx";
import { ErrorState } from "../components/ui/ErrorState.jsx";
import { Skeleton } from "../components/ui/Skeleton.jsx";
import { useToast } from "../components/ui/Toast.jsx";
import { ChoiceGroup, Field, TextInput, Textarea } from "../components/forms/controls.jsx";
import { PatientPicker } from "../components/assessments/PatientPicker.jsx";
import { LivePreview } from "../components/assessments/LivePreview.jsx";
import { ACTIVITY_LEVELS } from "../lib/patientOptions.js";
import { MEASUREMENTS } from "../lib/measurements.js";
import { formatDate } from "../lib/format.js";
import {
  ASSESSMENT_REQUIRED,
  assessmentFormFrom,
  assessmentPayload,
  validateAssessmentForm,
} from "../lib/patientSchema.js";

const ORDER = ["weightKg", "systolic", "diastolic", "heartRate", "spo2", "glucose", "falls12m", "activity", "sleepHours", "notes"];

function typical(key) {
  const t = MEASUREMENTS[key]?.typical;
  return t ? `Typical adult range ${t[0]}–${t[1]} ${MEASUREMENTS[key].unit}` : undefined;
}

function SelectedPatient({ patient, onChange }) {
  return (
    <Card className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
      <Avatar name={patient.name} />
      <div className="min-w-0 flex-1">
        <Link to={`/patients/${patient.id}`} className="text-[15px] font-semibold text-ink hover:text-brand">
          {patient.name}
        </Link>
        <p className="tabular text-[13px] text-ink-2">
          {patient.code}, {patient.age} years, {patient.gender}
        </p>
        <p className="mt-1 text-[12.5px] text-ink-3">
          {patient.conditions.length} conditions, {patient.medications.length} medications, {patient.smoking.toLowerCase()} smoker,
          {patient.livesAlone ? " lives alone" : " lives with others"}
          {patient.mobilityAid ? ", uses a mobility aid" : ""}.{" "}
          <Link to={`/patients/${patient.id}/edit`} className="font-medium text-brand hover:text-brand-hover">
            Edit history
          </Link>
        </p>
      </div>
      <div className="flex items-center gap-3">
        <div className="text-right">
          <RiskBadge category={patient.latest?.category} size="sm" />
          {patient.latest && <p className="mt-1 text-[12px] text-ink-3">on {formatDate(patient.latest.assessedAt)}</p>}
        </div>
        <Button size="sm" variant="ghost" onClick={onChange}>
          <Pencil aria-hidden="true" />
          Change
        </Button>
      </div>
    </Card>
  );
}

function AssessmentForm({ patient }) {
  const navigate = useNavigate();
  const toast = useToast();
  const initial = useMemo(() => assessmentFormFrom(patient.current), [patient]);
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const formRef = useRef(null);

  const liveErrors = useMemo(() => validateAssessmentForm(values), [values]);
  const ready = Object.keys(liveErrors).length === 0;
  const body = useMemo(() => assessmentPayload(patient.id, values), [patient.id, values]);
  const shown = (k) => (touched[k] || errors[k] ? liveErrors[k] ?? errors[k] : undefined);

  useEffect(() => {
    if (!submitting && JSON.stringify(values) !== JSON.stringify(initial)) {
      const h = (e) => {
        e.preventDefault();
        e.returnValue = "";
      };
      window.addEventListener("beforeunload", h);
      return () => window.removeEventListener("beforeunload", h);
    }
    return undefined;
  }, [values, initial, submitting]);

  const set = (k) => (v) => setValues((prev) => ({ ...prev, [k]: v }));
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));

  async function submit(e) {
    e.preventDefault();
    setFormError(null);
    if (!ready) {
      setErrors(liveErrors);
      setTouched(Object.fromEntries(ORDER.map((k) => [k, true])));
      const first = ORDER.find((k) => liveErrors[k]);
      formRef.current?.querySelector(`[data-field="${first}"], [name="${first}"]`)?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const saved = await assessmentsApi.create(body);
      toast.success("Assessment saved", `${patient.name}: ${saved.category} risk, index ${Math.round(saved.riskIndex)}.`);
      navigate(`/assessments/${saved.id}`, { replace: true });
    } catch (err) {
      const fe = err instanceof ApiError ? err.fieldErrors : {};
      if (Object.keys(fe).length) {
        setErrors(fe);
        setTouched(Object.fromEntries(Object.keys(fe).map((k) => [k, true])));
      } else {
        setFormError(err.message);
      }
      setSubmitting(false);
    }
  }

  const num = (key, extra = {}) => (aria) => (
    <TextInput
      {...aria}
      data-field={key}
      inputMode="decimal"
      autoComplete="off"
      value={values[key]}
      onChange={(e) => set(key)(e.target.value)}
      onBlur={blur(key)}
      suffix={MEASUREMENTS[key]?.unit || undefined}
      {...extra}
    />
  );
  const optional = (k) => !ASSESSMENT_REQUIRED.includes(k);

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="pb-24">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-card border border-risk-high/30 bg-risk-high-soft p-4 text-[13.5px] text-risk-high-ink">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {formError}
            </div>
          )}

          <Card className="p-5 sm:p-6" aria-labelledby="readings-title">
            <h2 id="readings-title" className="text-[16px] font-semibold text-ink">
              Today's readings
            </h2>
            <p className="mt-1 flex items-start gap-1.5 text-[13.5px] text-ink-3">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {patient.current
                ? `Pre-filled from ${patient.current.source === "assessment" ? "the last assessment" : "registration"} on ${formatDate(patient.current.recordedAt)}. Update anything that has changed.`
                : "Enter today's measurements."}
            </p>
            <div className="mt-5 grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="Weight" error={shown("weightKg")}>{num("weightKg")}</Field>
              <Field label="Systolic BP" error={shown("systolic")} hint={typical("systolic")}>{num("systolic", { inputMode: "numeric" })}</Field>
              <Field label="Diastolic BP" error={shown("diastolic")} hint={typical("diastolic")}>{num("diastolic", { inputMode: "numeric" })}</Field>
              <Field label="Heart rate" optional={optional("heartRate")} error={shown("heartRate")} hint={typical("heartRate")}>{num("heartRate", { inputMode: "numeric" })}</Field>
              <Field label="Oxygen saturation (SpO₂)" optional error={shown("spo2")} hint={typical("spo2")}>{num("spo2", { inputMode: "numeric" })}</Field>
              <Field label="Blood glucose" optional error={shown("glucose")} hint={typical("glucose")}>{num("glucose", { inputMode: "numeric" })}</Field>
            </div>
          </Card>

          <Card className="p-5 sm:p-6" aria-labelledby="period-title">
            <h2 id="period-title" className="text-[16px] font-semibold text-ink">
              Recent history and lifestyle
            </h2>
            <div className="mt-5 space-y-5">
              <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                <Field label="Falls in the past 12 months" error={shown("falls12m")} hint="Enter 0 if none">
                  {num("falls12m", { inputMode: "numeric", suffix: undefined })}
                </Field>
                <Field label="Sleep duration" optional error={shown("sleepHours")} hint="Average per night">
                  {num("sleepHours")}
                </Field>
              </div>
              <Field as="fieldset" label="Activity level" optional error={shown("activity")}>
                {(aria) => (
                  <ChoiceGroup
                    name="activity"
                    columns={4}
                    options={ACTIVITY_LEVELS}
                    value={values.activity}
                    onChange={set("activity")}
                    describedBy={aria["aria-describedby"]}
                  />
                )}
              </Field>
              <Field label="Notes" optional error={shown("notes")} hint="Context for this assessment, such as a recent illness">
                {(aria) => (
                  <Textarea {...aria} data-field="notes" value={values.notes} onChange={(e) => set("notes")(e.target.value)} onBlur={blur("notes")} />
                )}
              </Field>
              <p className="text-[12.5px] text-ink-3">
                Optional readings left blank are filled with typical values by the model, which pulls the result towards average.
              </p>
            </div>
          </Card>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <LivePreview body={body} ready={ready} previousIndex={patient.latest?.riskIndex} />
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 backdrop-blur md:left-[72px] lg:left-[248px]">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <p className="hidden text-[13px] text-ink-3 sm:block">Saving records the readings, the model's result and its explanation.</p>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button to={`/patients/${patient.id}`} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting} className="flex-1 sm:flex-none">
              {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {submitting ? "Saving" : "Save assessment"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

export default function AssessmentNew() {
  const [params, setParams] = useSearchParams();
  const patientId = params.get("patient");
  const list = useApi(() => (patientId ? Promise.resolve(null) : patientsApi.list()), [patientId]);
  const patient = useApi(() => (patientId ? patientsApi.get(patientId) : Promise.resolve(null)), [patientId]);

  return (
    <div className="animate-rise">
      <Breadcrumbs items={[{ label: "Assessments", to: "/assessments" }, { label: "New assessment" }]} />
      <PageHeader
        title="New assessment"
        description="Record today's readings. The model returns a risk category, a 0–100 risk index and the factors behind it."
      />

      {!patientId && (
        <Card className="max-w-2xl p-5 sm:p-6">
          {list.loading && <Skeleton className="h-64" />}
          {list.error && <ErrorState title="Couldn't load patients" error={list.error} onRetry={list.reload} />}
          {list.data && <PatientPicker patients={list.data} autoFocus onSelect={(p) => setParams({ patient: String(p.id) })} />}
        </Card>
      )}

      {patientId && (
        <div className="space-y-5">
          {patient.loading && <Skeleton className="h-24 rounded-card" />}
          {patient.error && (
            <Card>
              <ErrorState
                title={patient.error.isNotFound ? "Patient not found" : "Couldn't load this patient"}
                error={patient.error}
                onRetry={patient.error.isNotFound ? undefined : patient.reload}
              />
              <div className="-mt-6 pb-8 text-center">
                <Button onClick={() => setParams({})}>Choose another patient</Button>
              </div>
            </Card>
          )}
          {patient.data && (
            <>
              <SelectedPatient patient={patient.data} onChange={() => setParams({})} />
              <AssessmentForm key={patient.data.id} patient={patient.data} />
            </>
          )}
        </div>
      )}
    </div>
  );
}
