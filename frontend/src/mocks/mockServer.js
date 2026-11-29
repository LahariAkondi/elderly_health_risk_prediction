/**
 * Temporary in-browser mock of the FastAPI backend.
 *
 * - Data starts from the seeded synthetic database and is persisted to
 *   localStorage, so records you add, edit or delete survive a page reload.
 *   If storage is unavailable it silently falls back to memory.
 * - Behaves like the planned API: 404 for unknown IDs, 409 for duplicate patient
 *   IDs, 422 with field errors for invalid payloads, realistic latency.
 * - Append `?mockError=1` to the URL to make every request fail (preview error states).
 *
 * Replaced by HTTP calls when VITE_USE_MOCK_API=false (see src/api/).
 */
import { ApiError } from "../api/errors.js";
import { generateMockDb } from "./generateMockDb.js";
import { buildDashboardSummary, buildPatientDetail, buildPatientRows } from "./selectors.js";
import { validatePatientPayload } from "../lib/patientSchema.js";

const STORAGE_KEY = "ehr-mock-db-v3";
// No artificial latency under the test runner.
const LATENCY_MS = import.meta.env?.MODE === "test" ? 0 : 350;

function load() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.patients) && Array.isArray(parsed?.assessments)) return parsed;
    }
  } catch {
    /* storage unavailable or corrupt: fall through to fresh data */
  }
  return generateMockDb(new Date());
}

let db = load();

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    /* in-memory only */
  }
}

function respond(producer, latency = LATENCY_MS) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const search = typeof window !== "undefined" ? window.location.search : "";
      if (new URLSearchParams(search).has("mockError")) {
        reject(new ApiError({ code: "NETWORK_ERROR", message: "The server didn't respond. Check that the API is running, then try again." }));
        return;
      }
      try {
        resolve(structuredClone(producer()));
      } catch (err) {
        reject(err instanceof ApiError ? err : new ApiError({ status: 500, message: err.message }));
      }
    }, LATENCY_MS === 0 ? 0 : latency);
  });
}

const notFound = (id) =>
  new ApiError({ status: 404, code: "PATIENT_NOT_FOUND", message: `No patient with ID ${id} exists. It may have been deleted.` });

function assertValid(payload, ignoreId = null) {
  const details = validatePatientPayload(payload);
  if (Object.keys(details).length) {
    throw new ApiError({ status: 422, code: "VALIDATION_ERROR", message: "Some fields need attention.", details });
  }
  const code = payload.code.trim().toUpperCase();
  const clash = db.patients.find((p) => p.code === code && p.id !== ignoreId);
  if (clash) {
    throw new ApiError({
      status: 409,
      code: "DUPLICATE_CODE",
      message: `Patient ID ${code} is already used by ${clash.name}.`,
      details: { code: `${code} is already in use. Choose another ID.` },
    });
  }
}

function nextCode() {
  const max = db.patients.reduce((m, p) => Math.max(m, Number(p.code.slice(4)) || 0), 0);
  return `EHR-${String(max + 1).padStart(4, "0")}`;
}

function sanitize(payload) {
  return {
    code: payload.code.trim().toUpperCase(),
    name: payload.name.trim(),
    age: payload.age,
    gender: payload.gender,
    phone: payload.phone ?? null,
    emergencyContact: payload.emergencyContact ?? null,
    heightCm: payload.heightCm,
    conditions: [...new Set(payload.conditions)],
    medications: [...new Set(payload.medications)],
    smoking: payload.smoking,
    alcohol: payload.alcohol,
    livesAlone: Boolean(payload.livesAlone),
    mobilityAid: Boolean(payload.mobilityAid),
    notes: payload.notes ?? null,
  };
}

const sameMeasurements = (a, b) =>
  a && b && Object.keys(b).every((k) => k === "recordedAt" || a[k] === b[k]);

export const mockServer = {
  listPatients: () => respond(() => buildPatientRows(db)),

  getPatient: (id) =>
    respond(() => {
      const detail = buildPatientDetail(db, Number(id));
      if (!detail) throw notFound(id);
      return detail;
    }),

  nextPatientCode: () => respond(() => ({ code: nextCode() }), 150),

  createPatient: (payload) =>
    respond(() => {
      assertValid(payload);
      const now = new Date().toISOString();
      const id = db.patients.reduce((m, p) => Math.max(m, p.id), 0) + 1;
      const patient = {
        id,
        ...sanitize(payload),
        measurements: { ...payload.measurements, recordedAt: now },
        registeredAt: now,
        updatedAt: now,
        isSynthetic: false,
      };
      db = { ...db, patients: [...db.patients, patient] };
      persist();
      return buildPatientDetail(db, id);
    }, 600),

  updatePatient: (id, payload) =>
    respond(() => {
      const numId = Number(id);
      const existing = db.patients.find((p) => p.id === numId);
      if (!existing) throw notFound(id);
      assertValid(payload, numId);
      const now = new Date().toISOString();
      const measurements = sameMeasurements(existing.measurements, payload.measurements)
        ? existing.measurements
        : { ...payload.measurements, recordedAt: now };
      const updated = { ...existing, ...sanitize(payload), measurements, updatedAt: now };
      db = { ...db, patients: db.patients.map((p) => (p.id === numId ? updated : p)) };
      persist();
      return buildPatientDetail(db, numId);
    }, 600),

  deletePatient: (id) =>
    respond(() => {
      const numId = Number(id);
      if (!db.patients.some((p) => p.id === numId)) throw notFound(id);
      db = {
        ...db,
        patients: db.patients.filter((p) => p.id !== numId),
        assessments: db.assessments.filter((a) => a.patientId !== numId),
      };
      persist();
      return null;
    }, 500),

  getDashboardSummary: () => respond(() => buildDashboardSummary(db)),

  /** Restores the original synthetic dataset (used by Settings in a later phase). */
  resetDemoData: () =>
    respond(() => {
      db = generateMockDb(new Date());
      persist();
      return null;
    }),
};
