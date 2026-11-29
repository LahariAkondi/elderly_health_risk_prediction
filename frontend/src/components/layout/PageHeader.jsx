export function PageHeader({ title, description, actions, meta }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 lg:mb-8">
      <div className="min-w-0">
        {meta && <p className="mb-1 text-[13px] text-ink-3">{meta}</p>}
        <h1 className="text-[24px] leading-tight font-semibold text-ink sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[14px] text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
