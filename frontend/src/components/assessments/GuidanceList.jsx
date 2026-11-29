import { Lightbulb, Stethoscope } from "lucide-react";

/** General preventive guidance from the backend's fixed rule table. */
export function GuidanceList({ items }) {
  return (
    <ul className="space-y-3">
      {items.map((g) => {
        const closing = g.id === "professional-review";
        const Icon = closing ? Stethoscope : Lightbulb;
        return (
          <li
            key={g.id}
            className={`flex gap-3 rounded-control p-3.5 ring-1 ${closing ? "bg-brand-soft/50 ring-brand/20" : "bg-surface ring-line"}`}
          >
            <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${closing ? "bg-brand text-white" : "bg-sunken text-ink-2 ring-1 ring-line"}`}>
              <Icon className="size-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-ink">{g.title}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">{g.detail}</p>
              {!closing && <p className="tabular mt-1.5 text-[12px] text-ink-3">Because: {g.trigger}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
