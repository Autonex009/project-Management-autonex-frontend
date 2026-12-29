/* eslint-disable react/prop-types */
/**
 * Page-level underline tabs.
 *
 *   <Tabs
 *     items={[{ key: "active", label: "Active team", count: 371 }, ...]}
 *     value={tab}
 *     onChange={setTab}
 *     right={<Badge>...</Badge>}
 *   />
 *
 * Item: { key, label, icon, count, badge, disabled }. `count` shows a number in
 * a small pill (solid on the current tab); `badge` takes any node. `softCounts`
 * fills the other tabs' pills grey instead of outlining them.
 */
export default function Tabs({ items = [], value, onChange, right = null, className = "", label = "Views", softCounts = false }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-2.5 border-b border-line ${className}`}>
      <div role="tablist" aria-label={label} className="flex min-w-0 flex-wrap self-end">
        {items.filter(Boolean).map((item) => {
          const active = item.key === value;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={item.disabled}
              onClick={() => onChange?.(item.key)}
              className={`-mb-px flex h-[38px] items-center gap-2 border-b-[3px] px-[13px] text-[13.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 ${
                active
                  ? "border-brand text-brand-dark"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {Icon && <Icon className="h-[14px] w-[14px] shrink-0" strokeWidth={2} aria-hidden="true" />}
              <span className="whitespace-nowrap">{item.label}</span>
              {item.count != null && (
                <span
                  className={`rounded-xl px-[7px] py-px text-[11px] font-semibold ${
                    active
                      ? "border border-brand bg-brand text-white"
                      : softCounts
                        ? "border border-[#E6E9F2] bg-[#E6E9F2] text-ink"
                        : "border border-line bg-white text-ink"
                  }`}
                >
                  {item.count}
                </span>
              )}
              {item.badge}
            </button>
          );
        })}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2 py-[5px]">{right}</div>}
    </div>
  );
}
