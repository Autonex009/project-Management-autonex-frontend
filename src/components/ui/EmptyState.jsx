/* eslint-disable react/prop-types */
import IconTile from "./IconTile";

/** Shown in place of a list, table or panel that has nothing in it. */
export default function EmptyState({ icon, tone = "brand", title, description, action, compact = false, className = "" }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2.5 px-[19px] text-center ${compact ? "py-[26px]" : "py-[45px]"} ${className}`}
    >
      {icon && <IconTile icon={icon} tone={tone} size="lg" soft />}
      <div className="max-w-md">
        {title && <p className="text-[13px] font-semibold text-ink">{title}</p>}
        {description && <p className="mt-0.5 text-[12.5px] text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
