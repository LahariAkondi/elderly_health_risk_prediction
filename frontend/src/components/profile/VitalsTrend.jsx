import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LineChart as LineChartIcon } from "lucide-react";
import { Card, CardHeader } from "../ui/Card.jsx";
import { EmptyState } from "../ui/EmptyState.jsx";
import { SegmentedControl } from "../ui/SegmentedControl.jsx";
import { RiskBadge } from "../ui/RiskBadge.jsx";
import { MEASUREMENTS } from "../../lib/measurements.js";
import { SERIES_NEUTRAL } from "../../lib/risk.js";
import { formatDate, formatShortDate } from "../../lib/format.js";

const METRICS = [
  { key: "systolic", label: "Systolic BP" },
  { key: "spo2", label: "SpO₂" },
  { key: "heartRate", label: "Heart rate" },
  { key: "glucose", label: "Glucose" },
  { key: "weightKg", label: "Weight" },
];
const AXIS = { fontSize: 12, fill: "#74828d" };

function TrendTooltip({ active, payload, metric }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const meta = MEASUREMENTS[metric];
  return (
    <div className="rounded-control border border-line bg-surface px-3 py-2.5 text-[12.5px] shadow-pop">
      <p className="font-semibold text-ink">{formatDate(p.at)}</p>
      <p className="mt-1 flex items-center justify-between gap-4 text-ink-2">
        {meta.short ?? meta.label}
        <span className="tabular font-semibold text-ink">
          {p.value} {meta.unit}
        </span>
      </p>
      {p.category && (
        <div className="mt-1.5">
          <RiskBadge category={p.category} size="sm" />
        </div>
      )}
    </div>
  );
}

/** One measurement over time across the patient's assessments, with its typical range shaded. */
export function VitalsTrend({ assessments }) {
  const [metric, setMetric] = useState("systolic");
  const points = [...assessments]
    .reverse()
    .map((a) => ({ at: a.assessedAt, label: formatShortDate(a.assessedAt), value: a.vitals[metric], category: a.category }))
    .filter((p) => p.value != null); // optional readings may be blank
  const meta = MEASUREMENTS[metric];
  const values = points.map((p) => p.value);
  const lo = Math.min(...values, meta.typical?.[0] ?? Infinity);
  const hi = Math.max(...values, meta.typical?.[1] ?? -Infinity);
  const pad = Math.max(2, (hi - lo) * 0.15);
  const domain = [Math.floor(lo - pad), Math.ceil(hi + pad)];
  if (metric === "spo2") domain[1] = Math.min(100, domain[1]);

  return (
    <Card aria-labelledby="trend-title">
      <CardHeader
        id="trend-title"
        title="Measurement trend"
        description="Readings at each assessment"
        action={
          points.length >= 2 && (
            <div className="max-w-full overflow-x-auto">
              <SegmentedControl label="Measurement" size="sm" value={metric} onChange={setMetric} options={METRICS.map((m) => ({ value: m.key, label: m.label }))} />
            </div>
          )
        }
      />
      {points.length < 2 ? (
        <EmptyState
          icon={LineChartIcon}
          title={points.length === 0 ? "No assessments yet" : "One assessment so far"}
          description="Trends appear once a patient has two or more assessments."
        />
      ) : (
        <div className="px-5 pt-4 pb-5">
          <div
            className="h-[220px]"
            role="img"
            aria-label={`${meta.label} across ${points.length} assessments, from ${points[0].value} to ${points[points.length - 1].value} ${meta.unit}.`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={points} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid vertical={false} stroke="#e9edf0" />
                {meta.typical && (
                  <ReferenceArea y1={meta.typical[0]} y2={meta.typical[1]} fill="#0e5e5a" fillOpacity={0.06} stroke="none" ifOverflow="hidden" />
                )}
                <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: "#cfd6db" }} tickMargin={8} />
                <YAxis domain={domain} tick={AXIS} tickLine={false} axisLine={false} width={48} allowDecimals={false} />
                <Tooltip content={<TrendTooltip metric={metric} />} cursor={{ stroke: "#cfd6db", strokeWidth: 1 }} />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={SERIES_NEUTRAL}
                  strokeWidth={2}
                  dot={{ r: 4, fill: SERIES_NEUTRAL, stroke: "#fff", strokeWidth: 2 }}
                  activeDot={{ r: 6, stroke: "#fff", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          {meta.typical && (
            <p className="mt-3 flex items-center gap-2 text-[12.5px] text-ink-3">
              <span className="h-2.5 w-4 rounded-[3px] bg-brand/15" aria-hidden="true" />
              Typical adult range {meta.typical[0]}–{meta.typical[1]} {meta.unit}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
