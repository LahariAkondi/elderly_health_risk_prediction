import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, ClipboardPlus, Eye, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { RiskBadge } from "../ui/RiskBadge.jsx";
import { Avatar } from "../ui/Avatar.jsx";
import { Menu } from "../ui/Menu.jsx";
import { relativeDay } from "../../lib/format.js";
import { REASSESS_AFTER_DAYS } from "../../lib/patientFilters.js";

function SortHeader({ id, label, sort, onSort, className = "" }) {
  if (!onSort) {
    return (
      <th scope="col" className={`px-3 py-2.5 font-medium whitespace-nowrap ${className}`}>
        {label}
      </th>
    );
  }
  const active = sort?.key === id;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
      className={`px-3 py-2.5 font-medium whitespace-nowrap ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(id)}
        className={`-mx-1 inline-flex items-center gap-1 rounded px-1 transition-colors hover:text-ink ${active ? "text-ink" : ""}`}
      >
        {label}
        <Icon className={`size-3.5 ${active ? "" : "opacity-50"}`} aria-hidden="true" />
      </button>
    </th>
  );
}

function LastAssessed({ row }) {
  if (!row.latest) return <span className="text-ink-3">Not yet assessed</span>;
  const overdue = row.daysSinceAssessment > REASSESS_AFTER_DAYS;
  return (
    <span className="flex flex-col">
      <span className="text-ink-2">{relativeDay(row.latest.assessedAt)}</span>
      {overdue && <span className="text-[11.5px] font-medium text-risk-moderate-ink">Due for reassessment</span>}
    </span>
  );
}

function Conditions({ list }) {
  if (list.length === 0) return <span className="text-ink-3">None recorded</span>;
  return (
    <span className="flex min-w-0 items-center gap-1.5" title={list.join(", ")}>
      <span className="truncate text-ink-2">{list[0]}</span>
      {list.length > 1 && (
        <span className="tabular shrink-0 rounded-[6px] bg-sunken px-1.5 py-0.5 text-[11.5px] font-medium text-ink-2 ring-1 ring-line">
          +{list.length - 1}
        </span>
      )}
    </span>
  );
}

function rowActions(r, navigate, onDelete) {
  return [
    { label: "View profile", icon: Eye, onSelect: () => navigate(`/patients/${r.id}`) },
    { label: "Edit details", icon: Pencil, onSelect: () => navigate(`/patients/${r.id}/edit`) },
    { label: "New assessment", icon: ClipboardPlus, onSelect: () => navigate(`/assessments/new?patient=${r.id}`) },
    { label: "Delete patient", icon: Trash2, tone: "danger", onSelect: () => onDelete(r) },
  ];
}

const bp = (c) => (c ? `${c.systolic}/${c.diastolic}` : "—");

/**
 * Presentational patient table. Parents own filtering, sorting and paging.
 * - `onSort` enables sortable headers; `onDelete` enables the row actions menu.
 * - `detailed` adds the conditions column (full list page).
 */
export function PatientTable({ rows, sort, onSort, onDelete, detailed = false }) {
  const navigate = useNavigate();

  return (
    <>
      {/* Tablet / desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className={`w-full text-left text-[13.5px] ${detailed ? "min-w-[880px]" : "min-w-[640px]"}`}>
          <thead className="border-b border-line bg-sunken/60 text-[12.5px] text-ink-3">
            <tr>
              <SortHeader id="name" label="Patient" sort={sort} onSort={onSort} className="pl-5" />
              <SortHeader id="age" label="Age" sort={sort} onSort={onSort} />
              {detailed && (
                <th scope="col" className="px-3 py-2.5 font-medium">
                  Conditions
                </th>
              )}
              <th scope="col" className="px-3 py-2.5 text-right font-medium whitespace-nowrap">BP</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium whitespace-nowrap">SpO₂</th>
              <SortHeader id="risk" label="Latest risk" sort={sort} onSort={onSort} />
              <SortHeader id="assessed" label="Last assessed" sort={sort} onSort={onSort} />
              <th scope="col" className="w-12 pr-4">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr
                key={r.id}
                onClick={() => navigate(`/patients/${r.id}`)}
                className="group cursor-pointer transition-colors duration-150 hover:bg-sunken"
              >
                <td className="py-3 pr-3 pl-5">
                  <div className="flex items-center gap-3">
                    <Avatar name={r.name} size="sm" />
                    <div className="min-w-0">
                      <Link
                        to={`/patients/${r.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="block truncate font-semibold text-ink hover:text-brand"
                      >
                        {r.name}
                      </Link>
                      <span className="tabular block text-[12px] whitespace-nowrap text-ink-3">
                        {r.code}, {r.gender}
                      </span>
                    </div>
                  </div>
                </td>
                <td className="tabular px-3 py-3 text-ink-2">{r.age}</td>
                {detailed && (
                  <td className="max-w-[220px] px-3 py-3">
                    <Conditions list={r.conditions} />
                  </td>
                )}
                <td className="tabular px-3 py-3 text-right text-ink-2">{bp(r.current)}</td>
                <td className="tabular px-3 py-3 text-right text-ink-2">{r.current?.spo2 != null ? `${r.current.spo2}%` : "—"}</td>
                <td className="px-3 py-3">
                  <RiskBadge category={r.latest?.category} size="sm" />
                </td>
                <td className="px-3 py-3 text-[13px] whitespace-nowrap">
                  <LastAssessed row={r} />
                </td>
                <td className="pr-4 text-right text-ink-3">
                  {onDelete ? (
                    <Menu label={`Actions for ${r.name}`} trigger={<MoreHorizontal className="size-4" />} items={rowActions(r, navigate, onDelete)} />
                  ) : (
                    <ChevronRight className="ml-auto size-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="divide-y divide-line md:hidden">
        {rows.map((r) => (
          <li key={r.id} className="flex items-start gap-1 pr-2">
            <Link to={`/patients/${r.id}`} className="flex min-w-0 flex-1 items-start gap-3 py-3.5 pl-4 active:bg-sunken">
              <Avatar name={r.name} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-ink">{r.name}</p>
                    <p className="tabular text-[12px] text-ink-3">
                      {r.code}, {r.age} yrs
                    </p>
                  </div>
                  <RiskBadge category={r.latest?.category} size="sm" />
                </div>
                {r.current && (
                  <p className="tabular mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
                    <span>BP {bp(r.current)}</span>
                    {r.current.spo2 != null && <span>SpO₂ {r.current.spo2}%</span>}
                    <span className="text-ink-3">{r.latest ? relativeDay(r.latest.assessedAt) : "Not yet assessed"}</span>
                  </p>
                )}
              </div>
            </Link>
            {onDelete && (
              <div className="pt-3">
                <Menu label={`Actions for ${r.name}`} trigger={<MoreHorizontal className="size-4" />} items={rowActions(r, navigate, onDelete)} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
