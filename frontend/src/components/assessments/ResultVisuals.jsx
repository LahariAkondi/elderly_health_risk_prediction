import { RISK, RISK_ORDER } from "../../lib/risk.js";

/**
 * Risk index meter: 0–100 track with a marker. The index summarises the class scores
 * (50 × Moderate + 100 × High). Category is chosen separately (highest score), so the
 * track is NOT divided into category zones.
 */
export function RiskIndexMeter({ value, category, previous, size = "md" }) {
  const meta = RISK[category];
  const pct = Math.max(0, Math.min(100, value));
  const h = size === "sm" ? "h-2" : "h-2.5";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-medium text-ink-2">Risk index</p>
        <p className="tabular text-ink">
          <span className={`${size === "sm" ? "text-[20px]" : "text-[28px]"} leading-none font-semibold`}>{Math.round(value)}</span>
          <span className="ml-1 text-[13px] text-ink-3">/ 100</span>
        </p>
      </div>
      <div
        className={`relative mt-2.5 ${h} rounded-full bg-sunken ring-1 ring-line ring-inset`}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value)}
        aria-label="Risk index"
      >
        <div className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out`} style={{ width: `${pct}%`, background: meta.color }} />
        {previous != null && (
          <span
            className="absolute -top-1 -bottom-1 w-0.5 rounded-full bg-ink-2"
            style={{ left: `calc(${Math.max(0, Math.min(100, previous))}% - 1px)` }}
            title={`Previous assessment: ${Math.round(previous)}`}
            aria-hidden="true"
          />
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[11.5px] text-ink-3" aria-hidden="true">
        <span>0, lower</span>
        <span>higher, 100</span>
      </div>
    </div>
  );
}

/** Model class scores as three labelled bars (not clinical probabilities). */
export function ClassScores({ probabilities, category }) {
  return (
    <ul className="space-y-2.5" aria-label="Model scores by category">
      {RISK_ORDER.map((k) => {
        const meta = RISK[k];
        const v = probabilities[k] ?? 0;
        const Icon = meta.icon;
        return (
          <li key={k} className="grid grid-cols-[96px_minmax(0,1fr)_44px] items-center gap-3">
            <span className={`flex items-center gap-1.5 text-[13px] ${k === category ? "font-semibold text-ink" : "text-ink-2"}`}>
              <Icon className="size-3.5 shrink-0" style={{ color: meta.color }} aria-hidden="true" />
              {meta.label}
            </span>
            <span className="h-2 overflow-hidden rounded-full bg-sunken ring-1 ring-line ring-inset" aria-hidden="true">
              <span className="block h-full rounded-full" style={{ width: `${v * 100}%`, background: meta.color, opacity: k === category ? 1 : 0.55 }} />
            </span>
            <span className="tabular text-right text-[13px] font-medium text-ink">{Math.round(v * 100)}%</span>
          </li>
        );
      })}
    </ul>
  );
}
