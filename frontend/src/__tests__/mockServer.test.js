import { describe, expect, it } from "vitest";
import { mockServer } from "../mocks/mockServer.js";
import { ApiError } from "../api/errors.js";

const payload = (over = {}) => ({
  code: "EHR-0900",
  name: "Test Patient",
  age: 70,
  gender: "Female",
  phone: null,
  emergencyContact: null,
  heightCm: 160,
  conditions: ["Hypertension"],
  medications: ["Amlodipine"],
  smoking: "Never",
  alcohol: "None",
  livesAlone: false,
  mobilityAid: false,
  notes: null,
  measurements: { weightKg: 60, systolic: 130, diastolic: 80, heartRate: 70, spo2: 97, glucose: 100, activity: "Light", sleepHours: 7, falls12m: 0 },
  ...over,
});

describe("mock patients API", () => {
  it("lists the 24 synthetic patients", async () => {
    const rows = await mockServer.listPatients();
    expect(rows).toHaveLength(24);
    expect(rows.every((r) => r.isSynthetic)).toBe(true);
  });

  it("suggests the next free patient ID", async () => {
    expect(await mockServer.nextPatientCode()).toEqual({ code: "EHR-0025" });
  });

  it("creates, reads, updates and deletes a patient", async () => {
    const created = await mockServer.createPatient(payload());
    expect(created.id).toBeGreaterThan(24);
    expect(created.latest).toBeNull();
    expect(created.current.source).toBe("registration");

    const updated = await mockServer.updatePatient(created.id, payload({ name: "Renamed Patient" }));
    expect(updated.name).toBe("Renamed Patient");
    expect(updated.measurements.recordedAt).toBe(created.measurements.recordedAt); // unchanged readings keep their date

    await mockServer.deletePatient(created.id);
    await expect(mockServer.getPatient(created.id)).rejects.toMatchObject({ status: 404 });
  });

  it("rejects duplicate patient IDs with 409 and a field error", async () => {
    const err = await mockServer.createPatient(payload({ code: "EHR-0001" })).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(409);
    expect(err.fieldErrors.code).toMatch(/already in use/);
  });

  it("rejects invalid payloads with 422 field errors", async () => {
    const err = await mockServer.createPatient(payload({ age: 45 })).catch((e) => e);
    expect(err.status).toBe(422);
    expect(err.fieldErrors.age).toBeTruthy();
  });

  it("deletes a patient's assessments along with the patient", async () => {
    const target = (await mockServer.listPatients()).find((r) => r.assessmentCount > 1);
    const before = await mockServer.getDashboardSummary();
    await mockServer.deletePatient(target.id);
    const after = await mockServer.getDashboardSummary();
    expect(after.totals.patients).toBe(before.totals.patients - 1);
    expect(after.recentAssessments.some((a) => a.patientId === target.id)).toBe(false);
  });
});
