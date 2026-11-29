import { useEffect, useMemo, useRef, useState } from "react";
import { CircleAlert, Info, Loader2 } from "lucide-react";
import { Card } from "../ui/Card.jsx";
import { Button } from "../ui/Button.jsx";
import { Modal } from "../ui/Modal.jsx";
import { ChoiceGroup, ConditionPicker, Field, Select, Switch, TagInput, TextInput, Textarea } from "../forms/controls.jsx";
import { FIELD_ORDER, formToPayload, validatePatientForm } from "../../lib/patientSchema.js";
import { ACTIVITY_LEVELS, ALCOHOL_USE, COMMON_CONDITIONS, GENDERS, POLYPHARMACY_THRESHOLD, SMOKING_STATUSES } from "../../lib/patientOptions.js";
import { MEASUREMENTS, bmiOf, rangeStatus } from "../../lib/measurements.js";
import { ApiError } from "../../api/errors.js";

const SECTIONS = [
  { id: "identity", title: "Identity and contact", fields: ["code", "name", "age", "gender", "phone", "emergencyContact"] },
  { id: "measurements", title: "Measurements", fields: ["heightCm", "weightKg", "systolic", "diastolic", "heartRate", "spo2", "glucose"] },
  { id: "history", title: "Medical history", fields: ["conditions", "medications", "falls12m"] },
  { id: "lifestyle", title: "Lifestyle and living situation", fields: ["activity", "sleepHours", "smoking", "alcohol"] },
  { id: "notes", title: "Notes", fields: ["notes"] },
];

const MED_SUGGESTIONS = [
  "Amlodipine", "Atorvastatin", "Metformin", "Aspirin", "Bisoprolol", "Ramipril", "Losartan", "Levothyroxine",
  "Omeprazole", "Furosemide", "Apixaban", "Paracetamol", "Insulin glargine", "Donepezil", "Salbutamol", "Vitamin D",
];

function typicalHint(key) {
  const m = MEASUREMENTS[key];
  return m.typical ? `Typical adult range ${m.typical[0]}–${m.typical[1]} ${m.unit}` : undefined;
}

function Section({ id, title, description, children }) {
  return (
    <Card as="section" id={`section-${id}`} aria-labelledby={`section-${id}-title`} className="scroll-mt-24 p-5 sm:p-6">
      <h2 id={`section-${id}-title`} className="text-[16px] font-semibold text-ink">
        {title}
      </h2>
      {description && <p className="mt-1 text-[13.5px] text-ink-3">{description}</p>}
      <div className="mt-5">{children}</div>
    </Card>
  );
}

/**
 * Registration and edit form for a patient.
 * `onSubmit(payload)` must return a promise; ApiError field details are shown inline.
 */
export function PatientForm({ mode, initialValues, onSubmit, onCancel }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [showSummary, setShowSummary] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const summaryRef = useRef(null);
  const formRef = useRef(null);

  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(initialValues), [values, initialValues]);
  const errorList = FIELD_ORDER.filter((k) => errors[k]).map((k) => [k, errors[k]]);
  const bmi = bmiOf(values.weightKg, values.heightCm);

  // Browser-level guard for reloads / tab close while there are unsaved changes.
  useEffect(() => {
    if (!dirty || submitting) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, submitting]);

  function revalidate(next, key) {
    const fieldErrs = validatePatientForm(next, key);
    setErrors((prev) => {
      const out = { ...prev };
      delete out[key];
      // Systolic changes can resolve or create a diastolic error.
      if (key === "systolic") delete out.diastolic;
      return { ...out, ...fieldErrs, ...(key === "systolic" ? validatePatientForm(next, "diastolic") : {}) };
    });
  }

  // Fields waiting for re-validation against the latest committed values.
  // key -> true means "validate regardless" (blur); false means "only if touched or already invalid".
  const pendingValidation = useRef(new Map());

  useEffect(() => {
    if (!pendingValidation.current.size) return;
    for (const [key, force] of pendingValidation.current) {
      if (force || touched[key] || errors[key]) revalidate(values, key);
    }
    pendingValidation.current.clear();
  }, [values, touched]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Updates one field. `value` may be an updater fn so rapid successive changes never use stale state. */
  function set(key, value) {
    setValues((prev) => ({ ...prev, [key]: typeof value === "function" ? value(prev[key]) : value }));
    if (!pendingValidation.current.get(key)) pendingValidation.current.set(key, false);
  }

  function blur(key) {
    pendingValidation.current.set(key, true);
    setTouched((t) => (t[key] ? { ...t } : { ...t, [key]: true }));
  }

  function focusField(key) {
    const el = formRef.current?.querySelector(`[data-field="${key}"]`) ?? formRef.current?.querySelector(`[name="${key}"]`);
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    el?.focus({ preventScroll: true });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError(null);
    const all = validatePatientForm(values);
    setErrors(all);
    setTouched(Object.fromEntries(FIELD_ORDER.map((k) => [k, true])));
    if (Object.keys(all).length) {
      setShowSummary(true);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setShowSummary(false);
    setSubmitting(true);
    try {
      await onSubmit(formToPayload(values));
    } catch (err) {
      const fieldErrors = err instanceof ApiError ? err.fieldErrors : {};
      if (Object.keys(fieldErrors).length) {
        setErrors(fieldErrors);
        setShowSummary(true);
        requestAnimationFrame(() => summaryRef.current?.focus());
      } else {
        setFormError(err.message || "Couldn't save the patient. Try again.");
      }
      setSubmitting(false);
    }
  }

  function cancel() {
    if (dirty) setConfirmLeave(true);
    else onCancel();
  }

  // Props shared by numeric inputs.
  const num = (key, extra = {}) => (aria) => (
    <TextInput
      {...aria}
      data-field={key}
      inputMode="decimal"
      autoComplete="off"
      value={values[key]}
      onChange={(e) => set(key, e.target.value)}
      onBlur={() => blur(key)}
      suffix={MEASUREMENTS[key]?.unit}
      {...extra}
    />
  );

  const sectionErrorCount = (s) => s.fields.filter((f) => errors[f]).length;
  const medCount = values.medications.length;
  const bmiStatus = rangeStatus("bmi", bmi);

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="pb-24">
      <div className="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)]">
        {/* Section navigation (desktop) */}
        <nav aria-label="Form sections" className="hidden lg:block">
          <ol className="sticky top-24 space-y-0.5">
            {SECTIONS.map((s, i) => {
              const count = sectionErrorCount(s);
              return (
                <li key={s.id}>
                  <a
                    href={`#section-${s.id}`}
                    className="flex items-center gap-3 rounded-control px-3 py-2 text-[13.5px] text-ink-2 transition-colors hover:bg-surface hover:text-ink"
                  >
                    <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-surface text-[12px] font-semibold text-ink-3 ring-1 ring-line">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{s.title}</span>
                    {count > 0 && (
                      <span className="tabular rounded-full bg-risk-high-soft px-1.5 text-[11.5px] font-semibold text-risk-high-ink">
                        {count}
                      </span>
                    )}
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="min-w-0 space-y-5">
          {showSummary && errorList.length > 0 && (
            <div
              ref={summaryRef}
              tabIndex={-1}
              role="alert"
              className="rounded-card border border-risk-high/30 bg-risk-high-soft p-4 focus:outline-none sm:p-5"
            >
              <p className="flex items-center gap-2 text-[14px] font-semibold text-risk-high-ink">
                <CircleAlert className="size-4.5" aria-hidden="true" />
                {errorList.length === 1 ? "1 field needs attention" : `${errorList.length} fields need attention`}
              </p>
              <ul className="mt-2 space-y-1 pl-6.5 text-[13.5px]">
                {errorList.map(([key, msg]) => (
                  <li key={key}>
                    <button type="button" onClick={() => focusField(key)} className="text-left text-risk-high-ink underline underline-offset-2 hover:no-underline">
                      {msg}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {formError && (
            <div role="alert" className="flex items-start gap-2 rounded-card border border-risk-high/30 bg-risk-high-soft p-4 text-[13.5px] text-risk-high-ink">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {formError}
            </div>
          )}

          <Section id="identity" title="Identity and contact" description="Patient ID, name and contact details. Name and contact are not used by the model.">
            <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
              <Field label="Patient ID" error={errors.code} hint={mode === "create" ? "Suggested automatically. You can change it." : "Format EHR-0000"}>
                {(aria) => (
                  <TextInput
                    {...aria}
                    data-field="code"
                    value={values.code}
                    onChange={(e) => set("code", e.target.value.toUpperCase())}
                    onBlur={() => blur("code")}
                    autoComplete="off"
                    spellCheck={false}
                    className="tabular uppercase"
                  />
                )}
              </Field>
              <Field label="Full name" error={errors.name}>
                {(aria) => (
                  <TextInput
                    {...aria}
                    data-field="name"
                    value={values.name}
                    onChange={(e) => set("name", e.target.value)}
                    onBlur={() => blur("name")}
                    autoComplete="off"
                    placeholder="e.g. Margaret Ellison"
                  />
                )}
              </Field>
              <Field label="Age" error={errors.age} hint="60 or over">
                {num("age", { suffix: "years", inputMode: "numeric" })}
              </Field>
              <Field as="fieldset" label="Gender" error={errors.gender}>
                {(aria) => (
                  <ChoiceGroup
                    name="gender"
                    options={GENDERS.map((g) => ({ value: g }))}
                    value={values.gender}
                    onChange={(v) => set("gender", v)}
                    onBlur={() => blur("gender")}
                    invalid={Boolean(errors.gender)}
                    describedBy={aria["aria-describedby"]}
                  />
                )}
              </Field>
              <Field label="Phone" optional error={errors.phone}>
                {(aria) => (
                  <TextInput
                    {...aria}
                    data-field="phone"
                    type="tel"
                    value={values.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    onBlur={() => blur("phone")}
                    autoComplete="off"
                    placeholder="07700 900123"
                  />
                )}
              </Field>
              <Field label="Emergency contact" optional error={errors.emergencyContact} hint="Name and relationship">
                {(aria) => (
                  <TextInput
                    {...aria}
                    data-field="emergencyContact"
                    value={values.emergencyContact}
                    onChange={(e) => set("emergencyContact", e.target.value)}
                    onBlur={() => blur("emergencyContact")}
                    autoComplete="off"
                    placeholder="e.g. Sarah Ellison, daughter"
                  />
                )}
              </Field>
            </div>
          </Section>

          <Section
            id="measurements"
            title="Measurements"
            description={
              mode === "create"
                ? "Readings taken at registration. New assessments record fresh readings later."
                : "Readings recorded at registration. Changing them updates the recorded date."
            }
          >
            <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="Height" error={errors.heightCm}>{num("heightCm")}</Field>
              <Field label="Weight" error={errors.weightKg}>{num("weightKg")}</Field>
              <div>
                <p className="mb-1.5 text-[13px] font-medium text-ink">BMI</p>
                <div className="flex h-10 items-center gap-2 rounded-control border border-dashed border-line-strong bg-sunken px-3" aria-live="polite">
                  <span className="tabular text-[14px] font-semibold text-ink">{bmi ?? "—"}</span>
                  <span className="text-[13px] text-ink-3">kg/m²</span>
                  {bmiStatus && bmiStatus !== "within" && (
                    <span className="ml-auto text-[12px] font-medium text-ink-2">{bmiStatus === "above" ? "Above" : "Below"} 18.5–24.9</span>
                  )}
                </div>
                <p className="mt-1.5 text-[12.5px] text-ink-3">Calculated from height and weight</p>
              </div>
              <Field label="Systolic BP" error={errors.systolic} hint={typicalHint("systolic")}>{num("systolic", { inputMode: "numeric" })}</Field>
              <Field label="Diastolic BP" error={errors.diastolic} hint={typicalHint("diastolic")}>{num("diastolic", { inputMode: "numeric" })}</Field>
              <Field label="Heart rate" error={errors.heartRate} hint={typicalHint("heartRate")}>{num("heartRate", { inputMode: "numeric" })}</Field>
              <Field label="Oxygen saturation (SpO₂)" error={errors.spo2} hint={typicalHint("spo2")}>{num("spo2", { inputMode: "numeric" })}</Field>
              <Field label="Blood glucose" error={errors.glucose} hint={typicalHint("glucose")}>{num("glucose", { inputMode: "numeric" })}</Field>
            </div>
            <p className="mt-5 flex items-start gap-2 text-[12.5px] text-ink-3">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              Typical ranges are general adult references for context only. They are not diagnostic thresholds.
            </p>
          </Section>

          <Section id="history" title="Medical history">
            <div className="space-y-6">
              <Field label="Medical conditions" optional error={errors.conditions} hint="Select all that apply, or add one that isn't listed.">
                {(aria) => (
                  <ConditionPicker
                    {...aria}
                    data-field="conditions"
                    common={COMMON_CONDITIONS}
                    values={values.conditions}
                    onChange={(v) => set("conditions", v)}
                  />
                )}
              </Field>
              <Field
                label="Current medications"
                optional
                error={errors.medications}
                hint={
                  medCount >= POLYPHARMACY_THRESHOLD
                    ? `${medCount} medications recorded. ${POLYPHARMACY_THRESHOLD} or more is often reviewed as polypharmacy.`
                    : "Press Enter or type a comma after each medication."
                }
              >
                {(aria) => (
                  <TagInput
                    {...aria}
                    data-field="medications"
                    values={values.medications}
                    onChange={(v) => set("medications", v)}
                    placeholder="e.g. Amlodipine"
                    suggestions={MED_SUGGESTIONS}
                  />
                )}
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Falls in the past 12 months" error={errors.falls12m} hint="Enter 0 if none">
                  {num("falls12m", { inputMode: "numeric", suffix: undefined })}
                </Field>
              </div>
            </div>
          </Section>

          <Section id="lifestyle" title="Lifestyle and living situation">
            <div className="space-y-6">
              <Field as="fieldset" label="Activity level" error={errors.activity}>
                {(aria) => (
                  <ChoiceGroup
                    name="activity"
                    columns={4}
                    options={ACTIVITY_LEVELS}
                    value={values.activity}
                    onChange={(v) => set("activity", v)}
                    onBlur={() => blur("activity")}
                    invalid={Boolean(errors.activity)}
                    describedBy={aria["aria-describedby"]}
                  />
                )}
              </Field>
              <div className="grid gap-x-5 gap-y-5 sm:grid-cols-3">
                <Field label="Sleep duration" error={errors.sleepHours} hint="Average per night">
                  {num("sleepHours")}
                </Field>
                <Field label="Smoking" error={errors.smoking}>
                  {(aria) => (
                    <Select
                      {...aria}
                      name="smoking"
                      required
                      value={values.smoking}
                      placeholder="Select status"
                      options={SMOKING_STATUSES}
                      onChange={(e) => set("smoking", e.target.value)}
                      onBlur={() => blur("smoking")}
                    />
                  )}
                </Field>
                <Field label="Alcohol use" error={errors.alcohol}>
                  {(aria) => (
                    <Select
                      {...aria}
                      name="alcohol"
                      required
                      value={values.alcohol}
                      placeholder="Select use"
                      options={ALCOHOL_USE}
                      onChange={(e) => set("alcohol", e.target.value)}
                      onBlur={() => blur("alcohol")}
                    />
                  )}
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Switch
                  label="Lives alone"
                  description="No one else lives in the home"
                  checked={values.livesAlone}
                  onChange={(v) => set("livesAlone", v)}
                />
                <Switch
                  label="Uses a mobility aid"
                  description="Cane, walker or wheelchair"
                  checked={values.mobilityAid}
                  onChange={(v) => set("mobilityAid", v)}
                />
              </div>
            </div>
          </Section>

          <Section id="notes" title="Notes">
            <Field label="Additional notes" optional error={errors.notes} hint={`${values.notes.length} / 1,000 characters`}>
              {(aria) => (
                <Textarea
                  {...aria}
                  data-field="notes"
                  value={values.notes}
                  onChange={(e) => set("notes", e.target.value)}
                  onBlur={() => blur("notes")}
                  placeholder="Anything else relevant, such as care arrangements or recent changes"
                />
              )}
            </Field>
          </Section>
        </div>
      </div>

      {/* Sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 backdrop-blur md:left-[72px] lg:left-[248px]">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <p className="hidden text-[13px] text-ink-3 sm:block">
            {dirty ? "You have unsaved changes" : mode === "create" ? "All fields are required unless marked optional" : "No changes yet"}
          </p>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button onClick={cancel} disabled={submitting} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={submitting || (mode === "edit" && !dirty)} className="flex-1 sm:flex-none">
              {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {submitting ? "Saving" : mode === "create" ? "Register patient" : "Save changes"}
            </Button>
          </div>
        </div>
      </div>

      <Modal
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        size="sm"
        title="Discard unsaved changes?"
        description="The changes you've made to this form will be lost."
        footer={
          <>
            <Button onClick={() => setConfirmLeave(false)}>Keep editing</Button>
            <Button variant="danger" onClick={onCancel}>
              Discard changes
            </Button>
          </>
        }
      />
    </form>
  );
}
