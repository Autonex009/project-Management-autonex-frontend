/* eslint-disable react/prop-types */
import { CardHead, DashCard, Glyph, Pill, RowTile, SmallButton, SOFT, Stars } from "./dashParts";

const ROW_LINE = "border-b border-[#DCE0EC] last:border-b-0";
const LETTER_TONES = ["brand", "violet", "blue"];

const DayStat = ({ value, label }) => (
  <span className="hidden w-[86px] shrink-0 leading-[1.35] sm:block">
    <strong className="block text-[16px] font-bold">{value}</strong>
    <span className="block whitespace-nowrap text-[11.2px] text-muted">{label}</span>
  </span>
);

/** projects: [{ id, name, symbol, detail, active, monthDays, totalDays }] */
export function ProjectsCard({ title, projects, onLogs, onViewAll, onOpen, className, style }) {
  const shown = projects.slice(0, 3);
  return (
    <DashCard tone="green" className={`gap-[6.4px] ${className}`} style={style}>
      <CardHead icon="folder" tone="green" title={title} subtitle={`${shown.length} of ${projects.length} shown`}>
        <SmallButton icon="history" onClick={onLogs}>
          Logs
        </SmallButton>
        <SmallButton trailing="next" onClick={onViewAll}>
          View all
        </SmallButton>
      </CardHead>
      <div className="flex flex-1 flex-col">
        {shown.length === 0 && (
          <p className="m-auto py-10 text-[12px] text-muted">No projects assigned right now.</p>
        )}
        {shown.map((p, i) => (
          <button
            key={p.id}
            type="button"
            onClick={onOpen}
            className={`flex flex-1 items-center gap-[12.8px] py-[10.4px] text-left ${ROW_LINE}`}
          >
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-[10.4px] text-[16px] font-bold ${
                SOFT[LETTER_TONES[i]]
              }`}
            >
              {p.symbol}
            </span>
            <span className="min-w-0 flex-1 leading-[1.45]">
              <strong className="block truncate text-[13.6px] font-semibold" title={p.name}>
                {p.name}
              </strong>
              <span className="block truncate text-[12px] text-muted">{p.detail}</span>
            </span>
            {p.active && p.totalDays != null && (
              <>
                <DayStat value={p.monthDays} label="days this month" />
                <DayStat value={p.totalDays} label="days in total" />
              </>
            )}
            <span className="flex shrink-0 justify-end sm:w-[73.6px]">
              <Pill tone={p.active ? "green" : "neutral"}>{p.active ? "Active" : "Done"}</Pill>
            </span>
          </button>
        ))}
      </div>
    </DashCard>
  );
}

const NOTE_BUTTON =
  "grid h-8 w-8 shrink-0 place-items-center rounded-control-sm border border-line bg-white text-brand-dark transition-colors hover:bg-surface-head";

/**
 * notes:   [{ key, title, count, emptyText, icon, tone, onHistory, onAdd }]
 * reviews: [{ id, period, comment, rating }], newest first
 */
export function NotesCard({ tab, onTab, showNotes, notes, reviews, className, style }) {
  const tabs = [
    showNotes && { key: "notes", label: "Notes", icon: "doc" },
    { key: "performance", label: "Performance history", icon: "trend" },
  ].filter(Boolean);
  const current = showNotes ? tab : "performance";
  return (
    <DashCard tone="violet" className={`gap-[6.4px] ${className}`} style={style}>
      <div role="tablist" className="flex gap-[4.8px] border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={current === t.key}
            onClick={() => onTab(t.key)}
            className={`-mb-px flex h-[35.2px] items-center gap-[7.2px] whitespace-nowrap border-b-[2.4px] px-[11.2px] text-[12.8px] font-semibold transition-colors ${
              current === t.key ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            <Glyph name={t.icon} size={13.6} />
            {t.label}
          </button>
        ))}
      </div>

      {current === "notes" ? (
        <div className="flex flex-1 flex-col">
          {notes.map((n) => (
            <div key={n.key} className={`flex flex-1 items-center gap-3 py-[8.8px] ${ROW_LINE}`}>
              <RowTile icon={n.icon} tone={n.tone} />
              <div className="min-w-0 flex-1 leading-[1.45]">
                <strong className="block text-[12.8px] font-semibold">{n.title}</strong>
                <span className="block text-[12px] text-muted">
                  {n.count > 0 ? `${n.count} recorded` : n.emptyText}
                </span>
              </div>
              <strong className="text-[19.2px] font-bold">{n.count}</strong>
              <button
                type="button"
                onClick={n.onHistory}
                aria-label={`${n.title} history`}
                title={`${n.title} history`}
                className={NOTE_BUTTON}
              >
                <Glyph name="history" size={14.4} />
              </button>
              {n.onAdd && (
                <button
                  type="button"
                  onClick={n.onAdd}
                  aria-label={`Add to ${n.title.toLowerCase()}`}
                  title={`Add to ${n.title.toLowerCase()}`}
                  className={NOTE_BUTTON}
                >
                  <Glyph name="plus" size={14.4} />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex max-h-[214px] flex-1 flex-col gap-2 overflow-y-auto pt-[6.4px]">
          {reviews.length === 0 && (
            <p className="m-auto py-10 text-[12px] text-muted">No performance history yet.</p>
          )}
          {reviews.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center gap-3 rounded-[11.2px] border border-line bg-white px-4 py-[11px]"
            >
              <RowTile icon="star" tone="amber" />
              <div className="min-w-0 flex-1 basis-[130px] leading-[1.45]">
                <strong className="block text-[12.8px] font-semibold">{r.period}</strong>
                <span className="block text-[12px] text-muted">{r.comment}</span>
              </div>
              {r.rating ? (
                <>
                  <Stars rating={r.rating} size={17.6} />
                  <strong className="text-[19.2px] font-bold">{r.rating}</strong>
                </>
              ) : (
                <Pill>Not rated yet</Pill>
              )}
            </div>
          ))}
        </div>
      )}
    </DashCard>
  );
}

const HEXAGON =
  "36,3 50.3,11.2 64.6,19.5 64.6,36 64.6,52.5 50.3,60.8 36,69 21.7,60.8 7.4,52.5 7.4,36 7.4,19.5 21.7,11.2";
const BURST =
  "36,2 43.2,9 53,6.6 55.8,16.2 65.4,19 63,28.8 70,36 63,43.2 65.4,53 55.8,55.8 53,65.4 43.2,63 36,70 28.8,63 19,65.4 16.2,55.8 6.6,53 9,43.2 2,36 9,28.8 6.6,19 16.2,16.2 19,6.6 28.8,9";

function BadgeMark({ text, shape, earned }) {
  const c = earned
    ? { fill: "#0B7D62", edge: "#075A44", inner: "#075A44", ring: "#CDEBE0", text: "#fff" }
    : { fill: "#E4E7F0", edge: "#B4BBCE", inner: "#F6F7FA", ring: "#B4BBCE", text: "#5D657F" };
  return (
    <span className="relative flex">
      <svg width="92.8" height="92.8" viewBox="0 0 72 72" aria-hidden="true">
        <polygon
          points={shape === "hexagon" ? HEXAGON : BURST}
          fill={c.fill}
          stroke={c.edge}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="36" cy="36" r="21" fill={c.inner} stroke={c.ring} strokeWidth="1.5" />
        <text x="36" y="42" textAnchor="middle" fontSize="16" fontWeight="700" fill={c.text}>
          {text}
        </text>
      </svg>
      <span
        className={`absolute bottom-[3.2px] right-[1.6px] grid h-[25.6px] w-[25.6px] place-items-center rounded-full border-[2.4px] border-white text-white ${
          earned ? "bg-[#0B7D62]" : "bg-[#6A7189]"
        }`}
      >
        <Glyph name={earned ? "check" : "lock"} size={11.2} />
      </span>
    </span>
  );
}

const AWARDS = [
  { icon: "trophy", title: "Top Performer", date: "Aug 2026" },
  { icon: "star", title: "Quality Champion", date: "Jul 2026" },
  { icon: "target", title: "Perfect Attendance", date: "Jun 2026" },
];

/** badges: [{ id, title, detail, mark, shape, earned }] */
export function BadgesCard({ badges, onLogs, style }) {
  const earned = badges.filter((b) => b.earned).length;
  return (
    <DashCard tone="green" style={style}>
      <div className="flex flex-wrap gap-x-[27.2px] gap-y-[19.2px]">
        <div className="flex min-w-0 flex-col gap-4" style={{ flex: "999 1 560px" }}>
          <CardHead icon="medal" tone="green" title="Badges">
            <Pill tone={earned ? "green" : "neutral"}>
              {earned} of {badges.length} earned
            </Pill>
            <SmallButton icon="history" onClick={onLogs}>
              Logs
            </SmallButton>
          </CardHead>
          <div className="flex flex-wrap gap-x-2 gap-y-[14.4px]">
            {badges.map((b) => (
              <div key={b.id} className="flex flex-1 basis-[104px] flex-col items-center gap-[7.2px] text-center">
                <BadgeMark text={b.mark} shape={b.shape} earned={b.earned} />
                <div className="leading-[1.4]">
                  <strong className="block text-[12.8px] font-semibold">{b.title}</strong>
                  <span className={`block text-[12px] ${b.earned ? "font-semibold text-[#075A44]" : "text-muted"}`}>
                    {b.detail}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          className="flex min-w-0 flex-col gap-[11.2px] flex-1 basis-full border-line border-t pt-4 xl:basis-[320px] xl:border-l xl:border-t-0 xl:pl-[27.2px] xl:pt-0"
        >
          <CardHead icon="trophy" tone="amber" title="Awards">
            <Pill icon="lock">Not earned</Pill>
          </CardHead>
          <div className="flex flex-1 flex-col gap-[7.2px]">
            {AWARDS.map((a) => (
              <div
                key={a.title}
                className="flex min-h-[46.4px] flex-1 items-center gap-[11.2px] rounded-[10.4px] bg-surface-sunken px-[12.8px]"
              >
                <Glyph name={a.icon} size={17.6} className="text-[#5D657F]" />
                <strong className="flex-1 text-[12.8px] font-semibold">{a.title}</strong>
                <span className="text-[12px] text-muted">{a.date}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashCard>
  );
}
