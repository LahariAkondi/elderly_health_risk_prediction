import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { Card, CardHeader } from "../ui/Card.jsx";
import { Avatar } from "../ui/Avatar.jsx";
import { EmptyState } from "../ui/EmptyState.jsx";
import { relativeDay } from "../../lib/format.js";

/** High-risk patients with the readings that stand out. Flags are display rules, not model explanations. */
export function AttentionList({ patients, limit = 4 }) {
  const shown = patients.slice(0, limit);
  return (
    <Card className="flex h-full flex-col" aria-labelledby="attention-title">
      <CardHeader
        id="attention-title"
        title="Needs attention"
        description={`${patients.length} high-risk ${patients.length === 1 ? "patient" : "patients"}`}
        action={
          patients.length > limit ? (
            <Link to="/patients?risk=high" className="text-[13px] font-medium text-brand hover:text-brand-hover">
              View all
            </Link>
          ) : null
        }
      />
      {shown.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No high-risk patients"
          description="Patients whose latest assessment is high risk will appear here."
        />
      ) : (
        <ul className="mt-3 flex-1 divide-y divide-line px-2 pb-2">
          {shown.map((p) => (
            <li key={p.id}>
              <Link
                to={`/patients/${p.id}`}
                className="flex gap-3 rounded-control px-3 py-3 transition-colors duration-150 hover:bg-sunken"
              >
                <Avatar name={p.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-[13.5px] font-semibold text-ink">{p.name}</p>
                    <p className="shrink-0 text-[12px] text-ink-3">{relativeDay(p.latest.assessedAt)}</p>
                  </div>
                  <p className="text-[12.5px] text-ink-3">
                    {p.age} yrs, {p.code}
                  </p>
                  {p.flags.length > 0 && (
                    <ul className="mt-1.5 flex flex-wrap gap-1" aria-label="Flagged readings">
                      {p.flags.slice(0, 3).map((f) => (
                        <li
                          key={f}
                          className="tabular rounded-[6px] bg-risk-high-soft px-1.5 py-0.5 text-[11.5px] font-medium text-risk-high-ink"
                        >
                          {f}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
