import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

/**
 * Compact KPI. `trend` = { direction: "up" | "down" | "flat", text, tone: "good" | "bad" | "neutral" }.
 * Tone colours the arrow only; the text stays in ink so meaning isn't colour-dependent.
 */
export function StatTile({ label, value, unit, trend, footnote, children }) {
  const TrendIcon = trend?.direction === "up" ? ArrowUpRight : trend?.direction === "down" ? ArrowDownRight : Minus;
  const toneClass =
    trend?.tone === "good" ? "text-risk-low" : trend?.tone === "bad" ? "text-risk-high" : "text-ink-3";

  return (
    <div className="flex flex-col rounded-card border border-line bg-surface p-5">
      <p className="text-[13px] font-medium text-ink-2">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="tabular text-[30px] leading-none font-semibold tracking-tight text-ink">
          {value}
          {unit && <span className="ml-1 text-[15px] font-medium text-ink-3">{unit}</span>}
        </p>
        {children}
      </div>
      {(trend || footnote) && (
        <p className="mt-3 flex items-center gap-1 text-[12.5px] text-ink-3">
          {trend && <TrendIcon className={`size-3.5 shrink-0 ${toneClass}`} aria-hidden="true" />}
          <span className="truncate">{trend?.text ?? footnote}</span>
        </p>
      )}
    </div>
  );
}

/** Tiny bar sparkline (decorative; the tile's text carries the value). */
export function MiniBars({ values, highlightLast = true }) {
  const max = Math.max(...values, 1);
  return (
    <div className="flex h-8 items-end gap-[3px]" aria-hidden="true">
      {values.map((v, i) => (
        <span
          key={i}
          className={`w-[5px] rounded-t-[2px] ${highlightLast && i === values.length - 1 ? "bg-brand" : "bg-brand/25"}`}
          style={{ height: `${Math.max(8, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}
