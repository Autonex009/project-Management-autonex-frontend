import IconTile from "./IconTile";

// Shared card design system (extracted from Dashboard.jsx so the analytics
// pages and both dashboards reuse the same primitives).

export const CardSkeleton = () => (
  <div className="p-5 animate-pulse">
    <div className="h-4 bg-slate-200 rounded w-1/3 mb-4"></div>
    <div className="h-8 bg-slate-200 rounded w-1/2 mb-2"></div>
    <div className="h-3 bg-slate-100 rounded w-2/3"></div>
  </div>
);

export const Card = ({
  children,
  className = "",
  loading = false,
  onClick,
}) => (
  <div
    onClick={onClick}
    className={`bg-white rounded-2xl border border-line ${onClick ? "cursor-pointer" : ""} ${className}`}
  >
    {loading ? <CardSkeleton /> : children}
  </div>
);

export const CardHeader = ({ title, subtitle, action, badge }) => (
  <div className="flex flex-wrap items-center justify-between gap-2.5 px-[19px] pt-[14px]">
    <div>
      <div className="flex items-center gap-2">
        <h3 className="text-[14px] font-semibold text-ink">{title}</h3>
        {badge && (
          <span className="px-[9px] py-[3px] text-[11.5px] font-semibold border border-brand-line bg-brand-soft text-brand-dark rounded-full">
            {badge}
          </span>
        )}
      </div>
      {subtitle && <p className="text-[12.5px] text-muted">{subtitle}</p>}
    </div>
    {action && (
      <div className="text-muted hover:text-ink transition-colors cursor-pointer">
        {action}
      </div>
    )}
  </div>
);

export const CardContent = ({ children, className = "" }) => (
  <div className={`px-[19px] py-[14px] ${className}`}>{children}</div>
);

export const CardFooter = ({ children }) => (
  <div className="rounded-b-2xl px-[19px] py-2 border-t border-line bg-surface text-[11.5px] text-muted">
    {children}
  </div>
);

// KPI tile
export const MetricCard = ({
  title,
  value,
  subtitle,
  trend,
  trendPositive,
  icon: Icon,
  loading,
  onClick,
}) => (
  <Card loading={loading} onClick={onClick}>
    <CardContent>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-[13.5px] font-semibold text-ink">{title}</p>
          <div className="flex items-baseline gap-2 mt-1.5">
            <span className="text-kpi text-ink">
              {value}
            </span>
            {trend && (
              <span
                className={`text-sm font-semibold ${trendPositive ? "text-emerald-600 " : "text-red-500 "}`}
              >
                {trend}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[12.5px] text-muted">{subtitle}</p>
          )}
        </div>
        {Icon && (
          <IconTile icon={Icon} />
        )}
      </div>
    </CardContent>
  </Card>
);

export default Card;
