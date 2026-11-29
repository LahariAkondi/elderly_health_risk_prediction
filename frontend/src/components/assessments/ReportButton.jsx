import { FileDown } from "lucide-react";
import { reportUrl } from "../../api/index.js";

const BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium transition-colors duration-150 [&_svg]:size-4";

/** Download link for an assessment's PDF report. Rendered disabled in mock mode (no backend). */
export function ReportButton({ assessmentId, variant = "secondary", size = "md", label = "Download PDF", iconOnly = false }) {
  const href = reportUrl(assessmentId);
  const sizing = iconOnly ? "size-8" : size === "sm" ? "h-8 px-3 text-[13px]" : "h-9 px-3.5 text-[13.5px]";
  const look =
    variant === "ghost"
      ? "text-ink-2 hover:bg-sunken hover:text-ink"
      : "border border-line-strong bg-surface text-ink hover:border-ink-3/50 hover:bg-sunken";
  if (!href) {
    return (
      <span className={`${BASE} ${sizing} ${look} cursor-not-allowed opacity-50`} title="PDF reports need the backend">
        <FileDown aria-hidden="true" />
        {!iconOnly && label}
      </span>
    );
  }
  return (
    <a href={href} download className={`${BASE} ${sizing} ${look}`} aria-label={iconOnly ? `${label} for assessment ${assessmentId}` : undefined} onClick={(e) => e.stopPropagation()}>
      <FileDown aria-hidden="true" />
      {!iconOnly && label}
    </a>
  );
}
