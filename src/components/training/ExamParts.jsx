/* eslint-disable react/prop-types */
import { AlertCircle, Clock, Keyboard, ShieldAlert } from "lucide-react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { tileOf, toneOf } from "../ui/tones";
import { plural } from "./trainingStyles";

// Pieces shared by every step of a test: start, exam room, typing and result.
// The real test (CandidateExamPage) and the admin preview both use them.

export const formatClock = (totalSeconds) => {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const two = (n) => String(n).padStart(2, "0");
  const rest = `${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
  return h > 0 ? `${h}:${rest}` : rest;
};

const CHIP = { ok: "text-emerald-800", warn: "font-semibold text-[#8F5200]", danger: "font-semibold text-[#A3142D]" };

/** Top bar. `chips` are { icon, label, tone }, `progress` is { done, total }. */
export function ExamHeader({ title, badge, details, chips = [], progress, secondsLeft, children }) {
  const urgent = secondsLeft <= 120;
  const percent = progress?.total ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <header className="flex min-h-[72px] shrink-0 flex-wrap items-center justify-between gap-x-6 gap-y-2.5 border-b border-line bg-white px-4 py-[11px] sm:px-[22px]">
      <div className="min-w-0 leading-[1.45]">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <h1 className="text-[16.5px] font-bold tracking-[-0.01em] text-ink">{title}</h1>
          {badge}
        </div>
        <p className="flex flex-wrap gap-x-4 text-[12.5px] text-muted">
          {details && <span>{details}</span>}
          {chips.map(({ icon: Icon, label, tone }) => (
            <span key={label} className={`inline-flex items-center gap-[7px] ${CHIP[tone] || ""}`}>
              {Icon && <Icon className="h-[13px] w-[13px]" strokeWidth={2} aria-hidden="true" />}
              {label}
            </span>
          ))}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-2.5">
        {progress && (
          <div className="hidden w-[240px] md:block">
            <p className="mb-[7px] flex justify-between text-[12.5px] text-muted">
              <span>
                <b className="text-ink">{progress.done}</b> of {progress.total} answered
              </span>
              <span>{percent}%</span>
            </p>
            <div className="h-[7px] overflow-hidden rounded bg-surface-track">
              <div className="h-full rounded bg-brand transition-[width] duration-300" style={{ width: `${percent}%` }} />
            </div>
          </div>
        )}
        {typeof secondsLeft === "number" && (
          <div
            role="timer"
            aria-label="Time left"
            className={`flex h-[50px] items-center gap-2.5 rounded-control border pl-[7px] pr-[18px] ${urgent ? "border-rose-200 bg-rose-50" : "border-brand-line bg-[#F3F5FF]"}`}
          >
            <span className={`grid h-8 w-8 place-items-center rounded-lg text-white ${urgent ? "bg-[#D12F49]" : "bg-brand"}`}>
              <Clock className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="leading-[1.2]">
              <span className="block text-[11.5px] text-muted">Time left</span>
              <b className={`block min-w-[52px] text-[19px] tabular-nums ${urgent ? "text-[#A3142D]" : "text-brand-dark"}`}>{formatClock(secondsLeft)}</b>
            </span>
          </div>
        )}
        {children}
      </div>
    </header>
  );
}

const BANNER = {
  info: "border-brand-line bg-brand-soft text-brand-dark",
  warn: "border-[#EBC06A] bg-[#FFF8E8] text-[#6B4100]",
  danger: "border-rose-200 bg-rose-50 text-[#A3142D]",
};

export function ExamBanner({ tone = "warn", children }) {
  if (!children) return null;
  const Icon = tone === "info" ? AlertCircle : ShieldAlert;
  return (
    <p role="status" className={`flex shrink-0 items-center justify-center gap-2 border-b px-4 py-2 text-[12.5px] font-semibold ${BANNER[tone] || BANNER.warn}`}>
      <Icon className="h-[14px] w-[14px] shrink-0" strokeWidth={2} aria-hidden="true" />
      {children}
    </p>
  );
}

/** A page with one centred card: the start and result steps. */
export function ExamScreen({ header, width = "max-w-[752px]", children }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F4F5F9] text-ink">
      {header}
      <main className="flex flex-1 items-center px-4 py-6">
        <div className={`mx-auto w-full animate-rise overflow-hidden rounded-3xl border border-line bg-white ${width}`}>{children}</div>
      </main>
    </div>
  );
}

/** Coloured fact boxes: { icon, value, label, tone }. */
export function FactTiles({ items, className = "grid-cols-2 sm:grid-cols-4" }) {
  return (
    <div className={`grid gap-2 ${className}`}>
      {items.map(({ icon: Icon, value, label, tone = "brand" }) => (
        <div key={label} className={`min-w-0 rounded-[10px] border p-3 leading-[1.35] ${tileOf(tone)}`}>
          <Icon className="mb-2 h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
          <b className="block truncate text-[15px]">{value}</b>
          <span className="text-[12px] text-ink">{label}</span>
        </div>
      ))}
    </div>
  );
}

/** List of rules, each with an icon. Empty entries are skipped. */
export function RuleList({ rules }) {
  return (
    <ul className="space-y-2.5">
      {rules.filter(Boolean).map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-start gap-2.5 text-[13px] leading-normal text-ink-soft">
          <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-dark">
            <Icon className="h-[13px] w-[13px]" strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="pt-[3px]">{text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Heading of the result card. `passed` is true, false or null (no pass mark). */
export function ResultHead({ icon: Icon, passed, title, value, note }) {
  const tone = passed === false ? "red" : "green";
  return (
    <div className="flex flex-col items-center gap-1 px-6 pt-7 text-center">
      <span className={`mb-2 grid h-11 w-11 place-items-center rounded-control ${toneOf(tone).solid}`}>
        <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      </span>
      <p className="text-[13px] text-muted">{title}</p>
      <p className="text-[38px] font-bold leading-tight tabular-nums">{value}</p>
      {passed != null && <Badge tone={tone}>{passed ? "Passed" : "Not passed"}</Badge>}
      {note && <p className="mt-1 text-[12.5px] text-muted">{note}</p>}
    </div>
  );
}

/** One bar for each question group: { name, percent, label }. */
export function GroupBars({ groups }) {
  return (
    <div className="space-y-2.5">
      {groups.map((g) => (
        <div key={g.name} className="flex items-center gap-3 text-[12.5px]">
          <span className="w-[42%] truncate" title={g.name}>
            {g.name}
          </span>
          <div className="h-2 flex-1 overflow-hidden rounded bg-surface-track">
            <div className="h-full origin-left animate-grow-x rounded bg-brand" style={{ width: `${Math.max(0, Math.min(100, g.percent || 0))}%` }} />
          </div>
          <b className="w-12 text-right tabular-nums">{g.label}</b>
        </div>
      ))}
    </div>
  );
}

/** The typing test. `side` is the camera, when there is one. */
export function TypingSheet({ passage, targetWpm, minAccuracy, value, onChange, onKeyDown, onPasteBlocked, note, side, submitting, onSubmit }) {
  const block = (e) => {
    e.preventDefault();
    onPasteBlocked?.();
  };
  return (
    <main className="flex flex-1 flex-col items-center gap-4 px-4 py-6 lg:flex-row lg:items-start lg:justify-center">
      <div className="w-full max-w-[752px] space-y-4 rounded-3xl border border-line bg-white p-5 sm:p-[29px]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <span className="flex items-center gap-2 font-semibold text-brand-dark">
            <Keyboard className="h-[15px] w-[15px]" strokeWidth={2} aria-hidden="true" />
            Type this passage
          </span>
          <span className="text-muted">
            {targetWpm} words a minute, {minAccuracy}% accuracy
          </span>
        </div>
        <div onCopy={(e) => e.preventDefault()} className="select-none whitespace-pre-wrap rounded-control border border-line bg-surface p-4 font-mono text-[14px] leading-[1.75] text-ink">
          {passage}
        </div>
        <textarea
          rows={7}
          autoFocus
          spellCheck={false}
          aria-label="Your typing"
          className="input !h-auto py-3 font-mono !text-[14px] leading-[1.75]"
          placeholder="Start typing here"
          value={value}
          onKeyDown={onKeyDown}
          onChange={(e) => onChange(e.target.value)}
          onPaste={block}
          onDrop={block}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12px] text-muted">
            {plural(value.length, "character")}
            {note && `, ${note}`}
          </span>
          <Button variant="success" className="!min-h-10" disabled={submitting} onClick={onSubmit}>
            Submit test
          </Button>
        </div>
      </div>
      {side && <aside className="w-full max-w-[752px] rounded-3xl border border-line bg-white p-4 lg:w-[304px]">{side}</aside>}
    </main>
  );
}
