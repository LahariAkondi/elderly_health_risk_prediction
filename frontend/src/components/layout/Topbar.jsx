import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Menu, Search, ClipboardPlus, Database } from "lucide-react";
import { Button } from "../ui/Button.jsx";

export function Topbar({ onOpenMenu }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  function submit(e) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/patients?q=${encodeURIComponent(q)}` : "/patients");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onOpenMenu}
          className="grid size-9 shrink-0 place-items-center rounded-control text-ink-2 hover:bg-surface md:hidden"
          aria-label="Open navigation"
        >
          <Menu className="size-5" />
        </button>

        <form role="search" onSubmit={submit} className="relative min-w-0 flex-1 md:max-w-sm">
          <label htmlFor="global-search" className="sr-only">
            Search patients
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3"
            aria-hidden="true"
          />
          <input
            id="global-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patients by name or ID"
            className="h-9 w-full rounded-control border border-line bg-surface pr-3 pl-9 text-[13.5px] text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-ink-3 hover:border-line-strong focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
          />
        </form>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <span
            className="hidden items-center gap-1.5 rounded-full border border-dashed border-line-strong bg-surface px-2.5 py-1 text-[12px] font-medium text-ink-2 xl:inline-flex"
            title="Every patient record in this prototype is synthetic. No real personal or health data is used."
          >
            <Database className="size-3.5 text-ink-3" aria-hidden="true" />
            Synthetic demo data
          </span>
          {/* Wrappers own responsive visibility so it can't conflict with Button's display class. */}
          <span className="hidden sm:contents">
            <Button variant="primary" to="/assessments/new">
              <ClipboardPlus aria-hidden="true" />
              New assessment
            </Button>
          </span>
          <span className="contents sm:hidden">
            <Button variant="primary" size="icon" to="/assessments/new" aria-label="New assessment">
              <ClipboardPlus aria-hidden="true" />
            </Button>
          </span>
          <div className="hidden items-center gap-2.5 border-l border-line pl-3 lg:flex">
            <span
              className="grid size-8 place-items-center rounded-full bg-ink text-[11.5px] font-semibold text-white"
              aria-hidden="true"
            >
              DR
            </span>
            <div className="leading-tight">
              <p className="text-[13px] font-semibold text-ink">Demo reviewer</p>
              <p className="text-[12px] text-ink-3">Research workspace</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
