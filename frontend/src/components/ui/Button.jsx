import { Link } from "react-router-dom";

const BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium " +
  "transition-[background-color,border-color,color,box-shadow] duration-150 ease-out " +
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

const VARIANTS = {
  primary: "bg-brand text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-brand-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:border-ink-3/50 hover:bg-sunken",
  ghost: "text-ink-2 hover:bg-sunken hover:text-ink",
  danger: "bg-risk-high text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-risk-high-ink",
  "danger-outline": "border border-risk-high/35 bg-surface text-risk-high-ink hover:border-risk-high/60 hover:bg-risk-high-soft",
};

const SIZES = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-9 px-3.5 text-[13.5px]",
  icon: "size-9",
};

export function Button({ variant = "secondary", size = "md", to, className = "", children, ...rest }) {
  const cls = `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
  if (to) {
    return (
      <Link to={to} className={cls} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} {...rest}>
      {children}
    </button>
  );
}
