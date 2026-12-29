/* eslint-disable react/prop-types */
import IconTile from "./IconTile";

/**
 * White outlined card with an optional header: icon tile, title, subtitle and
 * actions on the right. `divided` draws a line under the header; `flush` drops
 * the body padding (for tables and lists that run edge to edge).
 */
export default function SectionCard({
  icon,
  tone = "brand",
  title,
  subtitle,
  badge,
  action,
  divided = false,
  flush = false,
  footer,
  className = "",
  bodyClassName = "",
  children,
  ...props
}) {
  const hasHeader = title || action || icon;
  return (
    <section className={`min-w-0 rounded-2xl border border-line bg-white ${className}`} {...props}>
      {hasHeader && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2.5 px-[14px] py-[13px] sm:px-[19px] ${
            divided || flush ? "border-b border-line" : "pb-0"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && <IconTile icon={icon} tone={tone} />}
            <div className="min-w-0 leading-[1.35]">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[14px] font-semibold text-ink">{title}</h2>
                {badge}
              </div>
              {subtitle && <p className="text-[12.5px] text-muted">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
        </div>
      )}
      <div className={`${flush ? "" : "p-[14px] sm:px-[19px] sm:pb-[15px]"} ${bodyClassName}`}>{children}</div>
      {footer && (
        <div className="rounded-b-2xl border-t border-line bg-surface px-[14px] py-2 text-[11.5px] text-muted sm:px-[19px]">
          {footer}
        </div>
      )}
    </section>
  );
}
