/* eslint-disable react/prop-types */
import { CardHead, DashCard, Glyph, MiniStat, Pill, RowTile, SmallButton, Stars } from "./dashParts";

const ROW_LINE = "border-b border-[#DCE0EC] last:border-b-0";

const ATTENTION = {
  assessment: { icon: "alert", tone: "red" },
  onboarding: { icon: "cap", tone: "brand" },
  wfh: { icon: "home", tone: "violet" },
};

export function AttentionCard({ items, className, style }) {
  return (
    <DashCard tone="amber" className={`gap-[6.4px] ${className}`} style={style}>
      <CardHead icon="bolt" tone="amber" title="Needs your attention">
        <Pill tone={items.length ? "amber" : "green"}>{items.length ? `${items.length} open` : "All done"}</Pill>
      </CardHead>
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center">
          <RowTile icon="checkCircle" tone="green" />
          <div className="leading-[1.45]">
            <strong className="block text-[12.8px] font-semibold">You are all caught up</strong>
            <span className="text-[12px] text-muted">Nothing needs your attention right now.</span>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`group flex flex-1 items-center gap-3 py-[10.4px] text-left ${ROW_LINE}`}
            >
              <RowTile {...ATTENTION[item.kind]} />
              <span className="min-w-0 flex-1 leading-[1.45]">
                <strong className="block text-[12.8px] font-semibold sm:truncate" title={item.title}>
                  {item.title}
                </strong>
                <span className="block text-[12px] text-muted">{item.subtitle}</span>
              </span>
              <span className="flex h-8 shrink-0 items-center gap-[5.6px] rounded-control-sm border border-line bg-white px-[11px] text-[12px] font-semibold text-brand-dark transition-colors group-hover:bg-surface-head">
                {item.actionLabel}
                <Glyph name="next" size={12} />
              </span>
            </button>
          ))}
        </div>
      )}
    </DashCard>
  );
}

const LEAVE_COLOR = { brand: "#2733C2", amber: "#8F5200", violet: "#5230B0" };

/** One block per day, filled from the left; a half day fills half a block. */
export function DayBlocks({ left, total, tone }) {
  const count = Math.min(Math.ceil(Number(total) || 0), 15);
  const color = LEAVE_COLOR[tone];
  const gap = count > 5 ? 2.4 : 4.8;
  const width = Math.min(24, (111 - gap * (count - 1)) / count);
  return (
    <span aria-hidden="true" className="hidden min-[420px]:flex" style={{ gap }}>
      {Array.from({ length: count }, (_, i) => {
        const fill = Math.round(Math.min(Math.max((Number(left) || 0) - i, 0), 1) * 100);
        return (
          <i
            key={i}
            style={{
              width,
              height: 30.4,
              border: `${count > 5 ? 1 : 1.6}px solid ${color}`,
              borderRadius: count > 5 ? 3 : 6.4,
              background: `linear-gradient(to top, ${color} ${fill}%, #fff ${fill}%)`,
            }}
          />
        );
      })}
    </span>
  );
}

/** rows: [{ key, label, icon, tone, left, total, onClick }] */
export function LeaveLeftCard({ rows, onSeeDetails, className, style }) {
  return (
    <DashCard tone="green" className={`gap-[6.4px] ${className}`} style={style}>
      <CardHead icon="cal" tone="green" title="Leave left">
        <SmallButton icon="eye" onClick={onSeeDetails}>
          See details
        </SmallButton>
      </CardHead>
      <div className="flex flex-1 flex-col">
        {rows.map((row) => (
          <button
            key={row.key}
            type="button"
            onClick={row.onClick}
            aria-label={`See ${row.label.toLowerCase()} details, ${row.left} of ${row.total} left`}
            className={`group flex flex-1 items-center gap-[11.2px] py-[8.8px] text-left ${ROW_LINE}`}
          >
            <RowTile icon={row.icon} tone={row.tone} size={33.6} glyph={16.8} />
            <span className="min-w-0 flex-1 text-[12.8px] font-semibold">{row.label}</span>
            <DayBlocks left={row.left} total={row.total} tone={row.tone} />
            <span className="min-w-[69px] whitespace-nowrap text-right">
              <strong className="text-[20.8px] font-bold tracking-[-.03em]">{row.left}</strong>{" "}
              <span className="text-[12px] text-muted">of {row.total}</span>
            </span>
            <Glyph name="next" size={13.6} className="text-brand-dark transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>
    </DashCard>
  );
}

/** ranks: [{ label, value }] */
export function RatingCard({ rating, ranks, className, style }) {
  return (
    <DashCard tone="amber" className={`gap-[12.8px] ${className}`} style={style}>
      <CardHead icon="star" tone="amber" title="Monthly rating" subtitle="From your project manager" />
      <div className="flex flex-1 items-center gap-[17.6px]">
        <strong className="text-[54.4px] font-bold leading-none tracking-[-.05em]">{rating || "–"}</strong>
        <div className="flex flex-col gap-[7.2px]">
          <Stars rating={rating} />
          <span className="text-[12.8px] text-muted">{rating ? "out of 5" : "Not rated yet"}</span>
        </div>
      </div>
      <div className="flex gap-[7.2px]">
        {ranks.map((r) => (
          <MiniStat key={r.label} label={r.label} value={r.value} className="text-[12px] font-semibold" />
        ))}
      </div>
    </DashCard>
  );
}

export function HoursCard({ month, monthLabel, total, stats, activeDays, className, style }) {
  const delta = stats.deltaPct;
  return (
    <DashCard tone="blue" className={`gap-[12.8px] ${className}`} style={style}>
      <CardHead icon="clock" tone="blue" title="Working hours" subtitle={monthLabel} />
      <div className="flex flex-1 flex-col justify-center gap-[10.4px]">
        <div className="flex flex-wrap items-baseline gap-x-[9.6px]">
          <strong className="text-[35.2px] font-bold leading-none tracking-[-.04em]">{total}h</strong>
          <span className="text-[12.8px] text-muted">
            {total > 0 ? "logged this month" : "No hours logged yet this month"}
          </span>
        </div>
        <div>
          <div className="flex h-2 gap-[3.2px]">
            {Array.from({ length: month.daysInMonth }, (_, i) => i + 1).map((day) => (
              <i
                key={day}
                title={`${day} ${month.monthShort}${activeDays.has(day) ? ", hours logged" : ""}`}
                className={`h-2 flex-1 rounded-full ${
                  day === month.todayDay ? "bg-brand" : activeDays.has(day) ? "bg-[#0B7D62]" : "bg-line-soft"
                }`}
              />
            ))}
          </div>
          <div className="mt-[5.6px] flex justify-between text-[11.2px] text-muted">
            <span>1 {month.monthShort}</span>
            <span className="font-bold text-brand-dark">Today, {month.todayDay}</span>
          </div>
        </div>
      </div>
      <div className="flex gap-[7.2px]">
        <MiniStat label="Daily average" value={`${stats.avgHours}h`} className="text-[14.4px] font-bold" />
        <MiniStat label="Active days" value={stats.activeDays} className="text-[14.4px] font-bold" />
        <MiniStat
          label="Against team"
          value={`${delta >= 0 ? "+" : ""}${delta}%`}
          className={`text-[14.4px] font-bold ${delta > 0 ? "text-[#075A44]" : delta < 0 ? "text-[#A3142D]" : ""}`}
        />
      </div>
    </DashCard>
  );
}
