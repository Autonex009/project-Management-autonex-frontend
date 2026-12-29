/* eslint-disable react/prop-types */
const HEIGHTS = { sm: "h-[24px] px-2.5 text-[11.5px]", md: "h-[29px] px-[11px] text-[12.5px]", lg: "h-[30px] px-[11px] text-[12.5px]" };

/**
 * Segmented control.
 *   variant "soft"  grey track, white current option (views, filters)
 *   variant "solid" white track, blue current option (date ranges)
 *
 * Item: { key, label, icon, count, badge, disabled } or a plain string.
 */
export default function Segmented({
  items = [],
  value,
  onChange,
  variant = "soft",
  size = "lg",
  full = false,
  accent = false, // current option in blue text (soft variant)
  className = "",
  label,
}) {
  const solid = variant === "solid";
  return (
    <div
      role="group"
      aria-label={label}
      className={`${full ? "flex w-full" : "inline-flex max-w-full"} seg flex-wrap ${
        solid ? "bg-white" : "bg-surface-track"
      } ${className}`}
    >
      {items.filter(Boolean).map((raw) => {
        const item = typeof raw === "string" ? { key: raw, label: raw } : raw;
        const active = item.key === value;
        const Icon = item.icon;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            disabled={item.disabled}
            onClick={() => onChange?.(item.key)}
            className={`flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              full ? "flex-1" : ""
            } ${HEIGHTS[size] || HEIGHTS.lg} ${
              active
                ? solid
                  ? "bg-brand text-white"
                  : `bg-white ${accent ? "text-brand-dark" : "text-ink"}`
                : "text-muted hover:text-ink"
            }`}
          >
            {Icon && <Icon className="h-[13px] w-[13px] shrink-0" strokeWidth={2} aria-hidden="true" />}
            {item.label}
            {item.count != null && (
              <span className={`font-bold ${active && !solid ? "text-brand-dark" : ""}`}>{item.count}</span>
            )}
            {item.badge}
          </button>
        );
      })}
    </div>
  );
}
