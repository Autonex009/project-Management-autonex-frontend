/* eslint-disable react/prop-types */
import { toneOf } from "./tones";

const SIZES = {
  sm: "px-1.5 py-px text-[11px]",
  md: "px-[9px] py-[3px] text-[11.5px]",
  lg: "px-[9px] py-1 text-[12.5px]",
};

/**
 * Status pill, or a squarer tag with `shape="tag"`.
 *   <Badge tone="amber" icon={Clock}>Pending</Badge>
 *   <Badge tone="brand" shape="tag">VIGIL</Badge>
 *   <Badge tone="amber" dot>Pending review</Badge>
 *   <Badge tone="red" solid>Emergency</Badge>
 */
export default function Badge({
  tone = "neutral",
  shape = "pill",
  size = "md",
  icon: Icon,
  dot = false,
  solid = false,
  className = "",
  children,
  ...props
}) {
  const t = toneOf(tone);
  return (
    <span
      className={`inline-flex max-w-full items-center gap-[5px] whitespace-nowrap border font-semibold leading-[1.45] ${
        shape === "tag" ? "rounded-md" : "rounded-full"
      } ${SIZES[size] || SIZES.md} ${solid ? `border-transparent ${t.solid}` : t.soft} ${className}`}
      {...props}
    >
      {dot && <i className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.dot}`} />}
      {Icon && <Icon className="h-[13px] w-[13px] shrink-0" strokeWidth={2} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Small grey "+2" counter that follows a truncated list. */
export function MoreCount({ children, className = "", ...props }) {
  return (
    <span
      className={`shrink-0 rounded-md border border-line bg-surface-head px-1.5 py-px text-[11px] font-semibold text-ink ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
