import { describe, expect, it } from "vitest";
import { DEFAULT_FILTERS, filterPatients, filtersFromParams, sortFromParams, sortPatients, toParams } from "../lib/patientFilters.js";

const rows = [
  { id: 1, name: "Ann Lee", code: "EHR-0001", age: 64, gender: "Female", conditions: ["Asthma"], latest: { category: "low", riskIndex: 10, assessedAt: "2026-11-01" }, daysSinceAssessment: 19, registeredAt: "2026-01-01" },
  { id: 2, name: "Bob Ray", code: "EHR-0002", age: 88, gender: "Male", conditions: ["COPD"], latest: { category: "high", riskIndex: 80, assessedAt: "2026-08-01" }, daysSinceAssessment: 111, registeredAt: "2026-02-01" },
  { id: 3, name: "Cy Moss", code: "EHR-0003", age: 72, gender: "Male", conditions: [], latest: null, daysSinceAssessment: null, registeredAt: "2026-11-19" },
];
const f = (over) => ({ ...DEFAULT_FILTERS, ...over });
const ids = (list) => list.map((r) => r.id);

describe("filterPatients", () => {
  it("searches by name or ID, case-insensitively", () => {
    expect(ids(filterPatients(rows, f({ q: "bob" })))).toEqual([2]);
    expect(ids(filterPatients(rows, f({ q: "ehr-0003" })))).toEqual([3]);
  });

  it("filters by risk, gender, age band and condition", () => {
    expect(ids(filterPatients(rows, f({ risk: "high" })))).toEqual([2]);
    expect(ids(filterPatients(rows, f({ gender: "Male", age: "70-79" })))).toEqual([3]);
    expect(ids(filterPatients(rows, f({ condition: "Asthma" })))).toEqual([1]);
  });

  it("filters by assessment status", () => {
    expect(ids(filterPatients(rows, f({ status: "never" })))).toEqual([3]);
    expect(ids(filterPatients(rows, f({ status: "due" })))).toEqual([2]);
    expect(ids(filterPatients(rows, f({ status: "recent" })))).toEqual([1]);
  });
});

describe("sortPatients", () => {
  it("sorts by risk with unassessed patients lowest", () => {
    expect(ids(sortPatients(rows, { key: "risk", dir: "desc" }))).toEqual([2, 1, 3]);
  });

  it("sorts by age ascending", () => {
    expect(ids(sortPatients(rows, { key: "age", dir: "asc" }))).toEqual([1, 3, 2]);
  });
});

describe("URL params", () => {
  it("round-trips filters and sort, omitting defaults", () => {
    const params = toParams(f({ q: "ann", risk: "low", age: "60-69" }), { key: "age", dir: "desc" }, 2);
    expect(params.toString()).toBe("q=ann&risk=low&age=60-69&sort=age%3Adesc&page=2");
    expect(filtersFromParams(params)).toEqual(f({ q: "ann", risk: "low", age: "60-69" }));
    expect(sortFromParams(params)).toEqual({ key: "age", dir: "desc" });
    expect(toParams(DEFAULT_FILTERS, { key: "name", dir: "asc" }, 1).toString()).toBe("");
  });

  it("falls back to the default sort for unknown keys", () => {
    expect(sortFromParams(new URLSearchParams("sort=bogus:desc"))).toEqual({ key: "name", dir: "asc" });
  });
});
