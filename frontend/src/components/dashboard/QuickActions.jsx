import { Link } from "react-router-dom";
import { ChevronRight, ClipboardPlus, FileDown, UserPlus } from "lucide-react";
import { Card, CardHeader } from "../ui/Card.jsx";

const ACTIONS = [
  { to: "/patients/new", icon: UserPlus, label: "Register a patient", hint: "Add demographics and history" },
  { to: "/assessments/new", icon: ClipboardPlus, label: "Start an assessment", hint: "Enter today's measurements" },
  { to: "/reports", icon: FileDown, label: "Download a report", hint: "PDF summary for one assessment" },
];

export function QuickActions() {
  return (
    <Card aria-labelledby="quick-actions-title">
      <CardHeader id="quick-actions-title" title="Quick actions" />
      <ul className="mt-2 px-2 pb-2">
        {ACTIONS.map(({ to, icon: Icon, label, hint }) => (
          <li key={to}>
            <Link
              to={to}
              className="group flex items-center gap-3 rounded-control px-3 py-2.5 transition-colors duration-150 hover:bg-sunken"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-control bg-brand-soft text-brand">
                <Icon className="size-[18px]" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-medium text-ink">{label}</span>
                <span className="block truncate text-[12.5px] text-ink-3">{hint}</span>
              </span>
              <ChevronRight
                className="size-4 text-ink-3 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
