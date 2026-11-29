import { useId, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Avatar } from "../ui/Avatar.jsx";
import { RiskBadge } from "../ui/RiskBadge.jsx";
import { relativeDay } from "../../lib/format.js";

/**
 * Searchable patient list (ARIA combobox + listbox). Type to filter by name or ID,
 * arrow keys to move, Enter to choose.
 */
export function PatientPicker({ patients, onSelect, autoFocus = false }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? patients.filter((p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)) : patients;
    return [...list].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 8);
  }, [patients, query]);

  function onKeyDown(e) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && matches[active]) {
      e.preventDefault();
      onSelect(matches[active]);
    }
  }

  const optionId = (i) => `${listId}-opt-${i}`;

  return (
    <div>
      <label htmlFor={`${listId}-input`} className="mb-1.5 block text-[13px] font-medium text-ink">
        Find a patient
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden="true" />
        <input
          id={`${listId}-input`}
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={matches[active] ? optionId(active) : undefined}
          aria-autocomplete="list"
          autoFocus={autoFocus}
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Name or patient ID"
          className="h-10 w-full rounded-control border border-line bg-surface pr-3 pl-9 text-[14px] text-ink placeholder:text-ink-3 hover:border-line-strong focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
        />
      </div>
      <ul id={listId} role="listbox" aria-label="Patients" className="mt-2 divide-y divide-line rounded-control border border-line">
        {matches.length === 0 && <li className="px-4 py-6 text-center text-[13.5px] text-ink-3">No patients match “{query}”.</li>}
        {matches.map((p, i) => (
          <li
            key={p.id}
            id={optionId(i)}
            role="option"
            aria-selected={i === active}
            onMouseEnter={() => setActive(i)}
            onClick={() => onSelect(p)}
            className={`flex cursor-pointer items-center gap-3 px-3.5 py-2.5 transition-colors ${i === active ? "bg-sunken" : ""}`}
          >
            <Avatar name={p.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13.5px] font-semibold text-ink">{p.name}</p>
              <p className="tabular text-[12px] text-ink-3">
                {p.code}, {p.age} yrs, {p.latest ? `last assessed ${relativeDay(p.latest.assessedAt).toLowerCase()}` : "not yet assessed"}
              </p>
            </div>
            <RiskBadge category={p.latest?.category} size="sm" />
          </li>
        ))}
      </ul>
      {patients.length > 8 && !query && <p className="mt-2 text-[12.5px] text-ink-3">Showing 8 of {patients.length}. Type to search.</p>}
    </div>
  );
}
