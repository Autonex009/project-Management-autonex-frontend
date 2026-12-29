/* eslint-disable react/prop-types */
import React from "react";
import Spinner from "./LoadingSpinner";

const Button = ({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  loadingText = "Loading...",
  spinnerSize = "sm",
  spinnerColor = "white",
  className = "",
  type = "button",
  disabled,
  ...props
}) => {
  const base =
    "inline-flex items-center justify-center whitespace-nowrap font-semibold transition-[color,background-color,border-color,transform] duration-150 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.97] disabled:active:scale-100 ";

  const sizes = {
    sm: "min-h-[29px] px-3 text-[11.5px] rounded-control-sm gap-[5px]",
    md: "min-h-[34px] px-4 text-[12.5px] rounded-control gap-2",
    lg: "min-h-[36px] px-[14px] text-[13.5px] rounded-control gap-[7px]",
    icon: "h-8 w-8 rounded-control-sm",
  };

  const variants = {
    primary:
      "border border-brand bg-brand text-white hover:border-brand-dark hover:bg-brand-dark",
    secondary:
      "bg-white text-ink border border-line hover:bg-surface-head",
    danger:
      "border border-[#D12F49] bg-[#D12F49] text-white hover:border-[#B01732] hover:bg-[#B01732]",
    success:
      "border border-[#0B7D62] bg-[#0B7D62] text-white hover:border-[#08664F] hover:bg-[#08664F]",
    warning:
      "border border-[#C46A00] bg-[#C46A00] text-white hover:border-[#8F5200] hover:bg-[#8F5200]",
    blue: "border border-brand bg-brand text-white hover:border-brand-dark hover:bg-brand-dark",
    ghost: "text-muted hover:bg-surface-head hover:text-ink",
    cancel: "bg-white text-ink border border-line hover:bg-surface-head",
    outline:
      "bg-white text-ink border border-line hover:bg-surface-head",
    link: "min-h-0 h-auto w-auto px-0 text-brand-dark underline-offset-[3px] hover:underline",
  };

  return (
    <button
      type={type}
      className={`${base} ${sizes[size] || sizes.md} ${variants[variant] || variants.primary} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Spinner size={spinnerSize} color={spinnerColor} text={loadingText} />
      ) : (
        children
      )}
    </button>
  );
};

Button.displayName = "Button";

export { Button };
export default Button;
