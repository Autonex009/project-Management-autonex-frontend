/* eslint-disable react/prop-types */
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import FilterButton from "./FilterButton";
import { useDynamicPopover } from "../../hooks/useDynamicPopover";

/**
 * Toolbar button that opens a list and keeps one choice: "Sort by", "June 2026".
 *
 *   <ChoiceMenu icon={ArrowUpDown} label="Sort by" options={[{ value, label }]} value={sort} onChange={setSort} />
 *
 * The button reads `label`, or the current choice when no label is given.
 * An option with `stays` keeps the list open; `children` are drawn under the options.
 */
export default function ChoiceMenu({ icon, label, name, options = [], value, onChange, active = false, width = 208, buttonClassName = "", children }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const alignClass = useDynamicPopover(ref, open, width);
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <FilterButton icon={icon} open={open} active={active} onClick={() => setOpen(!open)} aria-haspopup="listbox" title={current?.label} className={buttonClassName}>
        {label ?? current?.label}
      </FilterButton>
      {open && (
        <div
          style={{ width }}
          className={`absolute ${alignClass} z-40 mt-1.5 ${children ? "" : "max-h-72"} max-w-[calc(100vw-2rem)] overflow-y-auto rounded-control border border-line bg-white p-1 shadow-pop`}
        >
          <div role="listbox" aria-label={name || label}>
          {options.map((o) => {
            const on = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => {
                  onChange(o.value);
                  if (!o.stays) setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-option px-2.5 py-[7px] text-left text-[12.5px] transition-colors ${
                  on ? "bg-brand-soft font-semibold text-brand-dark" : "text-ink hover:bg-surface-head"
                }`}
              >
                {o.label}
                {on && <Check className="h-[13px] w-[13px] shrink-0" strokeWidth={2.5} aria-hidden="true" />}
              </button>
            );
          })}
          </div>
          {children && <div className="pt-1.5">{children}</div>}
        </div>
      )}
    </div>
  );
}
