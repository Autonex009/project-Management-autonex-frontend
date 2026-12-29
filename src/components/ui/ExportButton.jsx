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
 * size:    "sm" (40px) | "md" (46px) | "lg" (46px, larger label)
 */
const SIZES = {
  sm: { box: "h-10 rounded-control", label: "px-3 gap-2 text-[12.5px]", square: "w-10", icon: "h-[14px] w-[14px]" },
  md: { box: "h-[37px] rounded-control", label: "px-[12px] gap-2 text-[13px]", square: "w-[37px]", icon: "h-4 w-4" },
  lg: { box: "h-[37px] rounded-control", label: "px-[14px] gap-2 text-[13.5px]", square: "w-[37px]", icon: "h-4 w-4" },
};

const BASE =
  "group inline-flex shrink-0 items-center justify-center border border-emerald-200 bg-emerald-100 font-semibold text-emerald-800 " +
  "transition-[color,background-color,border-color,transform] duration-150 ease-out " +
  "hover:bg-[#CDEBDD] active:scale-[0.97] " +
  "cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-emerald-100 disabled:active:scale-100";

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
        strokeWidth={2}
        className={`${s.icon} shrink-0 ${isExporting ? "animate-spin" : ""}`}
      />
      {!iconOnly && <span>{isExporting ? busyLabel : label}</span>}
    </button>
  );
};

ExportButton.displayName = "ExportButton";

export { ExportButton };
export default ExportButton;
