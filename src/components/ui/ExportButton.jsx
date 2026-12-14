/* eslint-disable react/prop-types */
import React from "react";
import { Download, Loader2 } from "lucide-react";

/**
 * Shared "Export Excel" button.
 *
 *   <ExportButton onClick={fn} isExporting={busy} />                 // icon + text, md
 *   <ExportButton variant="icon" size="sm" onClick={fn} />           // icon only
 *
 * variant: "label" (icon + text) | "icon" (icon only, square)
 * size:    "sm" (32px) | "md" (36px) | "lg" (40px)
 */
const SIZES = {
  sm: { box: "h-8 rounded-lg", label: "px-2.5 gap-1.5 text-xs", square: "w-8", icon: "h-3.5 w-3.5" },
  md: { box: "h-9 rounded-lg", label: "px-3 gap-1.5 text-[13px]", square: "w-9", icon: "h-4 w-4" },
  lg: { box: "h-10 rounded-[10px]", label: "px-4 gap-2 text-sm", square: "w-10", icon: "h-4 w-4" },
};

const BASE =
  "group inline-flex shrink-0 items-center justify-center border border-emerald-200 bg-emerald-50/70 font-semibold text-emerald-700 shadow-2xs " +
  "transition-[color,background-color,border-color,transform] duration-150 ease-out " +
  "hover:border-emerald-300 hover:bg-emerald-100/80 hover:text-emerald-800 active:scale-[0.98] " +
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-1 " +
  "cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-emerald-50/70 disabled:active:scale-100";

const ExportButton = ({
  variant = "label",
  size = "md",
  isExporting = false,
  label = "Export Excel",
  busyLabel = "Exporting",
  title = "Download as Excel (.xlsx)",
  disabled,
  className = "",
  ...props
}) => {
  const s = SIZES[size] || SIZES.md;
  const iconOnly = variant === "icon";
  const Icon = isExporting ? Loader2 : Download;

  return (
    <button
      type="button"
      title={title}
      aria-label={iconOnly ? (isExporting ? busyLabel : label) : undefined}
      aria-busy={isExporting || undefined}
      disabled={disabled || isExporting}
      className={`${BASE} ${s.box} ${iconOnly ? s.square : s.label} ${className}`}
      {...props}
    >
      <Icon
        aria-hidden="true"
        strokeWidth={1.75}
        className={`${s.icon} shrink-0 text-emerald-600 transition-colors group-hover:text-emerald-700 ${isExporting ? "animate-spin" : ""}`}
      />
      {!iconOnly && <span>{isExporting ? busyLabel : label}</span>}
    </button>
  );
};

ExportButton.displayName = "ExportButton";

export { ExportButton };
export default ExportButton;
