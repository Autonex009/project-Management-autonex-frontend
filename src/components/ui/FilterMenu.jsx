/* eslint-disable react/prop-types */
import { useEffect, useRef } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useDynamicPopover } from "../../hooks/useDynamicPopover";
import FilterButton from "./FilterButton";

/** "Filters" toolbar button with its panel. Wrap each control in <FilterField>. */
export default function FilterMenu({ open, setOpen, count = 0, onClear, children }) {
  const ref = useRef(null);
  const alignClass = useDynamicPopover(ref, open, 288);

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
  }, [open, setOpen]);

  return (
    <div ref={ref} className="relative">
      <FilterButton icon={SlidersHorizontal} open={open} count={count} onClick={() => setOpen(!open)}>
        Filters
      </FilterButton>
      {open && (
        <div
          className={`absolute ${alignClass} z-40 mt-1.5 flex w-72 max-w-[calc(100vw-2rem)] flex-col gap-3 rounded-[12px] border border-line bg-white p-3.5 shadow-pop`}
        >
          {children}
          {count > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="cursor-pointer border-t border-line-faint pt-2.5 text-center text-[12.5px] font-semibold text-brand-dark hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export const FilterField = ({ label, children }) => (
  <div className="flex flex-col gap-1">
    <span className="text-[12px] font-semibold text-ink">{label}</span>
    {children}
  </div>
);
