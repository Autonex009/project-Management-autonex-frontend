/* eslint-disable react/prop-types */
/** The 34 by 20 switch on its own. Use inside a labelled control. */
export function Switch({ on, className = "" }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-4 w-[27px] shrink-0 rounded-[8px] p-0.5 transition-colors ${on ? "bg-brand" : "bg-[#A9B0C6]"} ${className}`}
    >
      <i className={`h-[12px] w-[12px] rounded-full bg-white transition-transform ${on ? "translate-x-[11px]" : ""}`} />
    </span>
  );
}

/** Boxed setting that turns on and off, with an icon, a label and a switch. */
export default function Toggle({ on = false, onChange, icon: Icon, children, disabled = false, className = "" }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={() => onChange?.(!on)}
      className={`inline-flex h-[37px] items-center gap-2 whitespace-nowrap rounded-control border px-[12px] text-[12.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
        on ? "border-brand-line bg-brand-soft text-brand-dark" : "border-line bg-white text-muted"
      } ${className}`}
    >
      {Icon && <Icon className="h-[14px] w-[14px] shrink-0" strokeWidth={2} aria-hidden="true" />}
      {children}
      <Switch on={on} />
    </button>
  );
}
