/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { addMonths, endOfMonth, format, isSameMonth, parseISO, startOfMonth } from "date-fns";
import Modal from "../ui/Modal";
import { getWorkingDayCount } from "../../utils/leaveTypes";
import { Glyph, Pill, SOFT, SOLID } from "./dashParts";
import { DayBlocks } from "./StatusCards";

const TABS = [
  { key: "wfh", label: "Work from home", icon: "home", tone: "violet", none: "work from home days" },
  { key: "paid", label: "Paid", icon: "cal", tone: "brand", none: "paid leave" },
  { key: "casual_sick", label: "Sick or casual", icon: "heart", tone: "amber", none: "sick or casual leave", paused: true },
  { key: "floater", label: "Floater", icon: "star", tone: "amber", none: "floater leave" },
];
const STATUS = {
  approved: { label: "Approved", tone: "green" },
  rejected: { label: "Rejected", tone: "red" },
  pending: { label: "Pending", tone: "amber" },
};
const FIRST_MONTH = new Date(2025, 7, 1);

const dayText = (n) => `${n} ${n === 1 || n === 0.5 ? "day" : "days"}`;
const iso = (date) => format(date, "yyyy-MM-dd");
const daysOf = (r, from = r.from, to = r.to) => (r.half ? 0.5 : getWorkingDayCount(from, to));

function whoText({ status, by }) {
  if (status === "pending") return "Waiting for approval";
  return by ? `${STATUS[status].label} by ${by}` : STATUS[status].label;
}

function RecordRow({ record, tone }) {
  const from = parseISO(record.from);
  const to = parseISO(record.to);
  const oneDay = record.from === record.to;
  const sameMonth = isSameMonth(from, to);
  return (
    <li className="flex flex-wrap items-center gap-x-[12.8px] gap-y-2 rounded-[11.2px] border border-line py-[11.2px] pl-[11.2px] pr-[14.4px]">
      <span
        title={oneDay ? format(from, "d MMM yyyy") : `${format(from, "d MMM yyyy")} to ${format(to, "d MMM yyyy")}`}
        className={`flex h-[46.4px] min-w-[46.4px] shrink-0 flex-col items-center justify-center rounded-[9.6px] px-1.5 leading-[1.15] ${SOFT[tone]}`}
      >
        <strong className="whitespace-nowrap text-[18.4px] font-bold">
          {from.getDate()}
          {!oneDay && `-${to.getDate()}`}
        </strong>
        <span className="whitespace-nowrap text-[11.2px] font-semibold">
          {oneDay ? format(from, "EEE") : sameMonth ? `${format(from, "EEE")}-${format(to, "EEE")}` : `${format(from, "MMM")}-${format(to, "MMM")}`}
        </span>
      </span>
      <span className="min-w-0 flex-1 basis-[160px] leading-normal">
        <strong className="block break-words text-[13.6px] font-semibold">{record.reason || "No reason given"}</strong>
        <span className="block text-[12px] text-muted">{whoText(record)}</span>
      </span>
      <strong className="text-[12.8px] font-semibold">{record.half ? "Half day" : dayText(daysOf(record))}</strong>
      <Pill tone={STATUS[record.status].tone}>{STATUS[record.status].label}</Pill>
    </li>
  );
}

/**
 * One person's leave and work from home days, a month at a time.
 * records: [{ id, type, from, to, half, reason, status, by }], dates as yyyy-MM-dd
 * balances: { [type]: { left, total } }, as of today
 */
export default function LeaveDetailsModal({ name, tab, onTabChange, records, balances, onClose, onOpenAll }) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const first = iso(month);
  const last = iso(endOfMonth(month));
  const lastMonth = new Date(new Date().getFullYear() + 1, 11, 1);

  const inMonth = useMemo(
    () => records.filter((r) => r.from <= last && r.to >= first).sort((a, b) => b.from.localeCompare(a.from)),
    [records, first, last],
  );
  const current = TABS.find((t) => t.key === tab) || TABS[1];
  const rows = inMonth.filter((r) => r.type === current.key);
  const balance = balances[current.key];
  // A leave can run over the end of a month: count only the days inside this one.
  const used = rows
    .filter((r) => r.status === "approved")
    .reduce((sum, r) => sum + daysOf(r, r.from < first ? first : r.from, r.to > last ? last : r.to), 0);

  const arrow = (icon, label, step, disabled) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() =>
        setMonth((m) => {
          const next = addMonths(m, step);
          if (next < FIRST_MONTH) return FIRST_MONTH;
          return next > lastMonth ? lastMonth : next;
        })
      }
      className="grid h-8 w-8 place-items-center rounded-[9px] text-ink transition-colors hover:bg-surface-head disabled:cursor-not-allowed disabled:text-[#8A91A8] disabled:hover:bg-transparent"
    >
      <Glyph name={icon} size={14.4} />
    </button>
  );

  return (
    <Modal isOpen onClose={onClose} className="!max-w-[656px] text-ink">
      <header className="flex shrink-0 flex-wrap items-center gap-[11.2px] px-[17.6px] py-[14.4px]">
        <span className={`grid h-[38.4px] w-[38.4px] shrink-0 place-items-center rounded-[9px] text-white ${SOLID.green}`}>
          <Glyph name="cal" size={19.2} />
        </span>
        <div className="min-w-0 flex-1 basis-[120px] leading-[1.4]">
          <h2 className="text-[16.8px] font-bold tracking-[-.03em]">Leave details</h2>
          <p className="truncate text-[12px] text-muted">{name}</p>
        </div>
        <div className="flex items-center rounded-control border border-line p-px">
          {arrow("backYear", "Previous year", -12, month <= FIRST_MONTH)}
          {arrow("back", "Previous month", -1, month <= FIRST_MONTH)}
          <strong aria-live="polite" className="min-w-[107px] text-center text-[12.8px] font-semibold">
            {format(month, "MMMM yyyy")}
          </strong>
          {arrow("next", "Next month", 1, month >= lastMonth)}
          {arrow("nextYear", "Next year", 12, month >= lastMonth)}
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="grid h-[35.2px] w-[35.2px] place-items-center rounded-control border border-line bg-white transition-colors hover:bg-surface-head"
        >
          <Glyph name="x" size={14.4} />
        </button>
      </header>

      <div role="tablist" aria-label="Leave type" className="flex shrink-0 overflow-x-auto border-b border-line px-[11.2px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => {
          const on = t.key === current.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onTabChange(t.key)}
              className={`flex h-10 shrink-0 items-center gap-[7.2px] whitespace-nowrap border-b-[2.4px] px-[11.2px] text-[12.8px] font-semibold transition-colors ${
                on ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <Glyph name={t.icon} size={13.6} />
              {t.label}
              <span className={`grid h-[19.2px] min-w-[19.2px] place-items-center rounded-full px-[5px] text-[11.2px] font-bold ${on ? "bg-[#DDE1FB]" : "bg-surface-track"}`}>
                {inMonth.filter((r) => r.type === t.key).length}
              </span>
              {t.paused && <Pill tone="amber">Paused</Pill>}
            </button>
          );
        })}
      </div>

      <div className="flex min-h-[264px] flex-1 flex-col gap-[9.6px] overflow-y-auto px-[17.6px] pb-[17.6px] pt-4">
        {balance?.total > 0 && (
          <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[11.2px] px-[14.4px] py-[11.2px] ${SOFT[current.tone]}`}>
            <DayBlocks left={balance.left} total={balance.total} tone={current.tone} />
            <p className="flex-1 whitespace-nowrap leading-[1.35]">
              <strong className="text-[19.2px] font-bold tracking-[-.03em]">{balance.left}</strong>{" "}
              <span className="text-[12.8px] font-semibold">of {balance.total} days left</span>
            </p>
            <span className="text-[12.8px] text-ink">
              {used ? `${dayText(used)} used` : "None used"} in {format(month, "MMMM")}
            </span>
          </div>
        )}
        {rows.length > 0 ? (
          <ul className="space-y-[9.6px]">
            {rows.map((r) => (
              <RecordRow key={r.id} record={r} tone={current.tone} />
            ))}
          </ul>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-[9.6px] px-4 py-6 text-center">
            <Glyph name={current.icon} size={24} className="text-[#5D657F]" />
            <strong className="text-[13.6px] font-semibold">
              {current.paused ? "Sick and casual leave is paused right now" : `No ${current.none} in ${format(month, "MMMM")}`}
            </strong>
          </div>
        )}
      </div>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-[9px] border-t border-line bg-surface px-[17.6px] py-[11.2px]">
        {onOpenAll ? (
          <button type="button" onClick={onOpenAll} className="flex items-center gap-1.5 text-[12.8px] font-semibold text-brand-dark hover:underline">
            Open all requests
            <Glyph name="next" size={12.8} />
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={onClose}
          className="h-[36.8px] rounded-control border border-line bg-white px-4 text-[12.8px] font-semibold transition-colors hover:bg-surface-head"
        >
          Close
        </button>
      </footer>
    </Modal>
  );
}
