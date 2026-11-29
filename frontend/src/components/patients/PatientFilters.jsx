import { useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { SegmentedControl } from "../ui/SegmentedControl.jsx";
import { Select } from "../forms/controls.jsx";
import { RISK, RISK_ORDER } from "../../lib/risk.js";
import { AGE_FILTERS, GENDERS, STATUS_FILTERS } from "../../lib/patientOptions.js";
import { activeFilterCount } from "../../lib/patientFilters.js";

const SORT_OPTIONS = [
  { value: "name:asc", label: "Name, A to Z" },
  { value: "name:desc", label: "Name, Z to A" },
  { value: "age:desc", label: "Oldest first" },
  { value: "age:asc", label: "Youngest first" },
  { value: "risk:desc", label: "Highest risk first" },
  { value: "assessed:desc", label: "Recently assessed" },
  { value: "registered:desc", label: "Recently registered" },
];

function FilterSelect({ label, value, onChange, options, placeholder }) {
  return (
    <label className="block min-w-0">
      <span className="sr-only">{label}</span>
      <Select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        options={options}
        placeholder={placeholder}
        className={`h-9 text-[13.5px] ${value ? "!border-brand/50 !bg-brand-soft/40" : ""}`}
      />
    </label>
  );
}

/** Search, risk tabs and secondary filters for the patient list. Fully controlled. */
export function PatientFilters({ filters, onChange, onClear, sort, onSortChange, counts, conditionOptions }) {
  const [expanded, setExpanded] = useState(false);
  const n = activeFilterCount({ ...filters, risk: "all" });
  const set = (k) => (v) => onChange({ ...filters, [k]: v });
  const anyActive = activeFilterCount(filters) > 0 || filters.q;

  return (
    <div className="border-b border-line">
      <div className="flex flex-col gap-3 px-4 pt-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1 lg:w-80 lg:flex-none">
            <label htmlFor="patient-filter" className="sr-only">
              Search by name or patient ID
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
            <input
              id="patient-filter"
              type="search"
              value={filters.q}
              onChange={(e) => set("q")(e.target.value)}
              placeholder="Search by name or patient ID"
              className="h-9 w-full rounded-control border border-line bg-surface pr-3 pl-9 text-[13.5px] placeholder:text-ink-3 hover:border-line-strong focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-expanded={expanded}
            aria-controls="patient-filter-panel"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3 text-[13.5px] font-medium text-ink hover:bg-sunken md:hidden"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" />
            Filters
            {n > 0 && <span className="tabular rounded-full bg-brand px-1.5 text-[11.5px] text-white">{n}</span>}
          </button>
        </div>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <SegmentedControl
            label="Filter by latest risk"
            value={filters.risk}
            onChange={set("risk")}
            options={[
              { value: "all", label: `All ${counts.all}` },
              ...RISK_ORDER.map((k) => ({ value: k, label: `${RISK[k].label} ${counts[k]}` })),
            ]}
          />
        </div>
      </div>

      <div
        id="patient-filter-panel"
        className={`${expanded ? "grid" : "hidden"} grid-cols-2 gap-2 px-4 pt-3 pb-4 sm:px-5 md:grid md:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:grid-cols-[repeat(4,minmax(0,170px))_1fr]`}
      >
        <FilterSelect label="Gender" value={filters.gender} onChange={set("gender")} options={GENDERS} placeholder="Any gender" />
        <FilterSelect label="Age range" value={filters.age} onChange={set("age")} options={AGE_FILTERS} placeholder="Any age" />
        <FilterSelect label="Assessment status" value={filters.status} onChange={set("status")} options={STATUS_FILTERS} placeholder="Any status" />
        <FilterSelect label="Condition" value={filters.condition} onChange={set("condition")} options={conditionOptions} placeholder="Any condition" />
        <div className="col-span-2 flex items-center justify-between gap-2 md:col-span-1 md:justify-end">
          <label className="block md:hidden">
            <span className="sr-only">Sort patients</span>
            <Select
              value={`${sort.key}:${sort.dir}`}
              onChange={(e) => {
                const [key, dir] = e.target.value.split(":");
                onSortChange({ key, dir });
              }}
              options={SORT_OPTIONS}
              className="h-9 text-[13.5px]"
            />
          </label>
          {anyActive && (
            <button
              type="button"
              onClick={onClear}
              className="inline-flex h-9 items-center gap-1 rounded-control px-2.5 text-[13px] font-medium text-ink-2 hover:bg-sunken hover:text-ink"
            >
              <X className="size-3.5" aria-hidden="true" />
              Clear all
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
