/**
 * Patient form schema: default values, conversion between API records and form
 * values, and validation. Used by the registration/edit form and by the mock API
 * (which rejects invalid payloads with a 422 just as FastAPI will).
 */
import { MEASUREMENTS } from "./measurements.js";
import { ACTIVITY_LEVELS, ALCOHOL_USE, GENDERS, SMOKING_STATUSES } from "./patientOptions.js";

export const PATIENT_CODE_PATTERN = /^EHR-\d{4}$/;
const NAME_PATTERN = /^[\p{L}][\p{L}\s.'-]*$/u;
const PHONE_PATTERN = /^\+?[\d\s()-]{7,20}$/;

const MEASUREMENT_FIELDS = ["weightKg", "systolic", "diastolic", "heartRate", "spo2", "glucose", "sleepHours", "falls12m"];
const NUMERIC_FIELDS = ["age", "heightCm", ...MEASUREMENT_FIELDS];

export const EMPTY_PATIENT_FORM = {
  code: "",
  name: "",
  age: "",
  gender: "",
  phone: "",
  emergencyContact: "",
  heightCm: "",
  weightKg: "",
  systolic: "",
  diastolic: "",
  heartRate: "",
  spo2: "",
  glucose: "",
  activity: "",
  sleepHours: "",
  falls12m: "0",
  conditions: [],
  medications: [],
  smoking: "",
  alcohol: "",
  livesAlone: false,
  mobilityAid: false,
  notes: "",
};

/** Field order used to focus the first invalid field after submit. */
export const FIELD_ORDER = [
  "code", "name", "age", "gender", "phone", "emergencyContact",
  "heightCm", "weightKg", "systolic", "diastolic", "heartRate", "spo2", "glucose",
  "conditions", "medications", "falls12m",
  "activity", "sleepHours", "smoking", "alcohol", "notes",
];

export function patientToForm(p) {
  const m = p.measurements ?? {};
  const str = (v) => (v == null ? "" : String(v));
  return {
    ...EMPTY_PATIENT_FORM,
    code: p.code,
    name: p.name,
    age: str(p.age),
    gender: p.gender ?? "",
    phone: p.phone ?? "",
    emergencyContact: p.emergencyContact ?? "",
    heightCm: str(p.heightCm),
    weightKg: str(m.weightKg),
    systolic: str(m.systolic),
    diastolic: str(m.diastolic),
    heartRate: str(m.heartRate),
    spo2: str(m.spo2),
    glucose: str(m.glucose),
    activity: m.activity ?? "",
    sleepHours: str(m.sleepHours),
    falls12m: str(m.falls12m ?? 0),
    conditions: [...(p.conditions ?? [])],
    medications: [...(p.medications ?? [])],
    smoking: p.smoking ?? "",
    alcohol: p.alcohol ?? "",
    livesAlone: Boolean(p.livesAlone),
    mobilityAid: Boolean(p.mobilityAid),
    notes: p.notes ?? "",
  };
}

/** Form values → API payload (the shape POST/PUT /patients accepts). */
export function formToPayload(v) {
  const num = (x) => (x === "" || x == null ? null : Number(x));
  return {
    code: v.code.trim().toUpperCase(),
    name: v.name.trim().replace(/\s+/g, " "),
    age: num(v.age),
    gender: v.gender,
    phone: v.phone.trim() || null,
    emergencyContact: v.emergencyContact.trim() || null,
    heightCm: num(v.heightCm),
    conditions: v.conditions,
    medications: v.medications,
    smoking: v.smoking,
    alcohol: v.alcohol,
    livesAlone: v.livesAlone,
    mobilityAid: v.mobilityAid,
    notes: v.notes.trim() || null,
    measurements: {
      weightKg: num(v.weightKg),
      systolic: num(v.systolic),
      diastolic: num(v.diastolic),
      heartRate: num(v.heartRate),
      spo2: num(v.spo2),
      glucose: num(v.glucose),
      activity: v.activity,
      sleepHours: num(v.sleepHours),
      falls12m: num(v.falls12m),
    },
  };
}

function checkNumber(key, raw, { required = true, label } = {}) {
  const meta = key === "age" ? { label: "Age", min: 60, max: 120, integer: true } : MEASUREMENTS[key];
  const name = label ?? meta.label;
  if (raw === "" || raw == null) return required ? `Enter ${name[0].toLowerCase()}${name.slice(1)}` : null; // keep acronyms ("systolic BP")
  const n = Number(raw);
  if (Number.isNaN(n)) return `${name} must be a number`;
  if (meta.integer && !Number.isInteger(n)) return `${name} must be a whole number`;
  if (key === "age" && n < 60) return "This system is for adults aged 60 and over";
  if (n < meta.min || n > meta.max) {
    return `${name} must be between ${meta.min} and ${meta.max}${meta.unit ? ` ${meta.unit}` : ""}`;
  }
  return null;
}

/**
 * Validates form values. Returns an object of { field: message }; empty means valid.
 * Validates a single field when `only` is given (used on blur).
 */
export function validatePatientForm(v, only) {
  const e = {};
  const want = (k) => !only || only === k;

  if (want("code")) {
    const code = v.code.trim().toUpperCase();
    if (!code) e.code = "Enter a patient ID";
    else if (!PATIENT_CODE_PATTERN.test(code)) e.code = "Use the format EHR-0000";
  }
  if (want("name")) {
    const name = v.name.trim();
    if (!name) e.name = "Enter the patient's full name";
    else if (name.length < 2 || name.length > 80) e.name = "Name must be 2 to 80 characters";
    else if (!NAME_PATTERN.test(name)) e.name = "Use letters, spaces, apostrophes, hyphens or full stops";
  }
  if (want("gender") && !GENDERS.includes(v.gender)) e.gender = "Select a gender";
  if (want("phone") && v.phone.trim() && !PHONE_PATTERN.test(v.phone.trim())) {
    e.phone = "Enter a valid phone number, digits and spaces only";
  }
  if (want("emergencyContact") && v.emergencyContact.length > 120) e.emergencyContact = "Keep this under 120 characters";

  for (const key of NUMERIC_FIELDS) {
    if (!want(key)) continue;
    const msg = checkNumber(key, v[key]);
    if (msg) e[key] = msg;
  }

  // Cross-field: diastolic must be lower than systolic.
  if ((want("diastolic") || want("systolic")) && !e.systolic && !e.diastolic && v.systolic !== "" && v.diastolic !== "") {
    if (Number(v.diastolic) >= Number(v.systolic)) {
      e.diastolic = "Diastolic must be lower than systolic";
    }
  }

  if (want("activity") && !ACTIVITY_LEVELS.some((a) => a.value === v.activity)) e.activity = "Select an activity level";
  if (want("smoking") && !SMOKING_STATUSES.includes(v.smoking)) e.smoking = "Select smoking status";
  if (want("alcohol") && !ALCOHOL_USE.includes(v.alcohol)) e.alcohol = "Select alcohol use";
  if (want("conditions") && v.conditions.length > 25) e.conditions = "Record at most 25 conditions";
  if (want("medications") && v.medications.length > 30) e.medications = "Record at most 30 medications";
  if (want("notes") && v.notes.length > 1000) e.notes = "Keep notes under 1,000 characters";

  return e;
}

/** Validates an API payload (used by the mock server). Returns field errors keyed like the form. */
export function validatePatientPayload(payload) {
  const m = payload.measurements ?? {};
  const str = (x) => (x == null ? "" : String(x));
  return validatePatientForm({
    ...EMPTY_PATIENT_FORM,
    ...payload,
    age: str(payload.age),
    heightCm: str(payload.heightCm),
    phone: payload.phone ?? "",
    emergencyContact: payload.emergencyContact ?? "",
    notes: payload.notes ?? "",
    weightKg: str(m.weightKg),
    systolic: str(m.systolic),
    diastolic: str(m.diastolic),
    heartRate: str(m.heartRate),
    spo2: str(m.spo2),
    glucose: str(m.glucose),
    activity: m.activity ?? "",
    sleepHours: str(m.sleepHours),
    falls12m: str(m.falls12m),
  });
}

// ---------------------------------------------------------------- assessment form

/** Readings an assessment must include; the rest may be left blank (the model imputes them). */
export const ASSESSMENT_REQUIRED = ["weightKg", "systolic", "diastolic", "falls12m"];
export const ASSESSMENT_FIELDS = ["weightKg", "systolic", "diastolic", "heartRate", "spo2", "glucose", "activity", "sleepHours", "falls12m"];

export const EMPTY_ASSESSMENT_FORM = {
  weightKg: "", systolic: "", diastolic: "", heartRate: "", spo2: "", glucose: "",
  activity: "", sleepHours: "", falls12m: "", notes: "",
};

/** Pre-fill from the patient's most recent readings (latest assessment or registration). */
export function assessmentFormFrom(current) {
  if (!current) return { ...EMPTY_ASSESSMENT_FORM };
  const str = (v) => (v == null ? "" : String(v));
  return {
    ...EMPTY_ASSESSMENT_FORM,
    ...Object.fromEntries(ASSESSMENT_FIELDS.map((k) => [k, str(current[k])])),
  };
}

export function validateAssessmentForm(v, only) {
  const e = {};
  const want = (k) => !only || only === k;
  for (const key of ASSESSMENT_FIELDS) {
    if (key === "activity" || !want(key)) continue;
    const msg = checkNumber(key, v[key], { required: ASSESSMENT_REQUIRED.includes(key) });
    if (msg) e[key] = msg;
  }
  if ((want("diastolic") || want("systolic")) && !e.systolic && !e.diastolic && v.systolic !== "" && v.diastolic !== "") {
    if (Number(v.diastolic) >= Number(v.systolic)) e.diastolic = "Diastolic must be lower than systolic";
  }
  if (want("activity") && v.activity && !ACTIVITY_LEVELS.some((a) => a.value === v.activity)) e.activity = "Select an activity level";
  if (want("notes") && v.notes.length > 1000) e.notes = "Keep notes under 1,000 characters";
  return e;
}

/** Form values -> POST /assessments body. Blank optional readings are sent as null. */
export function assessmentPayload(patientId, v) {
  const num = (x) => (x === "" || x == null ? null : Number(x));
  return {
    patientId: Number(patientId),
    measurements: {
      weightKg: num(v.weightKg),
      systolic: num(v.systolic),
      diastolic: num(v.diastolic),
      heartRate: num(v.heartRate),
      spo2: num(v.spo2),
      glucose: num(v.glucose),
      activity: v.activity || null,
      sleepHours: num(v.sleepHours),
      falls12m: num(v.falls12m),
    },
    notes: v.notes.trim() || null,
  };
}
