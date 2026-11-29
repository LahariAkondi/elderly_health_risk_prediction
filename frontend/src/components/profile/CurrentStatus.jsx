import { ArrowDown, ArrowRight, ArrowUp, CalendarClock, ClipboardPlus, Info } from "lucide-react";
import { Card } from "../ui/Card.jsx";
import { Button } from "../ui/Button.jsx";
import { RISK } from "../../lib/risk.js";
import { formatDate, plural } from "../../lib/format.js";
import { MEASUREMENTS, rangeStatus } from "../../lib/measurements.js";
import { REASSESS_AFTER_DAYS } from "../../lib/patientFilters.js";

function RiskPanel({ patient }) {
  const { latest, previousCategory } = patient;
  if (!latest) {
    return (
      <div className="flex flex-col gap-4 rounded-control bg-sunken px-5 py-4 ring-1 ring-line sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[13px] font-medium text-ink-2">Latest risk</p>
          <p className="mt-2 text-[20px] font-semibold text-ink">Not yet assessed</p>
          <p className="mt-1 text-[13px] text-ink-3">Run an assessment to get a risk category and explanation.</p>
        </div>
        <Button variant="primary" to={`/assessments/new?patient=${patient.id}`} className="self-start sm:self-center">
          <ClipboardPlus aria-hidden="true" />
          Start assessment
        </Button>
      </div>
    );
  }

  const meta = RISK[latest.category];
  const Icon = meta.icon;
  const overdue = patient.daysSinceAssessment > REASSESS_AFTER_DAYS;
  let change = "First assessment";
  let ChangeIcon = ArrowRight;
  if (previousCategory) {
    const diff = meta.rank - RISK[previousCategory].rank;
    change = diff === 0 ? `Unchanged from ${RISK[previousCategory].label.toLowerCase()}` : `${diff > 0 ? "Up" : "Down"} from ${RISK[previousCategory].label.toLowerCase()}`;
    ChangeIcon = diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : ArrowRight;
  }

  return (
    <div className={`flex flex-col gap-4 rounded-control px-5 py-4 ring-1 ring-inset sm:flex-row sm:items-center sm:justify-between ${meta.badge}`}>
      <div>
        <p className="text-[13px] font-medium text-ink-2">Latest risk</p>
        <p className="mt-1.5 flex items-center gap-2 text-[24px] leading-none font-semibold">
          <Icon className="size-6" aria-hidden="true" />
          {meta.long}
        </p>
      </div>
      <div className="space-y-1 text-[13px] sm:text-right">
        <p className="flex items-center gap-1.5 text-ink-2 sm:justify-end">
          <ChangeIcon className="size-3.5 text-ink-3" aria-hidden="true" />
          {change}
        </p>
        <p className="text-ink-3">
          Assessed {formatDate(latest.assessedAt)}, {plural(patient.assessmentCount, "assessment")} in total
        </p>
        {overdue && (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-risk-moderate-soft px-2.5 py-1 text-[12px] font-medium text-risk-moderate-ink ring-1 ring-risk-moderate/25">
            <CalendarClock className="size-3.5" aria-hidden="true" />
            Due for reassessment ({patient.daysSinceAssessment} days)
          </p>
        )}
      </div>
    </div>
  );
}

function Reading({ label, value, unit, status, sub }) {
  return (
    <div className="min-w-0 rounded-control border border-line px-3.5 py-3">
      <p className="truncate text-[12.5px] text-ink-3">{label}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1">
        <span className="tabular text-[20px] leading-tight font-semibold text-ink">{value ?? "—"}</span>
        {unit && value != null && <span className="text-[12.5px] text-ink-3">{unit}</span>}
      </p>
      {status && status !== "within" ? (
        <p className="mt-0.5 flex items-center gap-1 text-[12px] font-medium text-risk-moderate-ink">
          {status === "above" ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" />}
          {status === "above" ? "Above" : "Below"} typical
        </p>
      ) : (
        <p className="mt-0.5 text-[12px] text-ink-3">{sub ?? (status === "within" ? "Within typical" : " ")}</p>
      )}
    </div>
  );
}

/** Latest risk + latest measurements, with typical-range context (not diagnostic). */
export function CurrentStatus({ patient }) {
  const c = patient.current;
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="current-status-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="current-status-title" className="text-[15px] font-semibold text-ink">
          Current status
        </h2>
        {c && (
          <p className="text-[12.5px] text-ink-3">
            Readings {c.source === "assessment" ? "from assessment on" : "recorded at registration on"} {formatDate(c.recordedAt)}
          </p>
        )}
      </div>

      <div className="mt-4 space-y-3">
        <RiskPanel patient={patient} />
        {c ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Reading label="Blood pressure" value={`${c.systolic}/${c.diastolic}`} unit="mmHg" status={rangeStatus("systolic", c.systolic) === "within" ? rangeStatus("diastolic", c.diastolic) : rangeStatus("systolic", c.systolic)} />
            <Reading label="Heart rate" value={c.heartRate} unit="bpm" status={rangeStatus("heartRate", c.heartRate)} />
            <Reading label="SpO₂" value={c.spo2} unit="%" status={rangeStatus("spo2", c.spo2)} />
            <Reading label="Blood glucose" value={c.glucose} unit="mg/dL" status={rangeStatus("glucose", c.glucose)} />
            <Reading label="BMI" value={c.bmi} unit="kg/m²" status={rangeStatus("bmi", c.bmi)} />
            <Reading label="Weight" value={c.weightKg} unit="kg" sub={`Height ${patient.heightCm} cm`} />
            <Reading label="Sleep" value={c.sleepHours} unit="h/night" status={rangeStatus("sleepHours", c.sleepHours)} />
            <Reading
              label="Falls, past year"
              value={c.falls12m}
              sub={c.falls12m === 0 ? "None reported" : plural(c.falls12m, "fall") + " reported"}
            />
          </div>
        ) : (
          <p className="text-[13.5px] text-ink-3">No measurements recorded.</p>
        )}
      </div>
      <p className="mt-4 flex items-start gap-2 text-[12.5px] text-ink-3">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        Typical ranges ({MEASUREMENTS.spo2.short} {MEASUREMENTS.spo2.typical.join("–")}%, BP up to 139/89, and so on) are general adult references for context, not diagnostic thresholds.
      </p>
    </Card>
  );
}
