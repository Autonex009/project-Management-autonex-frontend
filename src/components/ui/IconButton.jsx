/* eslint-disable react/prop-types */
import { forwardRef } from "react";

const VARIANTS = {
  outline: "border border-line bg-white text-ink hover:bg-surface-head",
  brand: "border border-line bg-white text-brand hover:bg-indigo-50",
  brandSoft: "border border-brand-line bg-brand-soft text-brand-dark hover:bg-[#DDE1FB]",
  amber: "border border-amber-200 bg-amber-50 text-[#8F5200] hover:bg-amber-100",
  approve: "border border-emerald-200 bg-emerald-100 text-emerald-800 hover:bg-[#CDEBDD]",
  reject: "border border-rose-200 bg-rose-50 text-[#A3142D] hover:bg-[#F9D9DE]",
  approveSolid: "border border-transparent bg-[#0B7D62] text-white hover:bg-[#08664F]",
  rejectSolid: "border border-transparent bg-[#D12F49] text-white hover:bg-[#B01732]",
  ghost: "border border-transparent bg-transparent text-muted hover:bg-surface-head hover:text-ink",
  ghostBrand: "border border-transparent bg-transparent text-brand hover:bg-indigo-50",
};

const SIZES = {
  xs: "h-[24px] w-[24px] rounded-md [&>svg]:h-[13px] [&>svg]:w-[13px]",
  sm: "h-[27px] w-[27px] rounded-control-sm [&>svg]:h-[13px] [&>svg]:w-[13px]",
  md: "h-[30px] w-[30px] rounded-control-sm [&>svg]:h-[14px] [&>svg]:w-[14px]",
  lg: "h-8 w-8 rounded-control-sm [&>svg]:h-[14px] [&>svg]:w-[14px]",
  xl: "h-[37px] w-[37px] rounded-control [&>svg]:h-4 [&>svg]:w-4",
};

/** Square icon-only button. `label` is required: it names the button. */
const IconButton = forwardRef(function IconButton(
  { icon: Icon, label, variant = "outline", size = "lg", className = "", type = "button", children, title, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={title ?? label}
      className={`relative inline-grid shrink-0 cursor-pointer place-items-center transition-[color,background-color,transform] duration-150 active:scale-[0.94] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${
        SIZES[size] || SIZES.lg
      } ${VARIANTS[variant] || VARIANTS.outline} ${className}`}
      {...props}
    >
      {Icon && <Icon strokeWidth={2} aria-hidden="true" />}
      {children}
    </button>
  );
});

export default IconButton;
