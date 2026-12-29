/* eslint-disable react/prop-types */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreVertical } from "lucide-react";

const TONES = {
  default: { item: "text-ink hover:bg-surface-head", icon: "text-brand" },
  success: { item: "text-ink hover:bg-emerald-50 hover:text-emerald-800", icon: "text-emerald-700" },
  danger: { item: "text-[#A3142D] hover:bg-rose-50", icon: "text-[#D12F49]" },
};

const MENU_WIDTH = 176;

/**
 * Kebab (⋮) menu for table rows.
 *
 * `actions` accepts falsy entries so callers can inline conditionals, plus
 * `{ divider: true }` separators. Each real action is
 * `{ label, icon, onClick, disabled, tone }`.
 *
 * The menu is drawn in a portal, so a table that scrolls sideways cannot clip
 * it. It opens upward when `openUpward` is set or when there is no room below.
 */
const RowActionMenu = ({ actions = [], openUpward = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const place = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const height = menuRef.current?.offsetHeight || 0;
    const roomBelow = window.innerHeight - rect.bottom;
    const up = height > 0 && rect.top > height + 12 && (openUpward || roomBelow < height + 12);
    setPosition({
      left: Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8)),
      top: up ? rect.top - height - 6 : rect.bottom + 6,
    });
  }, [openUpward]);

  useLayoutEffect(() => {
    if (isOpen) place();
  }, [isOpen, place]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleClickOutside = (event) => {
      if (!buttonRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [isOpen, place]);

  // Drop falsy entries, then any divider left stranded at either end or
  // doubled up after the filtering above.
  const items = actions
    .filter(Boolean)
    .filter(
      (item, i, arr) =>
        !item.divider ||
        (i > 0 && i < arr.length - 1 && !arr[i - 1].divider),
    );

  if (items.length === 0) {
    return <span className="text-[12.5px] text-muted">-</span>;
  }

  return (
    <div className="inline-block text-left">
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className={`grid h-8 w-8 place-items-center rounded-control-sm border bg-white text-ink transition-colors hover:bg-surface-head ${
          isOpen ? "border-brand" : "border-line"
        }`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="More actions"
        title="More actions"
      >
        <MoreVertical className="h-[14px] w-[14px]" aria-hidden="true" />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: "fixed",
              width: MENU_WIDTH,
              left: position?.left ?? 0,
              top: position?.top ?? 0,
              visibility: position ? "visible" : "hidden",
            }}
            className="z-[9999] rounded-control border border-line bg-white p-1 text-[12.5px] font-medium shadow-pop"
            onClick={(e) => e.stopPropagation()}
          >
            {items.map((item, i) => {
              if (item.divider) return <div key={`divider-${i}`} className="my-[5px] border-t border-line-soft" />;
              const tone = TONES[item.tone] || TONES.default;
              return (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    setIsOpen(false);
                    item.onClick?.();
                  }}
                  className={`flex w-full items-center gap-2 rounded-option px-2.5 py-1.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${tone.item}`}
                >
                  {item.icon && <item.icon className={`h-[14px] w-[14px] shrink-0 ${tone.icon}`} aria-hidden="true" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
};

export default RowActionMenu;
