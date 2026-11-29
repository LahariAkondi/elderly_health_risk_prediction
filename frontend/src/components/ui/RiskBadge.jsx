import { RISK } from "../../lib/risk.js";

/** Risk category pill: icon + label + colour, so meaning never relies on colour alone. */
export function RiskBadge({ category, size = "md", long = false }) {
  const meta = RISK[category];
  if (!meta) {
    return <span className="text-[13px] text-ink-3">Not assessed</span>;
  }
  const Icon = meta.icon;
  const sizing = size === "sm" ? "h-6 gap-1 px-2 text-[12px] [&_svg]:size-3.5" : "h-7 gap-1.5 px-2.5 text-[12.5px] [&_svg]:size-3.5";
  return (
    <span className={`inline-flex items-center rounded-full font-semibold ring-1 ring-inset ${meta.badge} ${sizing}`}>
      <Icon aria-hidden="true" strokeWidth={2.25} />
      {long ? meta.long : meta.label}
    </span>
  );
}
