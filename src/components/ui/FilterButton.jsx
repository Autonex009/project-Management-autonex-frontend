/* eslint-disable react/prop-types */
import { forwardRef } from "react";
import { ChevronDown } from "lucide-react";

/**
 * 46px outlined toolbar button that opens a menu: "Filters", "Sort by",
 * "December 2026". `count` shows how many filters are on.
 */
const FilterButton = forwardRef(function FilterButton(
  { icon: Icon, children, open = false, active = false, count, chevron = true, className = "", type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-expanded={chevron ? open : undefined}
      className={`inline-flex h-[37px] max-w-full items-center gap-2 whitespace-nowrap rounded-control border px-[12px] text-[13.5px] text-ink transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
        open || active ? "border-brand bg-indigo-50" : "border-line bg-white hover:bg-surface"
      } ${className}`}
      {...props}
    >
      {Icon && <Icon className="h-[14px] w-[14px] shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />}
      <span className="min-w-0 flex-1 truncate text-left">{children}</span>
      {count > 0 && (
        <span className="rounded-full bg-brand px-1.5 text-[11px] font-semibold leading-5 text-white">{count}</span>
      )}
      {chevron && (
        <ChevronDown
          className={`h-[14px] w-[14px] shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          strokeWidth={2}
          aria-hidden="true"
        />
      )}
    </button>
  );
});

export default FilterButton;
