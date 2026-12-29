/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreVertical } from "lucide-react";
import IconButton from "./IconButton";

const ITEM_HEIGHT = 34;
const WIDTH = 184;

/**
 * Three-dot button with a menu, for table rows. Drawn above the page, so the
 * table cannot cut it off, and flips upwards near the bottom of the window.
 *
 *   <RowMenu label="Actions for Asha" items={[{ label: "Edit", icon: Edit, onClick }, { label: "Archive", danger: true }]} />
 *
 * Item: { label, icon, onClick, danger, disabled }. Falsy items are skipped.
 */
export default function RowMenu({ items = [], label = "More actions" }) {
  const button = useRef(null);
  const menu = useRef(null);
  const [place, setPlace] = useState(null);
  const shown = items.filter(Boolean);

  useEffect(() => {
    if (!place) return undefined;
    menu.current?.querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
    const close = () => setPlace(null);
    const outside = (e) => {
      if (!menu.current?.contains(e.target) && !button.current?.contains(e.target)) close();
    };
    const keys = (e) => {
      if (e.key === "Escape") {
        close();
        button.current?.focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const options = [...(menu.current?.querySelectorAll("button:not(:disabled)") || [])];
        const next = options.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1);
        options[(next + options.length) % options.length]?.focus();
      }
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", keys);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", keys);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [place]);

  const toggle = (e) => {
    e.stopPropagation();
    if (place) {
      setPlace(null);
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    const left = Math.max(8, box.right - WIDTH);
    const needed = shown.length * ITEM_HEIGHT + 16;
    setPlace(
      box.bottom + needed > window.innerHeight
        ? { left, bottom: window.innerHeight - box.top + 5 }
        : { left, top: box.bottom + 5 },
    );
  };

  return (
    <>
      <IconButton ref={button} icon={MoreVertical} label={label} aria-haspopup="menu" aria-expanded={!!place} onClick={toggle} />
      {place &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            aria-label={label}
            className="fixed z-[60] rounded-control border border-line bg-white p-1 shadow-pop"
            style={{ ...place, width: WIDTH }}
            onClick={(e) => e.stopPropagation()}
          >
            {shown.map(({ label: text, icon: Icon, onClick, danger, disabled }) => (
              <button
                key={text}
                type="button"
                role="menuitem"
                disabled={disabled}
                onClick={() => {
                  setPlace(null);
                  onClick?.();
                }}
                className={`flex w-full cursor-pointer items-center gap-2 rounded-option px-2.5 py-[7px] text-left text-[12.5px] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  danger ? "text-[#A3142D] hover:bg-rose-50" : "text-ink hover:bg-surface-head"
                }`}
              >
                {Icon && <Icon className={`h-[14px] w-[14px] ${danger ? "" : "text-muted"}`} strokeWidth={2} aria-hidden="true" />}
                {text}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
