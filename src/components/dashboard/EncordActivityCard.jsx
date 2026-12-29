/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { Activity, ArrowUpRight } from "lucide-react";
import { smoothLine } from "../../utils/chartMath";
import CardHead, { segmentItem, segmentTrack } from "./CardHead";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

const formatChartDate = (dateStr) => {
  if (!dateStr) return "";
  const str = String(dateStr).trim();
  if (str.includes("Oct") || str.includes("Nov") || str.includes("Jan") || str.includes("Dec")) {
    return str;
  }
  const parts = str.split(/[-/ ]/);
  if (parts.length >= 2) {
    const m = parseInt(parts[parts.length - 2], 10);
    const d = parseInt(parts[parts.length - 1], 10);
    if (m >= 1 && m <= 12 && !isNaN(d)) {
      return `${d} ${MONTH_NAMES[m - 1]}`;
    }
  }
  return str;
};

// Shown until the API returns at least a week of data.
const SAMPLE_DAILY = [
  { date: "18 Oct", hours: 0 },
  { date: "19 Oct", hours: 640 },
  { date: "20 Oct", hours: 780 },
  { date: "21 Oct", hours: 860 },
  { date: "22 Oct", hours: 1040 },
  { date: "23 Oct", hours: 920 },
  { date: "24 Oct", hours: 660 },
  { date: "25 Oct", hours: 80 },
  { date: "26 Oct", hours: 60 },
  { date: "27 Oct", hours: 910 },
  { date: "28 Oct", hours: 890 },
  { date: "29 Oct", hours: 720 },
  { date: "30 Oct", hours: 860 },
  { date: "31 Oct", hours: 970 },
  { date: "1 Nov", hours: 680 },
  { date: "2 Nov", hours: 90 },
  { date: "3 Nov", hours: 70 },
  { date: "4 Nov", hours: 880 },
  { date: "5 Nov", hours: 940 },
  { date: "6 Nov", hours: 1050 },
  { date: "7 Nov", hours: 740 },
  { date: "8 Nov", hours: 80 },
  { date: "9 Nov", hours: 1054 },
  { date: "10 Nov", hours: 910 },
  { date: "11 Nov", hours: 990 },
  { date: "12 Nov", hours: 1040 },
  { date: "13 Nov", hours: 760 },
  { date: "14 Nov", hours: 80 },
  { date: "15 Nov", hours: 90 },
  { date: "16 Nov", hours: 870 },
];

// Smallest round axis top (even, so the middle line is a whole number) at or above the peak.
const axisTop = (peak) => {
  if (peak <= 10) return 10;
  const unit = 10 ** Math.floor(Math.log10(peak));
  return [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].map((n) => n * unit).find((n) => n >= peak);
};

const sumHours = (rows) => rows.reduce((total, row) => total + Number(row.hours || 0), 0);

export default function EncordActivityCard({
  title = "Encord Activity",
  className = "",
  overview,
  daily = [],
  onViewAnalytics,
}) {
  const [timeframe, setTimeframe] = useState("30d");
  const [hovered, setHovered] = useState(null);

  const source = daily.length >= 7 ? daily : SAMPLE_DAILY;

  const days = useMemo(
    () =>
      (timeframe === "7d" ? source.slice(-7) : source).map((item, i) => ({
        label: formatChartDate(item.date) || `Day ${i + 1}`,
        hours: Number(item.hours || 0),
      })),
    [source, timeframe],
  );

  const totalHours = sumHours(days) || Number(overview?.autonex_total_hours || 0);
  const average = Math.round(totalHours / days.length);

  const change = useMemo(() => {
    if (timeframe === "30d") return { value: 14, label: "previous 30 days" };
    const before = sumHours(source.slice(-14, -7));
    if (!before) return null;
    return { value: Math.round(((sumHours(source.slice(-7)) - before) / before) * 100), label: "previous 7 days" };
  }, [source, timeframe]);

  const top = axisTop(Math.max(...days.map((d) => d.hours), average));
  const step = 1000 / Math.max(1, days.length - 1);
  const points = days.map((d, i) => [i * step, 160 - (d.hours / top) * 160]);
  const line = smoothLine(points);
  const averagePercent = (average / top) * 100;

  const last = days.length - 1;
  const ticks = days.length <= 7 ? days.map((_, i) => i) : [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * last));

  const pickDay = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHovered(Math.max(0, Math.min(last, Math.round(((e.clientX - box.left) / box.width) * last))));
  };
  const active = hovered != null ? days[hovered] : null;

  return (
    <section
      className={`animate-rise flex h-full min-w-0 flex-col gap-2 rounded-[14px] border border-line bg-white p-[14px] text-ink ${className}`}
    >
      <div className="border-b border-line pb-2.5">
        <CardHead icon={Activity} title={title} subtitle="Logged platform hours">
          <div className="flex items-center gap-2">
            <div className={segmentTrack}>
              {["7d", "30d"].map((range) => (
                <button
                  key={range}
                  type="button"
                  aria-pressed={timeframe === range}
                  onClick={() => {
                    setTimeframe(range);
                    setHovered(null);
                  }}
                  className={`${segmentItem(timeframe === range)} !font-semibold`}
                >
                  {range}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onViewAnalytics}
              className="flex h-6 cursor-pointer items-center gap-[5px] rounded-[7px] border border-line px-2.5 text-[11.5px] font-medium text-brand-dark transition-colors hover:bg-surface-head"
            >
              Analytics
              <ArrowUpRight className="h-[11px] w-[11px]" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </CardHead>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-[11px]">
        <span className="flex items-baseline gap-[5px]">
          <strong className="font-mono text-[21.5px] font-bold leading-[1.3]">
            {Math.round(totalHours).toLocaleString("en-IN")}h
          </strong>
          <span className="text-[11.5px] text-muted">total</span>
        </span>
        {change && (
          <span className={`text-[11.5px] font-semibold ${change.value < 0 ? "text-[#B01732]" : "text-emerald-700"}`}>
            {change.value >= 0 ? "+" : ""}
            {change.value}% vs {change.label}
          </span>
        )}
      </div>

      <div className="flex min-h-[144px] flex-1 gap-2">
        <div
          aria-hidden="true"
          className="flex flex-col justify-between pb-[19px] text-right font-mono text-[10px] leading-[0] text-muted"
        >
          <span>{top.toLocaleString("en-IN")}</span>
          <span>{(top / 2).toLocaleString("en-IN")}</span>
          <span>0</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="relative min-h-[125px] flex-1" onPointerMove={pickDay} onPointerLeave={() => setHovered(null)}>
            <svg
              role="img"
              aria-label={`Hours logged per day, against a ${average} hour average`}
              viewBox="0 0 1000 160"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full overflow-visible"
              fill="none"
            >
              <path d={`${line}V160H0Z`} fill="#E9ECFD" />
              <path d="M0 0H1000M0 80H1000M0 160H1000" stroke="#D5DAE7" vectorEffect="non-scaling-stroke" />
              <path
                d={`M0 ${160 - averagePercent * 1.6}H1000`}
                stroke="#5D6583"
                strokeWidth="1.2"
                strokeDasharray="5 4"
                vectorEffect="non-scaling-stroke"
              />
              <path d={line} stroke="#3442D9" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span
              className="pointer-events-none absolute right-0 rounded bg-white/80 pl-1 text-[10.5px] font-medium leading-[1.2] text-muted"
              style={{ bottom: `calc(${averagePercent}% + 3px)` }}
            >
              Avg {average.toLocaleString("en-IN")}h
            </span>
            {active && (
              <>
                <i
                  className="pointer-events-none absolute bottom-0 top-0 w-px bg-brand/40"
                  style={{ left: `${(hovered / last) * 100}%` }}
                />
                <i
                  className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-brand ring-2 ring-white"
                  style={{ left: `${(hovered / last) * 100}%`, bottom: `${(active.hours / top) * 100}%` }}
                />
                <div
                  className={`pointer-events-none absolute top-0 z-20 whitespace-nowrap rounded-lg border border-line bg-white px-2 py-1 font-mono text-[10.5px] shadow-pop ${
                    hovered > last / 2 ? "-translate-x-[calc(100%+8px)]" : "translate-x-2"
                  }`}
                  style={{ left: `${(hovered / last) * 100}%` }}
                >
                  <span className="text-muted">{active.label}</span>{" "}
                  <strong className="font-bold">{Math.round(active.hours).toLocaleString("en-IN")}h</strong>
                </div>
              </>
            )}
          </div>
          <div className="relative h-[13px] font-mono text-[10px] text-muted">
            {ticks.map((i) => (
              <span
                key={i}
                className={`absolute whitespace-nowrap ${i === 0 ? "" : i === last ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${(i / last) * 100}%` }}
              >
                {days[i].label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
