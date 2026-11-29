import { CircleAlert, RefreshCw } from "lucide-react";
import { Button } from "./Button.jsx";

export function ErrorState({ title = "Couldn't load this data", error, onRetry, className = "" }) {
  return (
    <div role="alert" className={`flex flex-col items-center justify-center px-6 py-12 text-center ${className}`}>
      <div className="mb-4 grid size-11 place-items-center rounded-full bg-risk-high-soft text-risk-high-ink">
        <CircleAlert className="size-5" aria-hidden="true" />
      </div>
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {error?.message && <p className="mt-1 max-w-md text-[13.5px] text-ink-3">{error.message}</p>}
      {onRetry && (
        <Button className="mt-5" onClick={onRetry}>
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      )}
    </div>
  );
}
