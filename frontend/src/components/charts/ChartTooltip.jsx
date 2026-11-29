import { RISK } from "../../lib/risk.js";

/**
 * Shared Recharts tooltip. Text uses ink tokens; the coloured swatch carries identity.
 * `rows` are Recharts payload items; series named after risk keys get icon + label.
 */
export function ChartTooltip({ active, payload, label, title, totalLabel = "Total", formatTitle }) {
  if (!active || !payload?.length) return null;
  const rows = [...payload].reverse(); // match visual stacking order (top first)
  const total = rows.reduce((s, r) => s + (Number(r.value) || 0), 0);
  const heading = title ?? (formatTitle ? formatTitle(label, payload) : label);

  return (
    <div className="min-w-[168px] rounded-control border border-line bg-surface px-3 py-2.5 text-[12.5px] shadow-pop">
      <p className="mb-1.5 font-semibold text-ink">{heading}</p>
      <ul className="space-y-1">
        {rows.map((r) => {
          const meta = RISK[r.dataKey];
          return (
            <li key={r.dataKey} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2 text-ink-2">
                <span className="size-2.5 rounded-[3px]" style={{ background: r.color || r.fill }} aria-hidden="true" />
                {meta ? meta.label : r.name}
              </span>
              <span className="tabular font-semibold text-ink">{r.value}</span>
            </li>
          );
        })}
      </ul>
      {rows.length > 1 && (
        <div className="mt-1.5 flex items-center justify-between border-t border-line pt-1.5 text-ink-2">
          <span>{totalLabel}</span>
          <span className="tabular font-semibold text-ink">{total}</span>
        </div>
      )}
    </div>
  );
}

/** Legend row for risk-coloured charts: swatch + icon-free label, always visible. */
export function RiskLegend({ keys = ["low", "moderate", "high"] }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
      {keys.map((k) => (
        <li key={k} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: RISK[k].color }} aria-hidden="true" />
          {RISK[k].long}
        </li>
      ))}
    </ul>
  );
}
