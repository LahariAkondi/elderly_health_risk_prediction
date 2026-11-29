import { useState } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { RISK, RISK_ORDER } from "../../lib/risk.js";
import { pct, plural } from "../../lib/format.js";
import { Card } from "../ui/Card.jsx";

/**
 * The dashboard's centrepiece: one proportional strip showing every patient's
 * latest risk category, with a legend that doubles as the hover target.
 */
export function CohortRiskPanel({ riskCounts, totals, movement, profile = [] }) {
  const [active, setActive] = useState(null);
  const assessed = totals.assessedPatients;
  const unassessed = totals.patients - assessed;

  return (
    <Card className="flex h-full flex-col p-5 sm:p-6" aria-labelledby="cohort-risk-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="cohort-risk-title" className="text-[15px] font-semibold text-ink">
          Cohort risk
        </h2>
        <p className="text-[13px] text-ink-3">Latest assessment per patient</p>
      </div>

      <p className="mt-4 text-[13.5px] text-ink-2">
        <span className="tabular text-[40px] leading-none font-semibold tracking-tight text-ink">{totals.patients}</span>
        <span className="ml-2">registered patients</span>
        {unassessed > 0 && <span className="text-ink-3">, {unassessed} not yet assessed</span>}
      </p>

      {/* Proportional strip */}
      <div
        className="mt-6 flex h-11 w-full gap-[3px] overflow-hidden rounded-[10px]"
        role="img"
        aria-label={RISK_ORDER.map((k) => `${RISK[k].long}: ${riskCounts[k]}`).join(", ")}
      >
        {RISK_ORDER.map((k, i) =>
          riskCounts[k] > 0 ? (
            <div
              key={k}
              onMouseEnter={() => setActive(k)}
              onMouseLeave={() => setActive(null)}
              className="h-full origin-left animate-grow transition-opacity duration-200"
              style={{
                flexGrow: riskCounts[k],
                flexBasis: 0,
                background: RISK[k].color,
                opacity: active && active !== k ? 0.28 : 1,
                animationDelay: `${i * 90}ms`,
              }}
            />
          ) : null,
        )}
      </div>

      {/* Legend + counts; doubles as hover target */}
      <ul className="mt-5 grid grid-cols-3 gap-2 sm:gap-4">
        {RISK_ORDER.map((k) => {
          const meta = RISK[k];
          const Icon = meta.icon;
          const dim = active && active !== k;
          return (
            <li
              key={k}
              onMouseEnter={() => setActive(k)}
              onMouseLeave={() => setActive(null)}
              className={`rounded-control border-l-[3px] py-1 pl-3 transition-opacity duration-200 ${dim ? "opacity-45" : ""}`}
              style={{ borderColor: meta.color }}
            >
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink-2">
                <Icon className="size-3.5 shrink-0" style={{ color: meta.color }} aria-hidden="true" />
                <span className="truncate">
                  <span className="sm:hidden">{meta.label}</span>
                  <span className="hidden sm:inline">{meta.long}</span>
                </span>
              </p>
              <p className="mt-1 flex items-baseline gap-1.5">
                <span className="tabular text-[22px] leading-none font-semibold text-ink">{riskCounts[k]}</span>
                <span className="tabular text-[12.5px] text-ink-3">{pct(riskCounts[k], assessed)}%</span>
              </p>
            </li>
          );
        })}
      </ul>

      {profile.length > 0 && (
        <div className="mt-7">
          <h3 className="text-[13px] font-medium text-ink-2">Across the cohort</h3>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            {profile.map((item) => (
              <div key={item.key}>
                <dt className="text-[12.5px] text-ink-3">{item.label}</dt>
                <dd className="mt-1 flex items-center gap-2">
                  <span className="tabular w-10 text-[16px] font-semibold text-ink">{item.value}%</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken ring-1 ring-line" aria-hidden="true">
                    <span className="block h-full rounded-full bg-ink-2/70" style={{ width: `${item.value}%` }} />
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      <div className="mt-7 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line pt-4 text-[13px] text-ink-2 lg:mt-auto">
        <span className="flex items-center gap-1.5">
          <ArrowUpRight className="size-4 text-risk-high" aria-hidden="true" />
          {plural(movement.escalated, "patient")} moved to a higher category
        </span>
        <span className="flex items-center gap-1.5">
          <ArrowDownRight className="size-4 text-risk-low" aria-hidden="true" />
          {movement.improved} improved since their previous assessment
        </span>
      </div>
    </Card>
  );
}
