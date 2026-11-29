import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { RISK } from "../../lib/risk.js";

const RAISE = RISK.high.color; // diverging pair: brick = raises the index, blue = lowers it
const LOWER = RISK.low.color;

const fmt = (n) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toFixed(1)}`;

/** Plain-language summary built from the largest contributions. */
export function explanationSentence(contributions) {
  const ups = contributions.filter((c) => c.contribution >= 1).slice(0, 2);
  const downs = contributions.filter((c) => c.contribution <= -1).slice(0, 2);
  const list = (items) => items.map((c) => `${c.label.toLowerCase()} (${c.displayValue})`).join(" and ");
  const parts = [];
  if (ups.length) parts.push(`The factors that raised this result most were ${list(ups)}.`);
  if (downs.length) parts.push(`${list(downs).replace(/^./, (s) => s.toUpperCase())} lowered it.`);
  return parts.join(" ") || "No single factor moved this result much from the average.";
}

/**
 * Diverging bar chart of SHAP contributions (risk-index points). Bars grow from a
 * centre line: right/brick raises the index, left/blue lowers it. Every row is
 * labelled with the patient's value and the signed points, so colour isn't needed to read it.
 */
export function ExplanationChart({ explanation, initialCount = 8 }) {
  const [showAll, setShowAll] = useState(false);
  const all = explanation.contributions;
  const rows = showAll ? all : all.slice(0, initialCount);
  const max = Math.max(...all.map((c) => Math.abs(c.contribution)), 1);

  return (
    <div>
      {/* Starting point -> result */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control bg-sunken px-4 py-3 text-[13px] text-ink-2 ring-1 ring-line">
        <span>
          Average synthetic patient <span className="tabular font-semibold text-ink">{explanation.baseValue.toFixed(1)}</span>
        </span>
        <span aria-hidden="true" className="text-ink-3">
          +
        </span>
        <span>
          this patient's factors <span className="tabular font-semibold text-ink">{fmt(explanation.outputValue - explanation.baseValue)}</span>
        </span>
        <span aria-hidden="true" className="text-ink-3">
          =
        </span>
        <span>
          risk index <span className="tabular font-semibold text-ink">{explanation.outputValue.toFixed(1)}</span>
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between text-[12px] text-ink-3" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: LOWER }} />
          Lowers the index
        </span>
        <span className="flex items-center gap-1.5">
          Raises the index
          <span className="size-2.5 rounded-[3px]" style={{ background: RAISE }} />
        </span>
      </div>

      <table className="mt-2 w-full border-separate border-spacing-y-1 text-[13px]">
        <caption className="sr-only">Contribution of each factor to the risk index, in points</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Factor and patient value</th>
            <th scope="col">Effect</th>
            <th scope="col">Points</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => {
            const w = (Math.abs(c.contribution) / max) * 50;
            const up = c.contribution > 0;
            return (
              <tr key={c.feature} className="group">
                <th scope="row" className="w-[34%] py-1 pr-3 text-left align-middle font-normal">
                  <span className="block truncate text-ink" title={c.label}>
                    {c.label}
                  </span>
                  <span className="tabular block truncate text-[12px] text-ink-3">{c.displayValue}</span>
                </th>
                <td className="py-1 align-middle">
                  <div className="relative h-5">
                    <span className="absolute inset-y-[-4px] left-1/2 w-px bg-line-strong" aria-hidden="true" />
                    <span
                      className="absolute top-1/2 h-3.5 -translate-y-1/2 rounded-[3px]"
                      style={{
                        width: `${Math.max(w, 0.6)}%`,
                        left: up ? "50%" : `${50 - w}%`,
                        background: up ? RAISE : LOWER,
                        opacity: Math.abs(c.contribution) < 0.5 ? 0.45 : 1,
                      }}
                    />
                  </div>
                </td>
                <td className="tabular w-14 py-1 pl-3 text-right align-middle font-semibold text-ink">{fmt(c.contribution)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {all.length > initialCount && (
        <button
          type="button"
          onClick={() => setShowAll((s) => !s)}
          className="mt-2 inline-flex items-center gap-1 rounded-control px-2 py-1 text-[13px] font-medium text-brand hover:bg-brand-soft"
          aria-expanded={showAll}
        >
          {showAll ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
          {showAll ? "Show top factors only" : `Show all ${all.length} factors`}
        </button>
      )}
    </div>
  );
}
