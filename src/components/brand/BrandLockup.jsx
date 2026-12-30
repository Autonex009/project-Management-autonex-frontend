/* eslint-disable react/prop-types */
import Logo, { Wordmark } from "../ui/Logo";

const BrandLockup = ({
  subtitle = "Resource Planning System",
  tone = "dark",
  compact = false,
  collapsed = false,
}) => (
  <div className={`inline-flex items-center ${compact ? "gap-3" : "gap-4"}`}>
    <Logo size={compact ? 44 : 56} />
    {!collapsed && (
      <div className={`min-w-0 ${tone === "dark" ? "text-white" : "text-ink"}`}>
        <Wordmark className={compact ? "h-[15px]" : "h-5"} />
        <p className={`mt-1.5 truncate text-xs ${tone === "dark" ? "text-slate-300" : "text-muted"}`}>{subtitle}</p>
      </div>
    )}
  </div>
);

export default BrandLockup;
