import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RISK, RISK_ORDER } from "../../lib/risk.js";
import { formatShortDate } from "../../lib/format.js";
import { ChartTooltip, RiskLegend } from "./ChartTooltip.jsx";

const AXIS = { fontSize: 12, fill: "#74828d" };

function weekTitle(label, payload) {
  const week = payload?.[0]?.payload;
  if (!week) return label;
  const start = new Date(week.weekStart);
  const end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000);
  return `${formatShortDate(start)} – ${formatShortDate(end)}${week.current ? " (this week)" : ""}`;
}

/** Weekly assessment volume over 12 weeks, stacked by the risk category each assessment produced. */
export function AssessmentActivityChart({ data }) {
  const rows = data.map((w) => ({ ...w, label: formatShortDate(w.weekStart) }));
  const total = data.reduce((s, w) => s + w.total, 0);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <RiskLegend />
        <p className="text-[12.5px] text-ink-3">
          <span className="tabular font-semibold text-ink">{total}</span> assessments in 12 weeks
        </p>
      </div>
      <div className="h-[248px]" role="img" aria-label={`Weekly assessments over the last 12 weeks, ${total} in total, stacked by risk category.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: -18 }} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="#e9edf0" />
            <XAxis
              dataKey="label"
              tick={AXIS}
              tickLine={false}
              axisLine={{ stroke: "#cfd6db" }}
              interval="preserveStartEnd"
              minTickGap={18}
              tickMargin={8}
            />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
            <Tooltip
              cursor={{ fill: "#0e5e5a", fillOpacity: 0.06 }}
              content={<ChartTooltip formatTitle={weekTitle} totalLabel="Assessments" />}
            />
            {RISK_ORDER.map((k) => (
              <Bar
                key={k}
                dataKey={k}
                stackId="risk"
                fill={RISK[k].color}
                stroke="#ffffff"
                strokeWidth={1.5}
                radius={2}
                maxBarSize={30}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
