import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight, ClipboardList, ClipboardPlus } from "lucide-react";
import { Card, CardHeader } from "../ui/Card.jsx";
import { EmptyState } from "../ui/EmptyState.jsx";
import { Button } from "../ui/Button.jsx";
import { RiskBadge } from "../ui/RiskBadge.jsx";
import { RISK } from "../../lib/risk.js";
import { formatDate, formatTime } from "../../lib/format.js";

function Change({ from, to }) {
  if (!from) return <span className="text-ink-3">First</span>;
  if (from === to) return <span className="text-ink-3">No change</span>;
  const up = RISK[to].rank > RISK[from].rank;
  return (
    <span className="inline-flex items-center gap-1 text-ink-2">
      {RISK[from].label}
      <ArrowRight className={`size-3 ${up ? "text-risk-high" : "text-risk-low"}`} aria-label={up ? "rose to" : "fell to"} />
      {RISK[to].label}
    </span>
  );
}

export function AssessmentHistory({ patient }) {
  const items = patient.assessments;
  return (
    <Card className="overflow-hidden" aria-labelledby="history-title">
      <CardHeader id="history-title" title="Assessment history" description={`${items.length} recorded, newest first`} className="pb-4" />
      {items.length === 0 ? (
        <div className="border-t border-line">
          <EmptyState
            icon={ClipboardList}
            title="No assessments yet"
            description="Each assessment records measurements and a risk result. They'll be listed here."
            action={
              <Button variant="primary" to={`/assessments/new?patient=${patient.id}`}>
                <ClipboardPlus aria-hidden="true" />
                Start assessment
              </Button>
            }
          />
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-[620px] text-left text-[13.5px]">
            <thead className="bg-sunken/60 text-[12.5px] text-ink-3">
              <tr>
                <th scope="col" className="py-2.5 pr-3 pl-5 font-medium">Date</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Result</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Change</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">BP</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">SpO₂</th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">Glucose</th>
                <th scope="col" className="w-10 pr-4">
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 pr-3 pl-5 whitespace-nowrap">
                    <Link to={`/assessments/${a.id}`} className="block font-medium text-ink hover:text-brand">
                      {formatDate(a.assessedAt)}
                    </Link>
                    <span className="tabular text-[12px] text-ink-3">{formatTime(a.assessedAt)}</span>
                  </td>
                  <td className="px-3 py-3">
                    <RiskBadge category={a.category} size="sm" />
                  </td>
                  <td className="px-3 py-3 text-[13px] whitespace-nowrap">
                    <Change from={a.previousCategory} to={a.category} />
                  </td>
                  <td className="tabular px-3 py-3 text-right text-ink-2">
                    {a.vitals.systolic}/{a.vitals.diastolic}
                  </td>
                  <td className="tabular px-3 py-3 text-right text-ink-2">{a.vitals.spo2 != null ? `${a.vitals.spo2}%` : "—"}</td>
                  <td className="tabular px-3 py-3 text-right text-ink-2">{a.vitals.glucose ?? "—"}</td>
                  <td className="pr-4 text-ink-3">
                    <Link to={`/assessments/${a.id}`} aria-label={`Open assessment from ${formatDate(a.assessedAt)}`} className="grid size-7 place-items-center rounded-control hover:bg-sunken hover:text-ink">
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
