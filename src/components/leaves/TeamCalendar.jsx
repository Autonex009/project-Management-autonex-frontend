/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Check, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Home, Plus, X } from "lucide-react";
import toast from "react-hot-toast";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import ExportButton from "../ui/ExportButton";
import HoverCard from "../ui/HoverCard";
import IconButton from "../ui/IconButton";
import Segmented from "../ui/Segmented";
import UserAvatar from "../ui/UserAvatar";
import { formatDisplayName } from "../../utils/displayName";
import { downloadExcel } from "../../utils/downloadExcel";
import { getLeaveTypeLabel, getWorkingDayCount } from "../../utils/leaveTypes";
import { weeksOf } from "../../utils/monthWeeks";
import { LeaveTypeTag, dateSpan, longDate } from "./leaveFormat";

const KINDS = {
  leave: { label: "Leave", color: "#2733C2", background: "#E3E7FD", borderColor: "#B0BAF8", dot: "#3442D9" },
  wfh: { label: "Work from home", color: "#5230B0", background: "#F0E9FE", borderColor: "#CDB9F5", dot: "#6D45DB" },
  pending: { label: "Awaiting approval", color: "#6B4100", background: "#FFEFCF", borderColor: "#EBC06A", dot: "#C98300" },
  holiday: { label: "Holiday", color: "#A3142D", background: "#FCE8EB", borderColor: "#EDA9B4", dot: "#D12F49" },
};

// Saturday and Sunday stay slim, and only widen in a month that has something on a weekend.
const SLIM_WEEKEND = "grid grid-cols-[repeat(5,minmax(0,1fr))_repeat(2,40px)]";
const WIDE_WEEKEND = "grid grid-cols-[repeat(5,minmax(0,1fr))_repeat(2,minmax(0,.6fr))]";
const LANES = 2;
// "+N more" sits under the bars, or beside the date when the week is too short for that.
const MORE =
  "rounded-[5px] text-[10.5px] font-semibold leading-[15px] text-muted transition-colors group-hover:bg-brand-soft group-hover:text-brand-dark";

const kindOf = (ev) => (ev.status === "pending" ? "pending" : ev.kind);
const keyOf = (ev) => `${ev.kind}-${ev.id}`;
const people = (n) => `${n} ${n === 1 ? "person" : "people"} away or at home`;

/**
 * Joins each request's days into bars and fits them into the two lines a day
 * has. Longer bars go first, then requests awaiting approval. What does not fit
 * is counted per day as "+N more".
 */
const layoutWeek = (week, eventsOn) => {
  const bars = [];
  const open = new Map();
  const more = week.map((date, col) => {
    const events = eventsOn(date);
    events.forEach((ev) => {
      const key = keyOf(ev);
      const bar = open.get(key);
      if (bar && bar.start + bar.span === col) bar.span += 1;
      else {
        const next = { key: `${key}-${col}`, ev, start: col, span: 1 };
        open.set(key, next);
        bars.push(next);
      }
    });
    return events.length;
  });

  const rank = (bar) => (bar.ev.kind === "holiday" ? 0 : bar.ev.status === "pending" ? 1 : 2);
  bars.sort((a, b) => b.span - a.span || rank(a) - rank(b) || a.start - b.start || a.ev.label.localeCompare(b.ev.label));

  const taken = Array.from({ length: LANES }, () => Array(7).fill(false));
  const shown = bars.filter((bar) => {
    const days = Array.from({ length: bar.span }, (_, i) => bar.start + i);
    const lane = taken.findIndex((line) => days.every((d) => !line[d]));
    if (lane < 0) return false;
    bar.lane = lane;
    days.forEach((d) => {
      taken[lane][d] = true;
      more[d] -= 1;
    });
    return true;
  });
  return { bars: shown, more };
};

const MonthArrows = ({ size, onPrev, onNext, onYear, children }) => (
  <>
    <IconButton icon={ChevronsLeft} size={size} label="Previous year" onClick={() => onYear(-1)} />
    <IconButton icon={ChevronLeft} size={size} label="Previous month" onClick={onPrev} />
    {children}
    <IconButton icon={ChevronRight} size={size} label="Next month" onClick={onNext} />
    <IconButton icon={ChevronsRight} size={size} label="Next year" onClick={() => onYear(1)} />
  </>
);

const MiniMonth = ({ weeks, monthStr, selectedDate, todayStr, onPick }) => (
  <div className="grid grid-cols-7 gap-y-0.5 text-center">
    {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
      <span key={d} className="py-[3px] text-[10.5px] font-semibold text-muted">
        {d}
      </span>
    ))}
    {weeks.flat().map((date) => {
      const today = date === todayStr;
      const selected = date === selectedDate;
      const inMonth = date.startsWith(monthStr);
      return (
        <button
          key={date}
          type="button"
          aria-pressed={selected}
          aria-label={format(parseISO(date), "d MMMM yyyy")}
          onClick={() => onPick(date)}
          className="grid h-[27px] cursor-pointer place-items-center"
        >
          <span
            className={`grid h-[26px] w-[26px] place-items-center rounded-full border-2 text-[11.5px] transition-colors ${
              today
                ? "border-brand bg-brand font-bold text-white"
                : selected
                  ? "border-brand font-bold text-ink"
                  : `border-transparent hover:bg-surface-head ${inMonth ? "font-semibold text-ink" : "text-faint"}`
            }`}
          >
            {Number(date.slice(8))}
          </span>
        </button>
      );
    })}
  </div>
);

const SideHeading = ({ children }) => <h3 className="mb-0.5 text-[11.5px] font-semibold text-muted">{children}</h3>;

/** One person in the selected-day panel. The full request opens on hover or focus. */
const PersonRow = ({ ev, person, approvedBy, isSelf, children }) => {
  const name = formatDisplayName(ev.employee_name);
  const isWfh = ev.kind === "wfh";
  const start = ev.start_date || ev.date || ev.wfh_date;
  const reason = (ev.reason || "").trim();
  const longer = ev.end_date && ev.end_date.slice(0, 10) !== start?.slice(0, 10);
  const summary = [longer && dateSpan(start, ev.end_date), reason].filter(Boolean).join(", ");
  return (
    <div className="flex items-center gap-[9px] border-b border-line-faint py-[10px]">
      <UserAvatar src={person?.avatar_url || person?.avatar} name={name} size="lg" />
      <HoverCard
        className="min-w-0 flex-1 leading-[1.4]"
        content={
          <div className="space-y-1 break-words">
            <p className="font-semibold">{name}</p>
            <p className="text-muted">
              {isWfh ? "Work from home" : getLeaveTypeLabel(ev.leave_type)}, {dateSpan(start, ev.end_date)}
            </p>
            {reason && <p>{reason}</p>}
            {approvedBy && ev.status !== "pending" && <p className="text-muted">Approved by {formatDisplayName(approvedBy)}</p>}
          </div>
        }
      >
        <div tabIndex={0} className="rounded">
          <p className="flex items-center gap-[5px] text-[12.5px] font-semibold text-ink">
            <span className="truncate">{name}</span>
            {isSelf && <span className="shrink-0 font-normal text-muted">(you)</span>}
            {isWfh && <Home className="h-3 w-3 shrink-0 text-[#6D45DB]" strokeWidth={2} aria-label="Work from home" />}
          </p>
          <p className={`truncate text-[12px] ${summary ? "text-muted" : "text-faint"}`}>{summary || "No reason given"}</p>
        </div>
      </HoverCard>
      {children}
    </div>
  );
};

const Section = ({ title, count, tone, children }) => (
  <section>
    <div className="flex items-center justify-between">
      <h3 className="text-[13px] font-semibold text-ink">{title}</h3>
      <Badge tone={tone} className="!px-2 !py-0 font-bold">
        {count}
      </Badge>
    </div>
    {children}
  </section>
);

/** Leaves > Calendar for admins, HR, PMs and team leads. LeaveCalendar loads the data. */
export default function TeamCalendar({
  monthStr,
  todayStr,
  selectedDate,
  onPick,
  onPrev,
  onNext,
  onYear,
  isLoading,
  eventsByDate,
  holidaysMap,
  requests,
  personOf,
  approverOf,
  isSelf,
  filter,
  onFilter,
  onApprove,
  onReject,
  busy,
  onAddLeave,
  onOpenRequests,
}) {
  const [hidden, setHidden] = useState({});
  const [isExporting, setIsExporting] = useState(false);

  const weeks = useMemo(() => weeksOf(monthStr), [monthStr]);
  const monthLabel = format(parseISO(`${monthStr}-01`), "MMMM yyyy");

  const layout = useMemo(() => {
    const eventsOn = (date) => {
      if (!date.startsWith(monthStr)) return [];
      const events = (eventsByDate[date] || []).map((ev) => ({ ...ev, label: formatDisplayName(ev.employee_name) || "Unknown" }));
      const holiday = holidaysMap[date];
      if (holiday?.type === "fixed") events.push({ id: date, kind: "holiday", label: holiday.name });
      return events.filter((ev) => !hidden[kindOf(ev)]);
    };
    return weeks.map((week) => layoutWeek(week, eventsOn));
  }, [weeks, monthStr, eventsByDate, holidaysMap, hidden]);

  const weekendInUse = weeks
    .flatMap((week) => week.slice(5))
    .some((date) => date.startsWith(monthStr) && (holidaysMap[date] || eventsByDate[date]?.length));
  const columns = weekendInUse ? WIDE_WEEKEND : SLIM_WEEKEND;

  const holidays = Object.entries(holidaysMap)
    .filter(([date]) => date.startsWith(monthStr))
    .sort(([a], [b]) => a.localeCompare(b));

  // ── Selected day ──
  const day = parseISO(selectedDate);
  const isToday = selectedDate === todayStr;
  const holiday = holidaysMap[selectedDate];
  const isWeekend = [0, 6].includes(day.getDay());
  const events = [...(eventsByDate[selectedDate] || [])].sort((a, b) =>
    (a.employee_name || "").localeCompare(b.employee_name || ""),
  );
  const leaves = events.filter((ev) => ev.kind === "leave");
  const wfh = events.filter((ev) => ev.kind === "wfh");
  const shown = filter === "leaves" ? leaves : filter === "wfh" ? wfh : events;
  const pending = shown.filter((ev) => ev.status === "pending");
  const onLeave = shown.filter((ev) => ev.kind === "leave" && ev.status !== "pending");
  const atHome = shown.filter((ev) => ev.kind === "wfh" && ev.status !== "pending");
  const dayOff = holiday?.type === "fixed" ? `${holiday.name}, office closed` : isWeekend ? "Weekend" : null;

  const row = (ev, children) => (
    <PersonRow key={keyOf(ev)} ev={ev} person={personOf(ev)} approvedBy={approverOf(ev)} isSelf={isSelf(ev)}>
      {children}
    </PersonRow>
  );

  const openRequests = () => {
    const mostlyWfh = pending.filter((ev) => ev.kind === "wfh").length > pending.length / 2;
    onOpenRequests(filter === "wfh" || (filter === "all" && mostlyWfh) ? "WFH Requests" : "Leave List");
  };

  const handleExport = async () => {
    const rows = requests
      .map((r) => {
        const start = r.start_date || r.date || r.wfh_date;
        const end = r.end_date || start;
        return {
          sortKey: start,
          Employee: formatDisplayName(r.employee_name),
          Request: r.kind === "wfh" ? "Work from home" : getLeaveTypeLabel(r.leave_type),
          "Start date": longDate(start),
          "End date": longDate(end),
          "Working days": getWorkingDayCount(start.slice(0, 10), end.slice(0, 10), r.is_half_day),
          Status: r.status === "pending" ? "Pending" : "Approved",
          Reason: r.reason || "",
        };
      })
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey) || a.Employee.localeCompare(b.Employee))
      .map(({ sortKey: _, ...rest }) => rest);
    if (rows.length === 0) {
      toast.error(`There is nothing to download for ${monthLabel}`);
      return;
    }
    setIsExporting(true);
    try {
      await downloadExcel({
        rows,
        widths: [26, 22, 14, 14, 13, 12, 44],
        sheetName: monthLabel,
        fileName: `leave_calendar_${monthStr}.xlsx`,
      });
      toast.success(`Downloaded ${rows.length} ${rows.length === 1 ? "request" : "requests"}`);
    } catch {
      toast.error("Could not download the calendar");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 overflow-hidden rounded-[14px] border border-line bg-white text-ink lg:grid-cols-[210px_minmax(0,1fr)] min-[1400px]:grid-cols-[224px_minmax(0,1fr)_clamp(330px,38vw_-_196px,460px)]">
      {/* ── Month, what to show, holidays ── */}
      <aside
        aria-label="Calendar options"
        className="relative order-3 min-w-0 border-t border-line lg:order-1 lg:border-r lg:border-t-0"
      >
        <div className="flex flex-col gap-[14px] px-[14px] py-4 lg:absolute lg:inset-0 lg:overflow-y-auto">
          <div className="hidden flex-col gap-[9px] lg:flex">
            <div className="flex items-center justify-between">
              <strong className="text-[13px] font-semibold">{format(parseISO(`${monthStr}-01`), "MMM yyyy")}</strong>
              <div className="flex gap-1">
                <MonthArrows size="xs" onPrev={onPrev} onNext={onNext} onYear={onYear} />
              </div>
            </div>
            <MiniMonth weeks={weeks} monthStr={monthStr} selectedDate={selectedDate} todayStr={todayStr} onPick={onPick} />
          </div>

          <div className="flex flex-col gap-1.5">
            <SideHeading>Show on calendar</SideHeading>
            {Object.entries(KINDS).map(([kind, look]) => {
              const on = !hidden[kind];
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setHidden((h) => ({ ...h, [kind]: on }))}
                  style={on ? { color: look.color, background: look.background, borderColor: look.borderColor } : undefined}
                  className="flex h-[32px] cursor-pointer items-center gap-[9px] rounded-control-sm border border-line bg-white px-[10px] text-left text-[12.5px] font-semibold text-muted transition-colors"
                >
                  <span
                    style={on ? { background: look.dot, borderColor: look.dot } : undefined}
                    className="grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 border-[#A0A8C0] bg-white text-white"
                  >
                    {on && <Check className="h-[10px] w-[10px]" strokeWidth={3.5} aria-hidden="true" />}
                  </span>
                  {look.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-1.5">
            <SideHeading>Holidays this month</SideHeading>
            {holidays.length === 0 && <p className="text-[12px] text-muted">None this month</p>}
            {holidays.map(([date, h]) => (
              <div key={date} className="flex items-center gap-[10px]">
                <strong
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[13px] font-bold ${
                    h.type === "fixed" ? "bg-[#FCE8EB] text-[#A3142D]" : "bg-[#FFE3CC] text-[#8A3A00]"
                  }`}
                >
                  {Number(date.slice(8))}
                </strong>
                <div className="min-w-0 leading-[1.35]">
                  <p className="text-[12px] font-semibold">{h.name}</p>
                  <p className="text-[11px] text-muted">{h.type === "fixed" ? "Fixed holiday" : "Floater holiday"}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* ── Month grid ── */}
      {/* As tall as the window allows, so every week is on screen; 150px is what sits above and below it. */}
      <section
        aria-label={monthLabel}
        className="order-1 flex min-w-0 flex-col lg:order-2 lg:min-h-[min(calc(100dvh-150px),760px)]"
      >
        <div className="flex min-h-[58px] flex-wrap items-center gap-2 px-4 py-[10px]">
          <h2 className="mr-1.5 text-[17.5px] font-bold tracking-[-0.02em]">{monthLabel}</h2>
          <MonthArrows size="md" onPrev={onPrev} onNext={onNext} onYear={onYear}>
            <Button variant="outline" size="sm" className="!min-h-[30px] !px-[11px] !text-[12.5px]" onClick={() => onPick(todayStr)}>
              Today
            </Button>
          </MonthArrows>
          <div className="ml-auto flex gap-2">
            <ExportButton
              variant="icon"
              className="!h-[35px] !w-[35px]"
              onClick={handleExport}
              isExporting={isExporting}
              disabled={isLoading}
              label="Download calendar"
              title={`Download ${monthLabel} as Excel (.xlsx)`}
            />
            {onAddLeave && (
              <Button className="!min-h-[35px] !px-[12px] !text-[13px]" onClick={onAddLeave}>
                <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                Add Leave
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-[1_0_auto] flex-col overflow-x-auto">
          <div className="flex min-w-[540px] flex-1 flex-col">
            <div className={`${columns} border-y border-line-faint bg-surface-sunken`}>
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, col) => (
                <div key={d} className={`${col > 4 ? "px-2" : "px-[10px]"} py-[7px] text-[12px] font-semibold text-muted`}>
                  {d}
                </div>
              ))}
            </div>

            {weeks.map((week, w) => (
              <div key={week[0]} className={`relative min-h-[100px] flex-1 lg:min-h-[76px] ${columns}`}>
                {week.map((date, col) => {
                  const inMonth = date.startsWith(monthStr);
                  const today = date === todayStr;
                  const selected = date === selectedDate;
                  const total = (eventsByDate[date] || []).length;
                  const more = layout[w].more[col];
                  const h = inMonth ? holidaysMap[date] : null;
                  return (
                    <button
                      key={date}
                      type="button"
                      aria-pressed={selected}
                      aria-label={`${format(parseISO(date), "EEEE d MMMM")}${inMonth && total ? `, ${people(total)}` : ""}${h ? `, ${h.name}` : ""}`}
                      onClick={() => onPick(date)}
                      className={`group flex min-w-0 cursor-pointer flex-col justify-between border-line-faint px-2 pb-[3px] pt-1 text-left [container-type:size] transition-colors focus-visible:outline-offset-[-2px] ${
                        w < weeks.length - 1 ? "border-b" : ""
                      } ${selected ? "bg-[#F3F5FF]" : col > 4 || !inMonth ? "bg-surface hover:bg-surface-head" : "bg-white hover:bg-[#FAFAFE]"}`}
                    >
                      <span className="flex items-center justify-between gap-0.5">
                        <strong
                          className={`grid h-[22px] min-w-[22px] place-items-center rounded-full text-[12px] ${
                            today ? "bg-brand font-bold text-white" : inMonth ? "font-semibold" : "font-normal text-faint"
                          }`}
                        >
                          {Number(date.slice(8))}
                        </strong>
                        {h?.type === "floater" && !hidden.holiday && (
                          <span title={h.name} className="ml-auto min-w-0 truncate rounded-[5px] bg-[#FFE3CC] px-1 py-px text-[10px] font-semibold text-[#8A3A00]">
                            Floater
                          </span>
                        )}
                        {!isLoading && more > 0 && (
                          <span className={`${MORE} hidden shrink-0 [@container_(max-height:89px)]:block`}>
                            +{more}
                            {h?.type === "floater" ? "" : " more"}
                          </span>
                        )}
                      </span>
                      {!isLoading && more > 0 && (
                        <span className={`${MORE} self-start px-[7px] [@container_(max-height:89px)]:hidden`}>
                          +{more} more
                        </span>
                      )}
                    </button>
                  );
                })}

                <div className={`pointer-events-none absolute inset-x-0 top-[29px] auto-rows-[20px] gap-y-[3px] ${columns}`}>
                  {isLoading
                    ? [1, 2, 3, 4, 5].map((c) => (
                        <i key={c} style={{ gridColumn: c, gridRow: 1 }} className="animate-shimmer mx-1 rounded-[6px]" />
                      ))
                    : layout[w].bars.map(({ key, ev, start, span, lane }) => {
                        const look = KINDS[kindOf(ev)];
                        return (
                          <div
                            key={key}
                            style={{
                              gridColumn: `${start + 1} / span ${span}`,
                              gridRow: lane + 1,
                              color: look.color,
                              background: look.background,
                              borderColor: look.borderColor,
                            }}
                            className="mx-1 flex min-w-0 items-center gap-[5px] rounded-[6px] border px-1.5 text-[10.5px] font-semibold"
                          >
                            <i style={{ background: look.dot }} className="h-[5.5px] w-[5.5px] shrink-0 rounded-full" />
                            <span className="truncate">{ev.label}</span>
                            {span > 1 && <span className="ml-auto shrink-0 text-[10px] font-medium">{span} days</span>}
                          </div>
                        );
                      })}
                </div>

                <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${columns}`}>
                  {week.map((date, col) => (
                    <i
                      key={date}
                      className={
                        date === selectedDate
                          ? "z-[2] -ml-px rounded-[6px] border-2 border-brand"
                          : col < 6
                            ? "border-r border-[rgba(65,72,99,.22)]"
                            : ""
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Selected day ── */}
      <aside
        aria-label="Selected day"
        className="relative order-2 min-w-0 border-t border-line lg:order-3 lg:col-span-2 min-[1400px]:col-span-1 min-[1400px]:border-l min-[1400px]:border-t-0"
      >
        {/* Beside the month it scrolls on its own, so a long list never stretches the calendar. */}
        <div className="flex flex-col gap-[13px] p-4 min-[1400px]:absolute min-[1400px]:inset-0">
          <div className="flex shrink-0 items-center gap-[10px]">
            <div className="flex h-[43px] w-[43px] shrink-0 flex-col items-center justify-center rounded-[10px] bg-brand leading-[1.1] text-white">
              <strong className="text-[17.5px] font-bold">{format(day, "d")}</strong>
              <span className="text-[10px] font-semibold">{format(day, "MMM")}</span>
            </div>
            <div className="min-w-0 leading-[1.35]">
              <h2 className="text-[14.5px] font-semibold tracking-[-0.02em]">
                {isToday ? "Today, " : ""}
                {format(day, "EEEE")}
              </h2>
              <p className="text-[12px] text-muted">
                {isLoading ? "Loading..." : dayOff || (events.length ? people(events.length) : "No one away")}
              </p>
            </div>
          </div>

          {holiday?.type === "floater" && !isLoading && (
            <p className="shrink-0 rounded-lg bg-[#FFE3CC] px-[10px] py-1.5 text-[12px] font-semibold text-[#8A3A00]">
              {holiday.name}, floater holiday
            </p>
          )}

          {!isLoading && events.length > 0 && (
            <div className="shrink-0">
              <Segmented
                label="Show requests"
                value={filter}
                onChange={onFilter}
                items={[
                  { key: "all", label: "All", count: events.length },
                  { key: "leaves", label: "Leaves", count: leaves.length },
                  { key: "wfh", label: "WFH", count: wfh.length },
                ]}
              />
            </div>
          )}

          <hr className="shrink-0 border-line" />

          <div className="-mt-0.5 min-h-0 flex-1 space-y-4 overflow-y-auto max-[1399px]:max-h-[420px] min-[1400px]:-mr-2 min-[1400px]:pr-2">
            {!isLoading && shown.length === 0 && (
              <p className="rounded-[10px] bg-surface p-4 text-center text-[12.5px] text-muted">
                {dayOff ? "Everyone is off this day." : events.length ? "No requests of this kind." : "Everyone is expected in the office."}
              </p>
            )}
            {pending.length > 0 && (
              <Section title="Awaiting approval" count={pending.length} tone="amber">
                {pending.map((ev) =>
                  row(
                    ev,
                    <div className="flex shrink-0 gap-2">
                      <IconButton
                        icon={Check}
                        variant="approve"
                        size="md"
                        label={`Approve ${formatDisplayName(ev.employee_name)}`}
                        title="Approve"
                        disabled={busy}
                        onClick={() => onApprove(ev)}
                      />
                      <IconButton
                        icon={X}
                        variant="reject"
                        size="md"
                        label={`Reject ${formatDisplayName(ev.employee_name)}`}
                        title="Reject"
                        disabled={busy}
                        onClick={() => onReject(ev)}
                      />
                    </div>,
                  ),
                )}
              </Section>
            )}
            {onLeave.length > 0 && (
              <Section title="On leave" count={onLeave.length} tone="brand">
                {onLeave.map((ev) => row(ev, <LeaveTypeTag type={ev.leave_type} className="shrink-0" />))}
              </Section>
            )}
            {atHome.length > 0 && (
              <Section title="Work from home" count={atHome.length} tone="violet">
                {atHome.map((ev) => row(ev))}
              </Section>
            )}
          </div>

          {onOpenRequests && (
            <Button variant="outline" className="!min-h-[35px] w-full shrink-0 !text-brand-dark" onClick={openRequests}>
              Open all requests
            </Button>
          )}
        </div>
      </aside>
    </div>
  );
}
