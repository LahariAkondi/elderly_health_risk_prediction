/**
 * Client-side filtering and sorting for the patient list. When the backend
 * arrives, the same filter object maps directly onto GET /patients query params.
 */
import { RISK } from "./risk.js";
import { AGE_FILTERS } from "./patientOptions.js";

export const REASSESS_AFTER_DAYS = 45;

export const DEFAULT_FILTERS = { q: "", risk: "all", gender: "", age: "", status: "", condition: "" };
export const DEFAULT_SORT = { key: "name", dir: "asc" };

export function filterPatients(rows, f) {
  const q = f.q.trim().toLowerCase();
  const band = AGE_FILTERS.find((a) => a.value === f.age);
  return rows.filter((r) => {
    if (q && !r.name.toLowerCase().includes(q) && !r.code.toLowerCase().includes(q)) return false;
    if (f.risk !== "all" && r.latest?.category !== f.risk) return false;
    if (f.gender && r.gender !== f.gender) return false;
    if (band && (r.age < band.min || r.age > band.max)) return false;
    if (f.condition && !r.conditions.includes(f.condition)) return false;
    if (f.status === "never" && r.latest) return false;
    if (f.status === "due" && !(r.latest && r.daysSinceAssessment > REASSESS_AFTER_DAYS)) return false;
    if (f.status === "recent" && !(r.latest && r.daysSinceAssessment <= REASSESS_AFTER_DAYS)) return false;
    return true;
  });
}

const SORTERS = {
  name: (a, b) => a.name.localeCompare(b.name),
  code: (a, b) => a.code.localeCompare(b.code),
  age: (a, b) => a.age - b.age || a.name.localeCompare(b.name),
  risk: (a, b) =>
    (RISK[a.latest?.category]?.rank ?? -1) - (RISK[b.latest?.category]?.rank ?? -1) ||
    (a.latest?.riskIndex ?? 0) - (b.latest?.riskIndex ?? 0),
  assessed: (a, b) => new Date(a.latest?.assessedAt ?? 0) - new Date(b.latest?.assessedAt ?? 0),
  registered: (a, b) => new Date(a.registeredAt) - new Date(b.registeredAt),
};

export function sortPatients(rows, sort) {
  const out = [...rows].sort(SORTERS[sort.key] ?? SORTERS.name);
  return sort.dir === "desc" ? out.reverse() : out;
}

export function activeFilterCount(f) {
  return ["risk", "gender", "age", "status", "condition"].filter((k) => f[k] && f[k] !== "all").length;
}

/** Filters/sort ⇄ URL search params, so filtered views can be bookmarked and shared. */
export function filtersFromParams(params) {
  return {
    q: params.get("q") ?? "",
    risk: params.get("risk") ?? "all",
    gender: params.get("gender") ?? "",
    age: params.get("age") ?? "",
    status: params.get("status") ?? "",
    condition: params.get("condition") ?? "",
  };
}

export function sortFromParams(params) {
  const raw = params.get("sort");
  if (!raw) return DEFAULT_SORT;
  const [key, dir] = raw.split(":");
  return SORTERS[key] ? { key, dir: dir === "desc" ? "desc" : "asc" } : DEFAULT_SORT;
}

export function toParams(filters, sort, page) {
  const p = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v && v !== "all") p.set(k, v);
  });
  if (sort.key !== DEFAULT_SORT.key || sort.dir !== DEFAULT_SORT.dir) p.set("sort", `${sort.key}:${sort.dir}`);
  if (page > 1) p.set("page", String(page));
  return p;
}
