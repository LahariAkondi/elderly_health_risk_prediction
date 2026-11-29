import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RISK, RISK_ORDER, SERIES_NEUTRAL } from "../../lib/risk.js";
import { SegmentedControl } from "../ui/SegmentedControl.jsx";
import { ChartTooltip, RiskLegend } from "./ChartTooltip.jsx";

const AXIS = { fontSize: 12, fill: "#74828d" };

/**
 * Patients per five-year age band. "By risk" splits each band by the patient's
 * latest risk category; "Patients" shows the plain count in one neutral colour.
 */
export function AgeDistributionChart({ data, meanAge }) {
  const [mode, setMode] = useState("risk");
  const peak = data.reduce((m, b) => (b.total > m.total ? b : m), data[0]);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <SegmentedControl
          label="Age chart view"
          size="sm"
          value={mode}
          onChange={setMode}
          options={[
            { value: "risk", label: "By risk" },
            { value: "count", label: "Patients" },
          ]}
        />
        <p className="text-[12.5px] text-ink-3">
          Mean age <span className="tabular font-semibold text-ink">{meanAge}</span>
        </p>
      </div>

      <div
        className="h-[236px]"
        role="img"
        aria-label={`Patients by age band. Largest band is ${peak.band} with ${peak.total} patients. Mean age ${meanAge}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, bottom: 0, left: 0 }} barCategoryGap="22%">
            <CartesianGrid horizontal={false} stroke="#e9edf0" />
            <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey="band" tick={AXIS} tickLine={false} axisLine={{ stroke: "#cfd6db" }} width={52} />
            <Tooltip
              cursor={{ fill: "#0e5e5a", fillOpacity: 0.06 }}
              content={
                <ChartTooltip
                  formatTitle={(label) => `Age ${label}`}
                  totalLabel="Patients"
                />
              }
            />
            {mode === "count" ? (
              <Bar dataKey="total" name="Patients" fill={SERIES_NEUTRAL} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false} />
            ) : (
              RISK_ORDER.map((k) => (
                <Bar
                  key={k}
                  dataKey={k}
                  stackId="age"
                  fill={RISK[k].color}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                  radius={2}
                  maxBarSize={22}
                  isAnimationActive={false}
                />
              ))
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 min-h-5">{mode === "risk" && <RiskLegend />}</div>
    </div>
  );
}
