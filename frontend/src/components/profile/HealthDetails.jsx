import { Phone, UserRound } from "lucide-react";
import { Card, CardHeader } from "../ui/Card.jsx";
import { POLYPHARMACY_THRESHOLD } from "../../lib/patientOptions.js";
import { formatDate } from "../../lib/format.js";

function Row({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="text-[13px] text-ink-3">{label}</dt>
      <dd className="text-right text-[13.5px] font-medium text-ink">{children}</dd>
    </div>
  );
}

const yesNo = (b) => (b ? "Yes" : "No");

export function MedicalHistoryCard({ patient }) {
  const meds = patient.medications;
  return (
    <Card aria-labelledby="medical-title">
      <CardHeader id="medical-title" title="Medical history" />
      <div className="space-y-5 px-5 pt-4 pb-5">
        <div>
          <h3 className="text-[13px] font-medium text-ink-2">Conditions</h3>
          {patient.conditions.length ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {patient.conditions.map((c) => (
                <li key={c} className="rounded-full bg-sunken px-2.5 py-1 text-[12.5px] font-medium text-ink ring-1 ring-line">
                  {c}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[13.5px] text-ink-3">None recorded</p>
          )}
        </div>
        <div>
          <div className="flex items-baseline justify-between">
            <h3 className="text-[13px] font-medium text-ink-2">Medications</h3>
            <span className="tabular text-[12.5px] text-ink-3">{meds.length} recorded</span>
          </div>
          {meds.length ? (
            <ul className="mt-2 divide-y divide-line rounded-control border border-line">
              {meds.map((m) => (
                <li key={m} className="px-3 py-2 text-[13.5px] text-ink">
                  {m}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[13.5px] text-ink-3">None recorded</p>
          )}
          {meds.length >= POLYPHARMACY_THRESHOLD && (
            <p className="mt-2 text-[12.5px] text-risk-moderate-ink">
              {POLYPHARMACY_THRESHOLD} or more medications. Often reviewed as polypharmacy.
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

export function LifestyleCard({ patient }) {
  const c = patient.current;
  return (
    <Card aria-labelledby="lifestyle-title">
      <CardHeader id="lifestyle-title" title="Lifestyle and living situation" />
      <dl className="divide-y divide-line px-5 pt-2 pb-3">
        <Row label="Activity level">{c?.activity ?? "—"}</Row>
        <Row label="Sleep">{c?.sleepHours != null ? `${c.sleepHours} h/night` : "—"}</Row>
        <Row label="Smoking">{patient.smoking}</Row>
        <Row label="Alcohol use">{patient.alcohol}</Row>
        <Row label="Lives alone">{yesNo(patient.livesAlone)}</Row>
        <Row label="Uses a mobility aid">{yesNo(patient.mobilityAid)}</Row>
      </dl>
    </Card>
  );
}

export function ContactCard({ patient }) {
  return (
    <Card aria-labelledby="contact-title">
      <CardHeader id="contact-title" title="Contact and record" />
      <div className="space-y-3 px-5 pt-4">
        <p className="flex items-center gap-2.5 text-[13.5px] text-ink">
          <Phone className="size-4 text-ink-3" aria-hidden="true" />
          {patient.phone ?? <span className="text-ink-3">No phone recorded</span>}
        </p>
        <p className="flex items-center gap-2.5 text-[13.5px] text-ink">
          <UserRound className="size-4 text-ink-3" aria-hidden="true" />
          {patient.emergencyContact ?? <span className="text-ink-3">No emergency contact</span>}
        </p>
      </div>
      <dl className="mt-2 divide-y divide-line px-5 pb-3">
        <Row label="Registered">{formatDate(patient.registeredAt)}</Row>
        <Row label="Last updated">{formatDate(patient.updatedAt)}</Row>
        <Row label="Data source">{patient.isSynthetic ? "Synthetic demo" : "Entered manually"}</Row>
      </dl>
      {patient.notes && (
        <div className="border-t border-line px-5 py-4">
          <h3 className="text-[13px] font-medium text-ink-2">Notes</h3>
          <p className="mt-1.5 text-[13.5px] leading-relaxed whitespace-pre-line text-ink">{patient.notes}</p>
        </div>
      )}
    </Card>
  );
}
