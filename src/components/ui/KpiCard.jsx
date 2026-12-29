/* eslint-disable react/prop-types */
import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import IconTile from "./IconTile";
import { toneOf } from "./tones";

// ── Count-up ─────────────────────────────────────────────────────────────────
// The big figure counts up once, the first time a real value arrives. The final
// text is what React renders, so screen readers and reduced motion get the value
// directly and a failed animation still leaves the right number on screen.
export function useCountUp(value) {
  const ref = useRef(null);
  const played = useRef(false);

  useEffect(() => {
    const el = ref.current;
    const text = String(value ?? "");
    const match = text.match(/\d[\d,]*(\.\d+)?/);
    if (!el || !match || played.current) return undefined;
    const target = parseFloat(match[0].replace(/,/g, ""));
    if (!target || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;

    played.current = true;
    const decimals = (match[1] || "").length ? match[1].length - 1 : 0;
    const grouped = match[0].includes(",");
    const node = el.firstChild;
    if (!node || node.nodeType !== 3) return undefined;

    const start = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 700);
      const current = target * (1 - (1 - t) ** 3);
      const shown =
        t === 1
          ? match[0]
          : grouped
            ? current.toLocaleString("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
            : current.toFixed(decimals);
      node.nodeValue = text.replace(match[0], shown);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      node.nodeValue = text;
    };
  }, [value]);

  return ref;
}

const Bone = ({ className = "" }) => <span className={`animate-shimmer block rounded-md ${className}`} />;

/**
 * KPI card: icon tile, title, a big figure with its unit, a line of context,
 * a small visual on the right and a tinted footer.
 *
 *   <KpiCard icon={Users2} tone="brand" title="Total employees"
 *     value={371} unit="on roster" sub="active team" onClick={openAll}
 *     visual={<KpiRows rows={[{ label: "Active", value: 344, tone: "green" }]} />}
 *     footer={<><b className="text-emerald-700">93%</b> of the team is active</>} />
 *
 * Lay cards out with <KpiGrid>. The arrow only shows when the card is clickable.
 */
export default function KpiCard({
  icon,
  tone = "brand",
  title,
  value,
  unit,
  sub,
  visual,
  footer,
  onClick,
  active = false,
  loading = false,
  danger = false,
  titleHint,
  className = "",
}) {
  const numberRef = useCountUp(loading ? null : value);

  const interactive = onClick
    ? {
        role: "button",
        tabIndex: 0,
        onClick,
        onKeyDown: (e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick(e);
          }
        },
      }
    : {};

  return (
    <div
      {...interactive}
      title={titleHint}
      className={`animate-rise flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-white text-ink ${
        active ? "border-brand ring-1 ring-brand" : "border-line"
      } ${onClick ? "cursor-pointer" : ""} ${className}`}
    >
      <div className="flex flex-1 flex-col gap-2 px-[14px] py-[12px]">
        <div className="flex items-center gap-[9px]">
          <IconTile icon={icon} tone={tone} />
          <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{title}</span>
          {onClick && <ArrowUpRight className="h-[14px] w-[14px] shrink-0 text-muted" strokeWidth={2} aria-hidden="true" />}
        </div>
        <div className="flex min-h-[67px] items-center justify-between gap-[9px]">
          <div className="flex min-w-min flex-col gap-0.5">
            {loading ? (
              <>
                <Bone className="h-[29px] w-[62px]" />
                <Bone className="mt-[5px] h-[13px] w-[72px]" />
              </>
            ) : (
              <>
                <div className={`flex items-baseline gap-x-[6px] whitespace-nowrap ${String(unit ?? "").length > 2 ? "flex-wrap" : ""}`}>
                  <strong ref={numberRef} key={String(value)} className={`text-[30px] font-bold leading-[1.15] tracking-[-0.02em] ${danger ? "text-[#B01732]" : "text-ink"}`}>
                    {String(value ?? "0")}
                  </strong>
                  {unit && <span className="text-[13px] text-muted">{unit}</span>}
                </div>
                {sub && <span className="text-[12.5px] text-muted">{sub}</span>}
              </>
            )}
          </div>
          {!loading && visual}
        </div>
      </div>
      {footer != null && (
        <div className="flex flex-wrap gap-x-[9px] gap-y-0.5 border-t border-line bg-surface px-[14px] py-2 text-[11.5px] text-muted">
          {loading ? <Bone className="h-[13px] w-[102px]" /> : footer}
        </div>
      )}
    </div>
  );
}

/** Responsive row of KPI cards. */
export function KpiGrid({ children, className = "" }) {
  return (
    <div
      className={`grid gap-[11px] [grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))] [&>*:nth-child(2)]:[animation-delay:60ms] [&>*:nth-child(3)]:[animation-delay:120ms] [&>*:nth-child(4)]:[animation-delay:180ms] ${className}`}
    >
      {children}
    </div>
  );
}

// ── Visuals for the right side of a card ─────────────────────────────────────

// Ring around a row or tile whose filter is on.
const picked = (on) => (on ? "ring-1 ring-inset ring-brand" : "");

const stopAnd = (fn) => (fn ? (e) => { e.stopPropagation(); fn(e); } : undefined);

/** Tinted rows with a dot, a label and a number. Two or three fit. */
export function KpiRows({ rows = [] }) {
  const roomy = rows.length <= 2;
  return (
    <div className={`flex w-[138px] min-w-[112px] shrink-[99] flex-col ${roomy ? "gap-[5px]" : "gap-1"}`}>
      {rows.filter(Boolean).map((r) => {
        const t = toneOf(r.tone);
        const Tag = r.onClick ? "button" : "div";
        return (
          <Tag
            key={r.label}
            type={r.onClick ? "button" : undefined}
            onClick={stopAnd(r.onClick)}
            aria-pressed={r.onClick ? !!r.active : undefined}
            className={`flex items-center gap-1.5 rounded-[6px] px-2 text-left text-[11.5px] ${roomy ? "py-[6px]" : "py-[3px] leading-[15px]"} ${t.tint} ${picked(r.active)} ${
              r.onClick ? "cursor-pointer hover:brightness-[0.97]" : ""
            }`}
          >
            <i className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.dot}`} />
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <strong className={`font-bold ${roomy ? "text-[13.5px] leading-[1.2]" : ""}`}>{r.value}</strong>
          </Tag>
        );
      })}
    </div>
  );
}

/** Outlined, tinted tiles: icon, number, label. Two fit. */
export function KpiTiles({ tiles = [], minWidth = 69 }) {
  return (
    <div className="flex shrink-0 gap-1.5">
      {tiles.filter(Boolean).map((tile) => {
        const t = toneOf(tile.tone);
        const Icon = tile.icon;
        const Tag = tile.onClick ? "button" : "div";
        return (
          <Tag
            key={tile.label}
            type={tile.onClick ? "button" : undefined}
            onClick={stopAnd(tile.onClick)}
            aria-pressed={tile.onClick ? !!tile.active : undefined}
            style={{ minWidth }}
            className={`flex flex-col gap-0.5 rounded-[9px] border px-[9px] py-1.5 text-left leading-[1.2] ${t.soft.split(" ").filter((c) => c.startsWith("border")).join(" ")} ${t.tint} ${picked(tile.active)} ${tile.onClick ? "cursor-pointer hover:brightness-[0.97]" : ""}`}
          >
            {Icon && <Icon className={`h-[14px] w-[14px] ${t.text}`} strokeWidth={2} aria-hidden="true" />}
            <strong className={`text-[16px] font-bold ${t.text}`}>{tile.value}</strong>
            <span className="whitespace-nowrap text-[11px]">{tile.label}</span>
          </Tag>
        );
      })}
    </div>
  );
}

/** Round icons over a number and label. Three or four fit. */
export function KpiFaces({ items = [] }) {
  return (
    <div className={`flex shrink-0 ${items.length > 3 ? "gap-1.5" : "gap-[9px]"}`}>
      {items.filter(Boolean).map((item) => {
        const t = toneOf(item.tone);
        const Icon = item.icon;
        const Tag = item.onClick ? "button" : "div";
        return (
          <Tag
            key={item.label}
            type={item.onClick ? "button" : undefined}
            onClick={stopAnd(item.onClick)}
            aria-pressed={item.onClick ? !!item.active : undefined}
            className={`group/face flex flex-col items-center leading-[1.2] ${item.onClick ? "cursor-pointer" : ""}`}
          >
            <span className={`mb-1 grid h-[30px] w-[30px] place-items-center rounded-full border ${t.soft} ${item.active ? "ring-2 ring-brand" : ""} ${item.onClick ? "group-hover/face:brightness-[0.97]" : ""}`}>
              {Icon && <Icon className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />}
            </span>
            <strong className="text-[13.5px] font-bold">{item.value}</strong>
            <span className="whitespace-nowrap text-[11px] text-muted">{item.label}</span>
          </Tag>
        );
      })}
    </div>
  );
}

/** Dot matrix that fills to `value` of `total` (scaled to at most `max` dots), from the last dot with `fromEnd`. */
export function KpiDots({ value = 0, total = 0, tone = "amber", columns = 13, max = 65, fromEnd = false, label }) {
  if (!total) return null;
  const count = Math.min(max, total);
  const filled = total > count ? Math.round((value / total) * count) : Math.min(value, count);
  const { hex } = toneOf(tone);
  return (
    <div
      role="img"
      aria-label={label || `${value} of ${total}`}
      className="grid shrink-0 gap-[3px]"
      style={{ gridTemplateColumns: `repeat(${Math.min(columns, count)}, 6px)` }}
    >
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className="h-1.5 rounded-sm" style={{ background: (fromEnd ? i >= count - filled : i < filled) ? hex : "#CDD3E2" }} />
      ))}
    </div>
  );
}

/** Coloured squares, one group after another. Groups: [{ count, tone }]. */
export function KpiSquares({ groups = [], columns = 10, max = 30, label }) {
  const total = groups.reduce((n, g) => n + (Number(g.count) || 0), 0);
  if (!total) return null;
  const scale = Math.min(1, max / total);
  const cells = groups
    .flatMap((g) => Array.from({ length: g.count > 0 ? Math.max(1, Math.round(g.count * scale)) : 0 }, () => toneOf(g.tone).hex))
    .slice(0, max);
  return (
    <div role="img" aria-label={label || `${total}`} className="grid shrink-0 gap-1" style={{ gridTemplateColumns: `repeat(${columns}, 10px)` }}>
      {cells.map((c, i) => (
        <i key={i} className="h-[10px] rounded-[2px]" style={{ background: c }} />
      ))}
    </div>
  );
}

/** Half-circle gauge, `percent` from 0 to 100, with a label in the middle. */
export function KpiGauge({ percent = 0, label, tone = "blue" }) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div className="relative h-[53px] w-[94px] shrink-0">
      <svg width="94" height="53" viewBox="0 0 118 66" fill="none" strokeWidth="13" role="img" aria-label={`${Math.round(p)} percent`}>
        <path d="M8 59A51 51 0 0 1 110 59" stroke="#E0E4EF" />
        {p > 0 && <path d="M8 59A51 51 0 0 1 110 59" pathLength="100" stroke={toneOf(tone).hex} strokeDasharray={`${p} 100`} />}
      </svg>
      <strong className="absolute inset-x-0 bottom-0 text-center text-[15px] font-bold leading-[1.2]">
        {label ?? `${Math.round(p)}%`}
      </strong>
    </div>
  );
}

/** Full ring with a label in the middle. */
export function KpiRing({ percent = 0, label, tone = "green" }) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div className="relative h-[67px] w-[67px] shrink-0">
      <svg width="67" height="67" viewBox="0 0 80 80" fill="none" strokeWidth="10" role="img" aria-label={`${Math.round(p)} percent`} className="-rotate-90">
        <circle cx="40" cy="40" r="32" stroke="#E0E4EF" />
        {p > 0 && <circle cx="40" cy="40" r="32" pathLength="100" stroke={toneOf(tone).hex} strokeDasharray={`${p} ${100 - p}`} />}
      </svg>
      <strong className="absolute inset-0 grid place-items-center text-[13px] font-bold">{label ?? `${Math.round(p)}%`}</strong>
    </div>
  );
}

/** Two or three labelled columns. Item: { label, value, display, color, caption }. */
export function KpiColumns({ items = [], height = 45, width = 24 }) {
  const top = Math.max(1, ...items.map((i) => Number(i.value) || 0));
  return (
    <div role="img" aria-label={items.map((i) => `${i.label} ${i.display ?? i.value}`).join(", ")} className="flex shrink-0 items-end gap-1.5">
      {items.map((i) => (
        <div key={i.label} className="flex flex-col items-center gap-0.5" style={{ width }}>
          <span className="whitespace-nowrap text-[10px] font-semibold leading-[1.2] text-muted">{i.display ?? i.value}</span>
          <div
            className="w-full rounded-t"
            style={{ height: Math.max(4, Math.round(((Number(i.value) || 0) / top) * height)), background: i.color || "#3442D9" }}
          />
          {i.caption && <span className="whitespace-nowrap text-[10px] leading-[1.2] text-muted">{i.caption}</span>}
        </div>
      ))}
    </div>
  );
}

/** Spark columns for a run of days; the highest is picked out in full blue. */
export function KpiSpark({ values = [], label }) {
  const top = Math.max(...values, 0);
  if (!top) return null;
  return (
    <div role="img" aria-label={label || "Trend"} className="flex h-[54px] w-[133px] shrink items-end justify-end gap-[2px]">
      {values.map((v, i) => (
        <i key={i} className="min-w-0 max-w-5 flex-1 rounded-t-sm" style={{ height: `${Math.max(4, (v / top) * 100)}%`, background: v === top ? "#3442D9" : "#9FAAF8" }} />
      ))}
    </div>
  );
}

/** Horizontal bars with a short label and a number. Three or four fit. */
export function KpiBars({ items = [], tone = "amber" }) {
  const top = Math.max(1, ...items.map((i) => Number(i.value) || 0));
  return (
    <div className="flex w-[141px] shrink flex-col gap-1 text-[11.5px]">
      {items.map((i) => (
        <div key={i.label} className="flex items-center gap-1.5 leading-[1.2]">
          <span className="min-w-[19px] text-muted">{i.label}</span>
          <div className="h-[10px] flex-1 rounded bg-surface-head">
            <div className="h-[10px] rounded" style={{ width: `${((Number(i.value) || 0) / top) * 100}%`, background: toneOf(i.tone || tone).hex }} />
          </div>
          <strong className="w-[21px] text-right font-bold">{i.value}</strong>
        </div>
      ))}
    </div>
  );
}

const Person = ({ color }) => (
  <svg width="21" height="26" viewBox="0 0 24 30" fill={color} aria-hidden="true">
    <circle cx="12" cy="7" r="6" />
    <path d="M1 29c0-8 4-13 11-13s11 5 11 13z" />
  </svg>
);

/** Little people. Groups: [{ count, tone, color }]. Shows at most `max` figures. */
export function KpiPeople({ groups = [], max = 6, perRow }) {
  const total = groups.reduce((n, g) => n + (Number(g.count) || 0), 0);
  if (!total) return null;
  const scale = Math.min(1, max / total);
  const figures = groups
    .flatMap((g) =>
      Array.from({ length: g.count > 0 ? Math.max(1, Math.round(g.count * scale)) : 0 }, () => g.color || toneOf(g.tone).hex),
    )
    .slice(0, max);
  return (
    <div
      role="img"
      aria-label={`${total} people`}
      className="grid shrink-0 gap-x-[7px] gap-y-[5px]"
      style={{ gridTemplateColumns: `repeat(${Math.min(perRow || figures.length, figures.length)}, 21px)` }}
    >
      {figures.map((c, i) => (
        <Person key={i} color={c} />
      ))}
    </div>
  );
}
