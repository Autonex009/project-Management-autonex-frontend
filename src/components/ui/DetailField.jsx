/* eslint-disable react/prop-types */
/** Small grey label over a bold value, for the details under an opened table row. */
export default function DetailField({ label, icon: Icon, className = "", children }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className="text-[11.2px] text-muted">{label}</span>
      <div className="flex min-w-0 items-center gap-[7px] text-[12.8px] font-semibold text-ink">
        {Icon && <Icon className="h-[14px] w-[14px] shrink-0 text-brand" strokeWidth={2} aria-hidden="true" />}
        {children}
      </div>
    </div>
  );
}
