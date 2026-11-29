/**
 * Builds the in-memory mock database for the Phase 1 frontend.
 *
 * IMPORTANT: risk categories here come from `placeholderRiskScore`, a simple
 * additive rule used ONLY so the UI has plausible data before the ML model exists.
 * It is not the model, not clinically derived, and will be replaced by the
 * backend prediction API in a later phase.
 *
 * Output is deterministic (seeded PRNG), and dates are relative to "today", so
 * the dashboard always looks current.
 */
import { SYNTHETIC_PATIENTS } from "./patients.js";
import { bmiOf } from "../lib/measurements.js";

const DAY = 24 * 60 * 60 * 1000;

function mulberry32(seed) {
  let a = seed;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round1 = (n) => Math.round(n * 10) / 10;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export { bmiOf };

/** Phase 1 placeholder rule; see file header. Returns 0–100. */
export function placeholderRiskScore(patient, v) {
  const bmi = bmiOf(v.weightKg, patient.heightCm);
  let s = (patient.age - 60) * 0.8;
  s += Math.min(v.falls12m, 3) * 8;
  s += v.medicationCount >= 5 ? 10 : 0;
  s += v.medicationCount >= 8 ? 5 : 0;
  s += v.spo2 < 92 ? 14 : v.spo2 < 95 ? 6 : 0;
  s += v.systolic >= 160 || v.systolic < 100 ? 8 : v.systolic >= 140 ? 4 : 0;
  s += v.glucose >= 180 ? 8 : v.glucose >= 126 ? 4 : 0;
  s += { Sedentary: 10, Light: 4, Moderate: 0, Active: -4 }[v.activity] ?? 0;
  s += v.sleepHours < 6 || v.sleepHours > 9 ? 5 : 0;
  s += { Current: 7, Former: 2, Never: 0 }[patient.smoking] ?? 0;
  s += patient.conditions.length * 3;
  s += patient.mobilityAid ? 6 : 0;
  s += patient.livesAlone ? 3 : 0;
  s += bmi < 18.5 ? 6 : bmi >= 30 ? 4 : 0;
  return Math.round(clamp(s, 0, 100));
}

export function categoryFromScore(score) {
  if (score >= 60) return "high";
  if (score >= 25) return "moderate";
  return "low";
}

const ACTIVITY_LEVELS = ["Sedentary", "Light", "Moderate", "Active"];

function jitterVitals(base, rand, drift) {
  // drift > 0: an older reading that was healthier than today (patient has since declined).
  // drift < 0: an older reading that was worse (patient has since improved).
  const j = (range) => (rand() * 2 - 1) * range;
  const activityIdx = ACTIVITY_LEVELS.indexOf(base.activity);
  const activityShift = Math.abs(drift) >= 1 && rand() > 0.35 ? Math.sign(drift) : 0;
  return {
    weightKg: round1(base.weightKg + j(1.5) + drift * 0.8),
    systolic: Math.round(base.systolic - drift * 12 + j(6)),
    diastolic: Math.round(base.diastolic - drift * 5 + j(4)),
    heartRate: Math.round(base.heartRate - drift * 4 + j(4)),
    spo2: Math.round(clamp(base.spo2 + drift * 2 + j(1), 85, 100)),
    glucose: Math.round(base.glucose - drift * 20 + j(10)),
    activity: ACTIVITY_LEVELS[clamp(activityIdx + activityShift, 0, 3)],
    sleepHours: round1(clamp(base.sleepHours + j(0.5), 3, 12)),
    falls12m: Math.max(0, base.falls12m - (drift > 0 ? 1 : drift < 0 ? -1 : 0)),
  };
}

export function generateMockDb(now = new Date()) {
  const rand = mulberry32(20261120);
  const today = new Date(now);
  today.setHours(9, 0, 0, 0);

  const patients = [];
  const assessments = [];
  let assessmentSeq = 1;

  SYNTHETIC_PATIENTS.forEach((p, i) => {
    const id = i + 1;
    const nAssessments = 1 + Math.floor(rand() * 4); // 1–4
    // Most patients assessed recently; a handful drift past the 45-day reassessment window.
    const latestDaysAgo = i % 6 === 5 ? 48 + Math.floor(rand() * 30) : Math.floor(rand() * 34);
    const gaps = Array.from({ length: nAssessments - 1 }, () => 14 + Math.floor(rand() * 24));
    const registeredDaysAgo = latestDaysAgo + gaps.reduce((a, b) => a + b, 0) + 2 + Math.floor(rand() * 20);

    const registeredAt = new Date(today - registeredDaysAgo * DAY).toISOString();
    const patient = {
      id,
      code: p.code,
      name: p.name,
      age: p.age,
      gender: p.gender,
      // 07700 900xxx is a UK range reserved for fiction, so these can never be real numbers.
      phone: `07700 900${String(100 + id * 7).padStart(3, "0")}`,
      emergencyContact: null,
      heightCm: p.heightCm,
      conditions: p.conditions,
      medications: p.medications,
      smoking: p.smoking,
      alcohol: p.alcohol,
      livesAlone: p.livesAlone,
      mobilityAid: p.mobilityAid,
      notes: null,
      measurements: null, // filled with the registration (earliest) reading below
      registeredAt,
      updatedAt: registeredAt,
      isSynthetic: true,
    };
    patients.push(patient);

    let daysAgo = latestDaysAgo;
    const history = [];
    for (let k = 0; k < nAssessments; k++) {
      const drift = k === 0 ? 0 : k * (rand() > 0.4 ? 1 : -1);
      const raw = k === 0 ? { ...p.baseline } : jitterVitals(p.baseline, rand, drift);
      const vitals = { ...raw, medicationCount: p.medications.length };
      const score = placeholderRiskScore(p, vitals);
      // Clinic hours, 09:00–17:00; never in the future.
      const slot = new Date(today - daysAgo * DAY + Math.floor(rand() * 16) * 30 * 60 * 1000);
      const at = slot > now ? new Date(now - 45 * 60 * 1000) : slot;
      history.push({
        patientId: id,
        assessedAt: at.toISOString(),
        vitals: { ...vitals, bmi: bmiOf(vitals.weightKg, p.heightCm) },
        riskIndex: score, // mock stand-in for the model's 0–100 risk index
        category: categoryFromScore(score),
      });
      if (k < gaps.length) daysAgo += gaps[k];
    }
    const { medicationCount, bmi, ...earliest } = history[history.length - 1].vitals;
    patient.measurements = { ...earliest, recordedAt: registeredAt };

    // Oldest first so IDs increase with time.
    history.reverse().forEach((a) => assessments.push({ id: assessmentSeq++, ...a }));
  });

  assessments.sort((a, b) => new Date(a.assessedAt) - new Date(b.assessedAt));
  assessments.forEach((a, idx) => (a.id = idx + 1));

  return { patients, assessments, generatedAt: today.toISOString() };
}
