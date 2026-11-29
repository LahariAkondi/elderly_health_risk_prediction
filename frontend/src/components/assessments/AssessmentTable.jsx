import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, ChevronRight } from "lucide-react";
import { Avatar } from "../ui/Avatar.jsx";
import { RiskBadge } from "../ui/RiskBadge.jsx";
import { ReportButton } from "./ReportButton.jsx";
import { RISK } from "../../lib/risk.js";
import { formatDate, formatTime } from "../../lib/format.js";

export function ChangeLabel({ from, to }) {
  if (!from) return <span className="text-ink-3">First</span>;
  if (from === to) return <span className="text-ink-3">No change</span>;
  const up = RISK[to].rank > RISK[from].rank;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex items-center gap-1 text-ink-2">
      <Icon className={`size-3.5 ${up ? "text-risk-high" : "text-risk-low"}`} aria-hidden="true" />
      {RISK[from].label}
      <ArrowRight className="size-3 text-ink-3" aria-label="to" />
      {RISK[to].label}
    </span>
  );
}

function IndexCell({ a }) {
  return (
    <span className="flex items-center justify-end gap-2.5">
      <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-sunken ring-1 ring-line ring-inset xl:block" aria-hidden="true">
        <span className="block h-full rounded-full" style={{ width: `${a.riskIndex}%`, background: RISK[a.category].color }} />
      </span>
      <span className="tabular w-7 text-right font-semibold text-ink">{Math.round(a.riskIndex)}</span>
    </span>
  );
}

/** Table of assessments (with patient). Rows open the result page; each row can download its PDF. */
export function AssessmentTable({ items, showPatient = true }) {
  const navigate = useNavigate();
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] text-left text-[13.5px]">
          <thead className="border-b border-line bg-sunken/60 text-[12.5px] text-ink-3">
            <tr>
              <th scope="col" className="py-2.5 pr-3 pl-5 font-medium">Date</th>
              {showPatient && <th scope="col" className="px-3 py-2.5 font-medium">Patient</th>}
              <th scope="col" className="px-3 py-2.5 font-medium">Result</th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">Risk index</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Change</th>
              <th scope="col" className="w-24 pr-4 text-right font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.map((a) => (
              <tr key={a.id} onClick={() => navigate(`/assessments/${a.id}`)} className="group cursor-pointer transition-colors hover:bg-sunken">
                <td className="py-3 pr-3 pl-5 whitespace-nowrap">
                  <Link to={`/assessments/${a.id}`} onClick={(e) => e.stopPropagation()} className="block font-medium text-ink hover:text-brand">
                    {formatDate(a.assessedAt)}
                  </Link>
                  <span className="tabular text-[12px] text-ink-3">{formatTime(a.assessedAt)}</span>
                </td>
                {showPatient && (
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={a.patient.name} size="sm" />
                      <div className="min-w-0">
                        <Link to={`/patients/${a.patient.id}`} onClick={(e) => e.stopPropagation()} className="block truncate font-medium text-ink hover:text-brand">
                          {a.patient.name}
                        </Link>
                        <span className="tabular text-[12px] text-ink-3">{a.patient.code}</span>
                      </div>
                    </div>
                  </td>
                )}
                <td className="px-3 py-3">
                  <RiskBadge category={a.category} size="sm" />
                </td>
                <td className="px-3 py-3">
                  <IndexCell a={a} />
                </td>
                <td className="px-3 py-3 text-[13px] whitespace-nowrap">
                  <ChangeLabel from={a.previousCategory} to={a.category} />
                </td>
                <td className="pr-4">
                  <div className="flex items-center justify-end gap-1">
                    <ReportButton assessmentId={a.id} variant="ghost" iconOnly />
                    <ChevronRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-line md:hidden">
        {items.map((a) => (
          <li key={a.id} className="flex items-start gap-2 pr-3">
            <Link to={`/assessments/${a.id}`} className="flex min-w-0 flex-1 items-start gap-3 py-3.5 pl-4 active:bg-sunken">
              {showPatient && <Avatar name={a.patient.name} size="sm" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-ink">{showPatient ? a.patient.name : formatDate(a.assessedAt)}</p>
                    <p className="tabular text-[12px] text-ink-3">
                      {showPatient ? `${formatDate(a.assessedAt)}, ${formatTime(a.assessedAt)}` : formatTime(a.assessedAt)}
                    </p>
                  </div>
                  <RiskBadge category={a.category} size="sm" />
                </div>
                <p className="mt-1.5 flex flex-wrap gap-x-3 text-[12.5px]">
                  <span className="tabular text-ink-2">Index {Math.round(a.riskIndex)}</span>
                  <ChangeLabel from={a.previousCategory} to={a.category} />
                </p>
              </div>
            </Link>
            <div className="pt-3">
              <ReportButton assessmentId={a.id} variant="ghost" iconOnly />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
