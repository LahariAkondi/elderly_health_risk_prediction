/**
 * Pure aggregation functions over the mock database. These mirror the
 * responses the FastAPI `/dashboard/summary` and `/patients` endpoints will
 * return in later phases, so the UI contract stays the same when the backend
 * replaces the mock layer.
 */
import { RISK, RISK_ORDER } from "../lib/risk.js";
import { daysSince } from "../lib/format.js";
import { bmiOf } from "../lib/measurements.js";

const DAY = 24 * 60 * 60 * 1000;
import { REASSESS_AFTER_DAYS } from "../lib/patientFilters.js";

export { REASSESS_AFTER_DAYS };

const AGE_BANDS = [
  [60, 64], [65, 69], [70, 74], [75, 79], [80, 84], [85, 89], [90, 120],
];

function historyByPatient(assessments) {
  const map = new Map();
  for (const a of assessments) {
    if (!map.has(a.patientId)) map.set(a.patientId, []);
    map.get(a.patientId).push(a);
  }
  for (const list of map.values()) list.sort((x, y) => new Date(x.assessedAt) - new Date(y.assessedAt));
  return map;
}

/** Readings worth a second look. These are display flags, not model explanations. */
export function flaggedReadings(patient, v) {
  const flags = [];
  if (v.spo2 < 94) flags.push(`SpO₂ ${v.spo2}%`);
  if (v.systolic >= 150 || v.systolic < 100) flags.push(`BP ${v.systolic}/${v.diastolic}`);
  if (v.falls12m >= 2) flags.push(`${v.falls12m} falls this year`);
  if (v.glucose >= 180) flags.push(`Glucose ${v.glucose} mg/dL`);
  if (v.medicationCount >= 5) flags.push(`${v.medicationCount} medications`);
  if (v.heartRate >= 95) flags.push(`HR ${v.heartRate} bpm`);
  return flags;
}

/**
 * Most recent measurements for a patient: the latest assessment's readings, or the
 * registration readings if those are newer (or the patient hasn't been assessed).
 */
export function currentMeasurements(patient, latest) {
  const reg = patient.measurements;
  const useAssessment = latest && (!reg || new Date(latest.assessedAt) >= new Date(reg.recordedAt));
  if (useAssessment) {
    return { ...latest.vitals, source: "assessment", recordedAt: latest.assessedAt };
  }
  if (!reg) return null;
  return {
    ...reg,
    bmi: bmiOf(reg.weightKg, patient.heightCm),
    medicationCount: patient.medications.length,
    source: "registration",
  };
}

function toRow(p, list, now) {
  const latest = list[list.length - 1] ?? null;
  const previous = list.length > 1 ? list[list.length - 2] : null;
  return {
    ...p,
    latest,
    current: currentMeasurements(p, latest),
    previousCategory: previous?.category ?? null,
    assessmentCount: list.length,
    daysSinceAssessment: latest ? daysSince(latest.assessedAt, now) : null,
  };
}

export function buildPatientRows(db, now = new Date()) {
  const hist = historyByPatient(db.assessments);
  return db.patients.map((p) => toRow(p, hist.get(p.id) ?? [], now));
}

/** Full patient record for the profile page: row fields + assessment history (newest first). */
export function buildPatientDetail(db, id, now = new Date()) {
  const p = db.patients.find((x) => x.id === id);
  if (!p) return null;
  const list = db.assessments
    .filter((a) => a.patientId === id)
    .sort((a, b) => new Date(a.assessedAt) - new Date(b.assessedAt));
  const withChange = list.map((a, i) => ({ ...a, previousCategory: i > 0 ? list[i - 1].category : null }));
  return { ...toRow(p, list, now), assessments: withChange.reverse() };
}

function startOfWeek(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const dow = (x.getDay() + 6) % 7; // Monday = 0
  return new Date(x - dow * DAY);
}

export function buildDashboardSummary(db, now = new Date()) {
  const rows = buildPatientRows(db, now);
  const assessed = rows.filter((r) => r.latest);

  const riskCounts = Object.fromEntries(RISK_ORDER.map((k) => [k, 0]));
  assessed.forEach((r) => riskCounts[r.latest.category]++);

  // Category movement against each patient's previous assessment.
  const escalated = assessed.filter(
    (r) => r.previousCategory && RISK[r.latest.category].rank > RISK[r.previousCategory].rank,
  ).length;
  const improved = assessed.filter(
    (r) => r.previousCategory && RISK[r.latest.category].rank < RISK[r.previousCategory].rank,
  ).length;

  const inWindow = (a, from, to) => {
    const d = daysSince(a.assessedAt, now);
    return d >= from && d < to;
  };
  const assessments30 = db.assessments.filter((a) => inWindow(a, 0, 30)).length;
  const assessmentsPrev30 = db.assessments.filter((a) => inWindow(a, 30, 60)).length;
  const newPatients30 = rows.filter((r) => daysSince(r.registeredAt, now) < 30).length;
  const dueForReassessment = assessed
    .filter((r) => r.daysSinceAssessment > REASSESS_AFTER_DAYS)
    .sort((a, b) => b.daysSinceAssessment - a.daysSinceAssessment);

  const ageBands = AGE_BANDS.map(([lo, hi]) => {
    const inBand = rows.filter((r) => r.age >= lo && r.age <= hi);
    const band = { band: hi >= 120 ? `${lo}+` : `${lo}–${hi}`, total: inBand.length };
    RISK_ORDER.forEach((k) => (band[k] = inBand.filter((r) => r.latest?.category === k).length));
    return band;
  });

  // 12 calendar weeks ending with the current week.
  const thisWeek = startOfWeek(now);
  const weeklyActivity = Array.from({ length: 12 }, (_, i) => {
    const start = new Date(thisWeek - (11 - i) * 7 * DAY);
    const end = new Date(start.getTime() + 7 * DAY);
    const inWeek = db.assessments.filter((a) => {
      const t = new Date(a.assessedAt);
      return t >= start && t < end;
    });
    const week = { weekStart: start.toISOString(), total: inWeek.length, current: i === 11 };
    RISK_ORDER.forEach((k) => (week[k] = inWeek.filter((a) => a.category === k).length));
    return week;
  });

  const patientById = new Map(rows.map((r) => [r.id, r]));
  const hist = historyByPatient(db.assessments);
  const recentAssessments = [...db.assessments]
    .sort((a, b) => new Date(b.assessedAt) - new Date(a.assessedAt))
    .slice(0, 7)
    .map((a) => {
      const list = hist.get(a.patientId);
      const idx = list.findIndex((x) => x.id === a.id);
      const patient = patientById.get(a.patientId);
      return {
        ...a,
        patient: { id: patient.id, name: patient.name, code: patient.code, age: patient.age },
        previousCategory: idx > 0 ? list[idx - 1].category : null,
      };
    });

  const attention = assessed
    .filter((r) => r.latest.category === "high")
    .map((r) => ({ ...r, flags: flaggedReadings(r, r.latest.vitals) }))
    .sort((a, b) => b.latest.riskIndex - a.latest.riskIndex);

  // Cohort profile from each patient's latest readings (shares of assessed patients).
  const share = (pred) => (assessed.length ? Math.round((assessed.filter(pred).length / assessed.length) * 100) : 0);
  const profile = [
    { key: "falls", label: "Fell in the past year", value: share((r) => r.latest.vitals.falls12m >= 1) },
    { key: "meds", label: "Take 5+ medications", value: share((r) => r.latest.vitals.medicationCount >= 5) },
    { key: "bp", label: "Systolic BP 140+", value: share((r) => r.latest.vitals.systolic >= 140) },
    { key: "sedentary", label: "Sedentary", value: share((r) => r.latest.vitals.activity === "Sedentary") },
  ];

  return {
    profile,
    totals: {
      patients: rows.length,
      assessedPatients: assessed.length,
      newPatients30,
      assessments30,
      assessmentsPrev30,
      highRisk: riskCounts.high,
      dueForReassessment: dueForReassessment.length,
    },
    riskCounts,
    movement: { escalated, improved },
    ageBands,
    weeklyActivity,
    recentAssessments,
    attention,
    dueForReassessment,
    meanAge: Math.round(rows.reduce((s, r) => s + r.age, 0) / (rows.length || 1)),
  };
}
