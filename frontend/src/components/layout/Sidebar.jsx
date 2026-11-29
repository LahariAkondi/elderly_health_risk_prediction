import { NavLink, useLocation } from "react-router-dom";
import { FlaskConical, X } from "lucide-react";
import { NAV_GROUPS, NAV_FOOTER } from "./navigation.js";
import { BrandMark } from "./BrandMark.jsx";

function NavItem({ item, rail, onNavigate }) {
  const Icon = item.icon;
  const { pathname } = useLocation();
  const forced = item.isActive ? item.isActive(pathname) : null;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={rail ? item.label : undefined}
      className={({ isActive: routeActive }) => {
        const isActive = forced ?? routeActive;
        return [
          "group relative flex h-9 items-center gap-3 rounded-control text-[13.5px] font-medium transition-colors duration-150",
          rail ? "justify-center px-0" : "px-3",
          isActive ? "bg-brand-soft text-brand-ink" : "text-ink-2 hover:bg-sunken hover:text-ink",
        ].join(" ");
      }}
      aria-current={forced ? "page" : undefined}
    >
      {({ isActive: routeActive }) => {
        const isActive = forced ?? routeActive;
        return (
        <>
          {isActive && !rail && (
            <span aria-hidden="true" className="absolute top-2 bottom-2 -left-4 w-[3px] rounded-r-full bg-brand" />
          )}
          <Icon
            className={`size-[18px] shrink-0 ${isActive ? "text-brand" : "text-ink-3 group-hover:text-ink-2"}`}
            aria-hidden="true"
          />
          <span className={rail ? "sr-only" : ""}>{item.label}</span>
        </>
        );
      }}
    </NavLink>
  );
}

/**
 * variant "full": labelled sidebar (desktop and mobile drawer)
 * variant "rail": icon-only rail (tablet)
 */
export function Sidebar({ variant = "full", onNavigate, onClose }) {
  const rail = variant === "rail";
  return (
    <div className="flex h-full flex-col">
      <div className={`flex h-16 shrink-0 items-center gap-3 ${rail ? "justify-center" : "px-5"}`}>
        <BrandMark />
        {!rail && (
          <div className="min-w-0 leading-tight">
            <p className="truncate text-[14px] font-semibold text-ink">Elder Health Risk</p>
            <p className="truncate text-[12px] text-ink-3">Prediction system</p>
          </div>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="ml-auto grid size-9 place-items-center rounded-control text-ink-3 hover:bg-sunken hover:text-ink"
            aria-label="Close navigation"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      <nav aria-label="Main" className={`flex-1 overflow-y-auto pb-4 ${rail ? "px-3" : "px-4"}`}>
        {NAV_GROUPS.map((group, gi) => (
          <div key={group.label} className={gi === 0 ? "mt-2" : "mt-5"}>
            {rail ? (
              gi > 0 && <div aria-hidden="true" className="mx-auto mb-3 h-px w-6 bg-line" />
            ) : (
              <p className="mb-1.5 px-3 text-[12px] font-medium text-ink-3">{group.label}</p>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavItem item={item} rail={rail} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className={`shrink-0 border-t border-line py-3 ${rail ? "px-3" : "px-4"}`}>
        <ul className="space-y-0.5">
          {NAV_FOOTER.map((item) => (
            <li key={item.to}>
              <NavItem item={item} rail={rail} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>
        {!rail && (
          <div className="mt-3 rounded-control bg-sunken p-3 ring-1 ring-line">
            <p className="flex items-center gap-2 text-[12.5px] font-semibold text-ink">
              <FlaskConical className="size-4 text-brand" aria-hidden="true" />
              Academic prototype
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-3">
              All patients are synthetic. Risk results are model outputs, not diagnoses.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
