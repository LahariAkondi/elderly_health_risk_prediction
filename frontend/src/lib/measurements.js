/**
 * Measurement metadata shared by forms, validation, profile cards and charts.
 *
 * - `min`/`max`: plausibility limits for data entry (rejects typos, not clinical judgement).
 * - `typical`: a general adult reference range, used only to add context to a reading.
 *   It is NOT a diagnostic threshold and is labelled as such in the UI.
 *
 * The backend (Phase 2) mirrors these limits in its Pydantic schemas.
 */
export const MEASUREMENTS = {
  heightCm: { label: "Height", unit: "cm", min: 120, max: 220, step: 0.5, decimals: 1 },
  weightKg: { label: "Weight", unit: "kg", min: 30, max: 200, step: 0.1, decimals: 1 },
  systolic: { label: "Systolic BP", unit: "mmHg", min: 70, max: 250, step: 1, typical: [90, 139] },
  diastolic: { label: "Diastolic BP", unit: "mmHg", min: 40, max: 150, step: 1, typical: [60, 89] },
  heartRate: { label: "Heart rate", unit: "bpm", min: 30, max: 200, step: 1, typical: [60, 100] },
  spo2: { label: "Oxygen saturation", short: "SpO₂", unit: "%", min: 70, max: 100, step: 1, typical: [95, 100] },
  glucose: { label: "Blood glucose", unit: "mg/dL", min: 40, max: 600, step: 1, typical: [70, 140] },
  sleepHours: { label: "Sleep duration", unit: "h/night", min: 0, max: 16, step: 0.5, decimals: 1, typical: [7, 9] },
  falls12m: { label: "Falls in past 12 months", unit: "", min: 0, max: 20, step: 1, integer: true },
  bmi: { label: "BMI", unit: "kg/m²", typical: [18.5, 24.9], decimals: 1 },
};

/** Position of a value relative to its typical range: "below" | "within" | "above" | null. */
export function rangeStatus(key, value) {
  const t = MEASUREMENTS[key]?.typical;
  if (!t || value == null || Number.isNaN(value)) return null;
  if (value < t[0]) return "below";
  if (value > t[1]) return "above";
  return "within";
}

export function bmiOf(weightKg, heightCm) {
  const w = Number(weightKg);
  const h = Number(heightCm) / 100;
  if (!w || !h) return null;
  return Math.round((w / (h * h)) * 10) / 10;
}
