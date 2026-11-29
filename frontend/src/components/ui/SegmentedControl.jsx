/** Accessible single-choice toggle (radiogroup semantics). */
export function SegmentedControl({ label, options, value, onChange, size = "md" }) {
  const h = size === "sm" ? "h-7 text-[12.5px]" : "h-8 text-[13px]";
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-control bg-sunken p-0.5 ring-1 ring-line">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`${h} rounded-[6px] px-3 font-medium transition-colors duration-150 ${
              active ? "bg-surface text-ink shadow-[0_1px_2px_rgb(21_34_43/0.08)] ring-1 ring-line" : "text-ink-3 hover:text-ink"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
