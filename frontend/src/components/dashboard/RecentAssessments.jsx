import { Link } from "react-router-dom";
import { ArrowRight, ClipboardPlus, Inbox } from "lucide-react";
import { Card, CardHeader } from "../ui/Card.jsx";
import { RiskBadge } from "../ui/RiskBadge.jsx";
import { EmptyState } from "../ui/EmptyState.jsx";
import { Button } from "../ui/Button.jsx";
import { RISK } from "../../lib/risk.js";
import { formatTime, relativeDay } from "../../lib/format.js";

function Change({ from, to }) {
  if (!from) return <span className="text-[12px] text-ink-3">First assessment</span>;
  if (from === to) return <span className="text-[12px] text-ink-3">No change</span>;
  const up = RISK[to].rank > RISK[from].rank;
  return (
    <span className="inline-flex items-center gap-1 text-[12px] text-ink-2">
      {RISK[from].label}
      <ArrowRight className={`size-3 ${up ? "text-risk-high" : "text-risk-low"}`} aria-label={up ? "rose to" : "fell to"} />
      {RISK[to].label}
    </span>
  );
}

export function RecentAssessments({ items }) {
  return (
    <Card className="flex h-full flex-col" aria-labelledby="recent-title">
      <CardHeader
        id="recent-title"
        title="Recent assessments"
        description="Latest results across all patients"
        action={
          <Link to="/assessments" className="text-[13px] font-medium text-brand hover:text-brand-hover">
            History
          </Link>
        }
      />
      {items.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No assessments yet"
          description="Run the first assessment to see results here."
          action={
            <Button variant="primary" to="/assessments/new">
              <ClipboardPlus aria-hidden="true" />
              New assessment
            </Button>
          }
        />
      ) : (
        <ol className="mt-2 flex-1 px-2 pb-2">
          {items.map((a) => (
            <li key={a.id}>
              <Link
                to={`/assessments/${a.id}`}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-control px-3 py-2.5 transition-colors duration-150 hover:bg-sunken"
              >
                <span className="size-2 rounded-full" style={{ background: RISK[a.category].color }} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block truncate text-[13.5px] font-medium text-ink">{a.patient.name}</span>
                  <Change from={a.previousCategory} to={a.category} />
                </span>
                <span className="flex flex-col items-end gap-1">
                  <RiskBadge category={a.category} size="sm" />
                  <span className="text-[11.5px] text-ink-3">
                    {relativeDay(a.assessedAt)}, {formatTime(a.assessedAt)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
