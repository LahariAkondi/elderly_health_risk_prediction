import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const MENU_WIDTH = 184;

/**
 * Dropdown menu (button + actions) with outside-click, Esc and arrow-key support.
 * The list renders in a portal with fixed positioning so scrolling/overflow
 * containers (e.g. tables) never clip it. It flips upward near the viewport bottom.
 * `items`: [{ label, icon, onSelect, tone?: "danger" }]
 */
export function Menu({ label, trigger, items }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const menuId = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const r = buttonRef.current.getBoundingClientRect();
    const height = items.length * 36 + 10;
    const flip = r.bottom + height + 8 > window.innerHeight;
    setPos({
      top: flip ? r.top - height - 4 : r.bottom + 4,
      left: Math.max(8, Math.min(r.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8)),
    });
  }, [open, items.length]);

  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const onDown = (e) => {
      if (!listRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        close();
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  useEffect(() => {
    if (open && pos) listRef.current?.querySelector("[role=menuitem]")?.focus();
  }, [open, pos]);

  function onListKey(e) {
    const els = [...listRef.current.querySelectorAll("[role=menuitem]")];
    const i = els.indexOf(document.activeElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      els[(i + 1) % els.length].focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      els[(i - 1 + els.length) % els.length].focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="grid size-8 place-items-center rounded-control text-ink-3 transition-colors hover:bg-sunken hover:text-ink aria-expanded:bg-sunken aria-expanded:text-ink"
      >
        {trigger}
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={listRef}
            id={menuId}
            role="menu"
            aria-label={label}
            onKeyDown={onListKey}
            onClick={(e) => e.stopPropagation()}
            style={{ top: pos.top, left: pos.left, width: MENU_WIDTH }}
            className="fixed z-[65] animate-fade rounded-control border border-line bg-surface p-1 shadow-pop"
          >
            {items.map(({ label: itemLabel, icon: Icon, onSelect, tone }) => (
              <button
                key={itemLabel}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => {
                  setOpen(false);
                  onSelect();
                }}
                className={`flex h-9 w-full items-center gap-2.5 rounded-[6px] px-2.5 text-left text-[13.5px] font-medium outline-none ${
                  tone === "danger"
                    ? "text-risk-high-ink hover:bg-risk-high-soft focus:bg-risk-high-soft"
                    : "text-ink-2 hover:bg-sunken hover:text-ink focus:bg-sunken focus:text-ink"
                }`}
              >
                {Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />}
                {itemLabel}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
