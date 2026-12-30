import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Home,
  Plus,
  Send,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { leaveApi, wfhApi } from "../services/api";
import { formatDisplayName } from "../utils/displayName";
import { RAZORPAY_NEGATIVE_BALANCE_NOTE } from "../utils/leaveTypes";
import ConfirmDialog from "./ui/ConfirmDialog";

const MINI_DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const FULL_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function toYMD(y, m, d) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function buildMondayFirstGrid(year, month) {
  const firstOfMonth = new Date(year, month - 1, 1);
  // Convert Sun=0..Sat=6 -> Mon=0..Sun=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const prevMonthDays = new Date(year, month - 1, 0).getDate();

  const cells = [];

  for (let i = startOffset - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    const prevDate = new Date(year, month - 2, day);
    cells.push({
      day,
      inMonth: false,
      dateStr: toYMD(prevDate.getFullYear(), prevDate.getMonth() + 1, day),
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({
      day,
      inMonth: true,
      dateStr: toYMD(year, month, day),
    });
  }

  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    const nextDate = new Date(year, month, nextDay);
    cells.push({
      day: nextDay,
      inMonth: false,
      dateStr: toYMD(nextDate.getFullYear(), nextDate.getMonth() + 1, nextDay),
    });
    nextDay++;
  }

  return cells;
}

const LEAVE_LABELS = {
  paid: "Paid leave",
  casual_sick: "Casual/Sick",
  floater: "Floater leave",
  first_half: "Half day leave",
  second_half: "Half day leave",
  half_day: "Half day leave",
};

export default function EmployeeLeaveCalendarView({
  year,
  setYear,
  month,
  setMonth,
  todayStr,
  holidaysMap,
  eventsByDate,
  isLoading,
  selectedStart,
  setSelectedStart,
  selectedEnd,
  setSelectedEnd,
  hoverDate,
  setHoverDate,
  leaveType,
  setLeaveType,
  reason,
  setReason,
  handleCellClick,
  handleApplySubmit,
  isSubmitDisabled,
  validationError,
  workingDays,
  nonWorkingDays,
  isSingleDay,
  effectiveEnd,
  selfEventsOnSelectedDate,
  showApplyFormWithExisting,
  setShowApplyFormWithExisting,
  floaterDatesForYear,
  isFloaterType,
  createLeaveMutation,
  createWfhMutation,
  deleteLeaveMutation,
  deleteWfhMutation,
  deleteConfirmTarget,
  setDeleteConfirmTarget,
  isSelfEvent,
  employeeId,
}) {
  const [showFilters, setShowFilters] = useState({
    leave: true,
    wfh: true,
    pending: true,
    holiday: true,
  });

  const { data: serverBalances } = useQuery({
    queryKey: ["leave-balances", employeeId],
    queryFn: () => leaveApi.getBalances({ employee_id: employeeId }),
    enabled: Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const { data: myLeavesData } = useQuery({
    queryKey: ["my-leaves", employeeId],
    queryFn: () => leaveApi.getAll({ employee_id: employeeId }),
    enabled: Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const { data: myWfhData } = useQuery({
    queryKey: ["my-wfh", employeeId],
    queryFn: () => wfhApi.getAll({ employee_id: employeeId }),
    enabled: Boolean(employeeId),
    staleTime: 60 * 1000,
  });

  const paidRemaining = serverBalances?.paid?.remaining;
  const paidQuota = serverBalances?.paid?.quota ?? 2;
  const floaterRemaining = serverBalances?.floater?.remaining;
  const floaterQuota = serverBalances?.floater?.quota ?? 2;

  const wfhList = useMemo(
    () => (Array.isArray(myWfhData) ? myWfhData : myWfhData?.items || []),
    [myWfhData],
  );
  const wfhUsedThisMonth = useMemo(() => {
    const prefix = todayStr.slice(0, 7);
    return wfhList.filter(
      (w) => (w.wfh_date || "").startsWith(prefix) && w.status === "approved",
    ).length;
  }, [wfhList, todayStr]);
  const wfhQuota = serverBalances?.wfh?.quota ?? 4;
  const wfhRemaining =
    serverBalances?.wfh?.remaining ?? Math.max(0, wfhQuota - wfhUsedThisMonth);

  const pendingAwaitingList = useMemo(() => {
    const leaves = (Array.isArray(myLeavesData) ? myLeavesData : myLeavesData?.items || [])
      .filter((l) => (l.status || "pending") === "pending")
      .map((l) => ({
        kind: "leave",
        id: l.id,
        title: LEAVE_LABELS[l.leave_type] || "Leave",
        dateStr: (l.start_date || "").slice(0, 10),
        start_date: l.start_date,
      }));
    const wfhs = wfhList
      .filter((w) => (w.status || "pending") === "pending")
      .map((w) => ({
        kind: "wfh",
        id: w.id,
        title: "Work from home",
        dateStr: (w.wfh_date || "").slice(0, 10),
        wfh_date: w.wfh_date,
      }));
    return [...leaves, ...wfhs].sort((a, b) => b.dateStr.localeCompare(a.dateStr));
  }, [myLeavesData, wfhList]);

  const todayEvents = eventsByDate[todayStr] || [];
  const todaySelfWfh = todayEvents.some((ev) => isSelfEvent(ev) && ev.kind === "wfh" && ev.status === "approved");
  const todaySelfLeave = todayEvents.some((ev) => isSelfEvent(ev) && ev.kind !== "wfh" && ev.status === "approved");
  const todaySubtitle = todaySelfWfh
    ? "Work from home"
    : todaySelfLeave
    ? "On leave"
    : "Click a date to apply";

  const monthLabel = format(new Date(year, month - 1, 1), "MMMM yyyy");
  const gridCells = useMemo(() => buildMondayFirstGrid(year, month), [year, month]);

  const prevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = new Date();
    setYear(now.getFullYear());
    setMonth(now.getMonth() + 1);
  };

  const holidaysThisMonth = useMemo(() => {
    const prefix = `${year}-${String(month).padStart(2, "0")}-`;
    return Object.entries(holidaysMap || {})
      .filter(([dateStr]) => dateStr.startsWith(prefix))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateStr, info]) => ({
        dateStr,
        day: Number(dateStr.slice(8, 10)),
        name: info.name,
        type: info.type,
      }));
  }, [holidaysMap, year, month]);

  const toggleFilter = (key) => {
    setShowFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Format date badge in right panel ("30–31 Dec" / "Wed to Thu")
  const headerBadge = useMemo(() => {
    if (!selectedStart) return null;
    const startObj = parseISO(selectedStart);
    const endObj = parseISO(effectiveEnd || selectedStart);
    const startDay = format(startObj, "d");
    const endDay = format(endObj, "d");
    const monthShort = format(startObj, "MMM");
    const dayRange = isSingleDay
      ? format(startObj, "EEEE")
      : `${format(startObj, "EEE")} to ${format(endObj, "EEE")}`;
    const numRange = isSingleDay ? startDay : `${startDay}–${endDay}`;
    return { numRange, monthShort, dayRange };
  }, [selectedStart, effectiveEnd, isSingleDay]);

  const optionCards = [
    {
      value: "paid",
      label: "Paid leave",
      icon: Calendar,
      leftText: paidRemaining != null ? `${paidRemaining} left` : null,
      activeIconClass: "text-brand",
    },
    {
      value: "floater",
      label: "Floater leave",
      icon: Star,
      leftText: floaterRemaining != null ? `${floaterRemaining} left` : null,
      activeIconClass: "text-[#C46A00]",
    },
    {
      value: "wfh",
      label: "Work from home",
      icon: Home,
      leftText: wfhRemaining != null ? `${wfhRemaining} left` : null,
      activeIconClass: "text-[#6D45DB]",
    },
  ];

  const filterButtons = [
    {
      key: "leave",
      label: "Leave",
      activeClass: "bg-indigo-50 border-indigo-200 text-brand-dark",
      dotClass: "bg-brand text-white",
    },
    {
      key: "wfh",
      label: "Work from home",
      activeClass: "bg-violet-50 border-violet-200 text-[#5230B0]",
      dotClass: "bg-[#6D45DB] text-white",
    },
    {
      key: "pending",
      label: "Awaiting approval",
      activeClass: "bg-amber-50 border-amber-200 text-[#6B4100]",
      dotClass: "bg-[#F2A51F] text-white",
    },
    {
      key: "holiday",
      label: "Holiday",
      activeClass: "bg-rose-50 border-rose-200 text-[#A3142D]",
      dotClass: "bg-[#D12F49] text-white",
    },
  ];

  return (
    <div className="bg-white rounded-2xl border border-line overflow-hidden grid grid-cols-1 lg:grid-cols-[232px_minmax(0,1fr)_310px]">
      {/* ── LEFT SIDEBAR: Mini calendar, filters, holidays ── */}
      <aside className="border-b lg:border-b-0 lg:border-r border-line p-4 flex flex-col gap-5">
        {/* Mini Calendar */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[13.5px] font-bold text-ink">{format(new Date(year, month - 1, 1), "MMM yyyy")}</h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setYear((y) => y - 1)}
                className="h-6 w-6 rounded-control-sm border border-line bg-white hover:bg-surface grid place-items-center text-ink transition-colors cursor-pointer"
                aria-label="Previous year"
              >
                <ChevronsLeft className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={prevMonth}
                className="h-6 w-6 rounded-control-sm border border-line bg-white hover:bg-surface grid place-items-center text-ink transition-colors cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={nextMonth}
                className="h-6 w-6 rounded-control-sm border border-line bg-white hover:bg-surface grid place-items-center text-ink transition-colors cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => setYear((y) => y + 1)}
                className="h-6 w-6 rounded-control-sm border border-line bg-white hover:bg-surface grid place-items-center text-ink transition-colors cursor-pointer"
                aria-label="Next year"
              >
                <ChevronsRight className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-y-1 text-center">
            {MINI_DAYS.map((d) => (
              <span key={d} className="text-[11px] font-medium text-muted py-1">
                {d}
              </span>
            ))}
            {gridCells.map((cell) => {
              const isToday = cell.dateStr === todayStr;
              const isSelected =
                Boolean(selectedStart) &&
                (cell.dateStr === selectedStart ||
                  (effectiveEnd &&
                    cell.dateStr >= selectedStart &&
                    cell.dateStr <= effectiveEnd));

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => handleCellClick(cell.dateStr)}
                  className={`mx-auto h-7 w-7 rounded-full text-[12px] tabular-nums transition-colors cursor-pointer grid place-items-center ${
                    isToday
                      ? "bg-brand font-bold text-white"
                      : isSelected
                      ? "border border-brand bg-indigo-50 font-semibold text-brand-dark"
                      : cell.inMonth
                      ? "font-medium text-ink hover:bg-surface-head"
                      : "text-faint hover:bg-surface"
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>

        {/* Show on calendar */}
        <div>
          <h4 className="text-[12.5px] font-semibold text-muted mb-2">
            Show on calendar
          </h4>
          <div className="flex flex-col gap-2">
            {filterButtons.map((f) => {
              const on = showFilters[f.key];
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => toggleFilter(f.key)}
                  aria-pressed={on}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border text-[13px] font-semibold transition-all cursor-pointer text-left ${
                    on
                      ? f.activeClass
                      : "bg-white border-line text-muted opacity-65 hover:opacity-100"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full grid place-items-center shrink-0 ${
                      on ? f.dotClass : "bg-surface-head text-muted"
                    }`}
                  >
                    {on && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                  </span>
                  <span className="truncate">{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Holidays this month */}
        <div>
          <h4 className="text-[12.5px] font-semibold text-muted mb-2.5">
            Holidays this month
          </h4>
          {holidaysThisMonth.length === 0 ? (
            <p className="text-[12px] text-faint">No holidays this month</p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {holidaysThisMonth.map((h) => {
                const isFloater = h.type === "floater";
                return (
                  <button
                    key={h.dateStr}
                    type="button"
                    onClick={() => handleCellClick(h.dateStr)}
                    className="flex items-center gap-2.5 text-left group cursor-pointer"
                  >
                    <span
                      className={`h-8 w-8 rounded-lg grid place-items-center text-[13px] font-bold tabular-nums shrink-0 ${
                        isFloater
                          ? "bg-amber-100 text-[#6B4100]"
                          : "bg-rose-100 text-[#A3142D]"
                      }`}
                    >
                      {h.day}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-ink truncate group-hover:text-brand transition-colors">
                        {formatDisplayName(h.name)}
                      </p>
                      <p className="text-[11.5px] text-muted">
                        {isFloater ? "Floater holiday" : "Fixed holiday"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* ── CENTER: Main Calendar Grid ── */}
      <section className="border-b lg:border-b-0 lg:border-r border-line flex flex-col min-w-0">
        {/* Calendar Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-line">
          <div className="flex items-center gap-3">
            <h2 className="text-[18px] font-bold text-ink tracking-tight">
              {monthLabel}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setYear((y) => y - 1)}
                className="h-8 w-8 rounded-control-sm border border-line bg-white hover:bg-surface grid place-items-center text-ink transition-colors cursor-pointer"
                aria-label="Previous year"
              >
                <ChevronsLeft className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={prevMonth}
                className="h-8 w-8 rounded-control-sm border border-line bg-white hover:bg-surface grid place-items-center text-ink transition-colors cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="h-8 px-3 rounded-control-sm border border-line bg-white hover:bg-surface text-[13px] font-semibold text-ink transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={nextMonth}
                className="h-8 w-8 rounded-control-sm border border-line bg-white hover:bg-surface grid place-items-center text-ink transition-colors cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => setYear((y) => y + 1)}
                className="h-8 w-8 rounded-control-sm border border-line bg-white hover:bg-surface grid place-items-center text-ink transition-colors cursor-pointer"
                aria-label="Next year"
              >
                <ChevronsRight className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>

          <span className="text-[12.5px] text-muted">
            Click a date, then a second date for a range
          </span>
        </div>

        {/* Day-of-Week Header */}
        <div className="grid grid-cols-7 bg-surface-head border-b border-line">
          {FULL_DAYS.map((d) => (
            <div
              key={d}
              className="px-3 py-2 text-[12px] font-semibold text-muted"
            >
              {d}
            </div>
          ))}
        </div>

        {/* Calendar Cells */}
        {isLoading ? (
          <div className="flex-1 min-h-[480px] flex flex-col items-center justify-center text-muted text-sm gap-2">
            <div className="w-7 h-7 border-2 border-line border-t-brand rounded-full animate-spin" />
            <span>Loading calendar...</span>
          </div>
        ) : (
          <div className="grid grid-cols-7 flex-1">
            {gridCells.map((cell, idx) => {
              const dateStr = cell.dateStr;
              const isToday = dateStr === todayStr;
              const holiday = holidaysMap?.[dateStr];
              const isFixed = holiday?.type === "fixed";
              const isFloater = holiday?.type === "floater";

              const isSelectedStart = Boolean(selectedStart) && dateStr === selectedStart;
              const isSelectedEnd = Boolean(selectedEnd) && dateStr === selectedEnd;
              const isSelectedRange =
                Boolean(selectedStart && selectedEnd) &&
                dateStr >= selectedStart &&
                dateStr <= selectedEnd;
              const isSelectedSingle = isSelectedStart && !selectedEnd;

              const isHoverPreview =
                Boolean(
                  selectedStart &&
                    !selectedEnd &&
                    hoverDate &&
                    hoverDate !== selectedStart,
                ) &&
                ((hoverDate > selectedStart &&
                  dateStr > selectedStart &&
                  dateStr <= hoverDate) ||
                  (hoverDate < selectedStart &&
                    dateStr >= hoverDate &&
                    dateStr < selectedStart));

              const rawEvents = (eventsByDate[dateStr] || []).filter((ev) => {
                if (ev.status === "rejected") return false;
                if (ev.status === "pending") return showFilters.pending;
                if (ev.kind === "wfh") return showFilters.wfh;
                return showFilters.leave;
              });

              const isRightEdge = (idx + 1) % 7 === 0;

              return (
                <div
                  key={dateStr}
                  onClick={() => handleCellClick(dateStr)}
                  onMouseEnter={() => {
                    if (selectedStart && !selectedEnd) {
                      setHoverDate(dateStr);
                    }
                  }}
                  onMouseLeave={() => {
                    if (hoverDate) setHoverDate(null);
                  }}
                  className={`min-h-[104px] p-2 flex flex-col gap-1.5 border-b border-line-soft transition-colors cursor-pointer select-none ${
                    !isRightEdge ? "border-r border-line-soft" : ""
                  } ${
                    isSelectedSingle || isSelectedRange
                      ? "bg-indigo-50/70 ring-2 ring-inset ring-brand z-10"
                      : isHoverPreview
                      ? "bg-indigo-50/40"
                      : "bg-white hover:bg-surface/60"
                  }`}
                >
                  {/* Top row: Day number + Floater badge */}
                  <div className="flex items-center justify-between gap-1">
                    {isToday ? (
                      <span className="h-6 w-6 rounded-full bg-brand text-white text-[12.5px] font-bold grid place-items-center tabular-nums">
                        {cell.day}
                      </span>
                    ) : (
                      <span
                        className={`text-[13px] font-semibold tabular-nums ${
                          cell.inMonth ? "text-ink" : "text-faint"
                        }`}
                      >
                        {cell.day}
                      </span>
                    )}

                    {showFilters.holiday && isFloater && (
                      <span className="rounded-md bg-amber-100 border border-amber-200 px-1.5 py-0.5 text-[10.5px] font-semibold text-[#6B4100]">
                        Floater
                      </span>
                    )}
                  </div>

                  {/* Event pills */}
                  <div className="flex flex-col gap-1 min-w-0">
                    {showFilters.holiday && isFixed && (
                      <div className="flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11.5px] font-semibold text-[#A3142D] truncate">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#D12F49] shrink-0" />
                        <span className="truncate">{formatDisplayName(holiday.name)}</span>
                      </div>
                    )}

                    {rawEvents.slice(0, 2).map((ev, ei) => {
                      const isPending = ev.status === "pending";
                      const isWfh = ev.kind === "wfh";
                      const label = isWfh
                        ? "WFH"
                        : ev.is_half_day
                        ? "Half day leave"
                        : LEAVE_LABELS[ev.leave_type] || "Leave";

                      const pillClass = isPending
                        ? "border-amber-200 bg-amber-50 text-[#6B4100]"
                        : isWfh
                        ? "border-violet-200 bg-violet-50 text-[#5230B0]"
                        : "border-indigo-200 bg-indigo-50 text-brand-dark";

                      const dotClass = isPending
                        ? "bg-[#F2A51F]"
                        : isWfh
                        ? "bg-[#6D45DB]"
                        : "bg-brand";

                      return (
                        <div
                          key={`${ev.kind}-${ev.id || ei}`}
                          className={`flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11.5px] font-semibold truncate ${pillClass}`}
                          title={isSelfEvent(ev) ? label : `${formatDisplayName(ev.employee_name)}: ${label}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotClass}`} />
                          <span className="truncate">{label}</span>
                        </div>
                      );
                    })}

                    {rawEvents.length > 2 && (
                      <span className="text-[11px] font-semibold text-muted px-1">
                        +{rawEvents.length - 2} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── RIGHT PANEL: Apply for Leave / WFH ── */}
      <aside className="p-4 flex flex-col gap-4 bg-white">
        {!selectedStart ? (
          <div className="flex flex-col gap-5">
            {/* Today header */}
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-brand text-white px-3 py-2 text-center shrink-0 min-w-[54px]">
                <div className="text-[16px] font-bold leading-tight tabular-nums">
                  {format(parseISO(todayStr), "d")}
                </div>
                <div className="text-[11px] font-medium opacity-90">
                  {format(parseISO(todayStr), "MMM")}
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-[14.5px] font-bold text-ink truncate">
                  Today, {format(parseISO(todayStr), "EEEE")}
                </p>
                <p className="text-[12.5px] text-muted truncate">
                  {todaySubtitle}
                </p>
              </div>
            </div>

            {/* Pick a date prompt */}
            <div className="rounded-xl border border-dashed border-brand/40 bg-indigo-50/40 p-3 flex items-center gap-3">
              <Calendar className="h-4 w-4 text-brand shrink-0" strokeWidth={2} />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-ink">
                  Pick a date to apply
                </p>
                <p className="text-[12px] text-muted">
                  For leave or work from home
                </p>
              </div>
            </div>

            {/* My balance */}
            <div className="space-y-3">
              <h4 className="text-[12.5px] font-semibold text-muted">
                My balance
              </h4>
              {[
                {
                  label: "Paid leave",
                  icon: Calendar,
                  remaining: paidRemaining ?? 0,
                  quota: paidQuota,
                  barColor: "bg-brand",
                  iconClass: "text-brand",
                },
                {
                  label: "Floater leave",
                  icon: Star,
                  remaining: floaterRemaining ?? 0,
                  quota: floaterQuota,
                  barColor: "bg-[#C46A00]",
                  iconClass: "text-[#C46A00]",
                },
                {
                  label: "Work from home",
                  icon: Home,
                  remaining: wfhRemaining ?? 0,
                  quota: wfhQuota,
                  barColor: "bg-[#6D45DB]",
                  iconClass: "text-[#6D45DB]",
                },
              ].map((item) => {
                const Icon = item.icon;
                const pct = item.quota > 0 ? Math.min(100, Math.max(0, (item.remaining / item.quota) * 100)) : 0;
                return (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="inline-flex items-center gap-2 font-semibold text-ink">
                        <Icon className={`h-3.5 w-3.5 ${item.iconClass}`} strokeWidth={2} />
                        <span>{item.label}</span>
                      </span>
                      <span className="text-[12.5px] text-muted tabular-nums">
                        <b className="font-bold text-ink">{item.remaining}</b> of {item.quota} left
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-surface-head overflow-hidden">
                      <div
                        className={`h-full rounded-full ${item.barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Awaiting approval */}
            {pendingAwaitingList.length > 0 && (
              <div className="space-y-2.5 pt-1 border-t border-line-soft">
                <div className="flex items-center justify-between pt-2">
                  <h4 className="text-[12.5px] font-semibold text-muted">
                    Awaiting approval
                  </h4>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-[#6B4100] tabular-nums">
                    {pendingAwaitingList.length}
                  </span>
                </div>
                <div className="flex flex-col gap-2 max-h-[210px] overflow-y-auto slick-scrollbar">
                  {pendingAwaitingList.map((req) => {
                    const hasPassed = req.dateStr && req.dateStr < todayStr;
                    const dateLabel = req.dateStr
                      ? format(parseISO(req.dateStr), "d MMM")
                      : "—";
                    return (
                      <div
                        key={`${req.kind}-${req.id}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-7 w-7 rounded-lg bg-violet-50 text-[#6D45DB] grid place-items-center shrink-0">
                            {req.kind === "wfh" ? (
                              <Home className="h-3.5 w-3.5" strokeWidth={2} />
                            ) : (
                              <Calendar className="h-3.5 w-3.5" strokeWidth={2} />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[12.5px] font-semibold text-ink truncate">
                              {req.title}
                            </p>
                            <p className="text-[11.5px] text-muted truncate">
                              {dateLabel}
                              {hasPassed ? ", date has passed" : ""}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmTarget(req)}
                          className="rounded-lg border border-line bg-white px-2.5 py-1 text-[12px] font-semibold text-ink hover:bg-rose-50 hover:text-[#B01732] hover:border-rose-200 transition-colors cursor-pointer shrink-0"
                        >
                          Cancel
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Selected Date Badge Header */}
            {headerBadge && (
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-brand text-white px-3 py-2 text-center shrink-0 min-w-[60px]">
                  <div className="text-[15px] font-bold leading-tight tabular-nums">
                    {headerBadge.numRange}
                  </div>
                  <div className="text-[11px] font-medium opacity-90">
                    {headerBadge.monthShort}
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="text-[14.5px] font-bold text-ink truncate">
                    {headerBadge.dayRange}
                  </p>
                  <p className="text-[12.5px] text-muted">
                    {workingDays} working day{workingDays !== 1 ? "s" : ""}
                    {nonWorkingDays > 0 ? ` (${nonWorkingDays} skipped)` : ""}
                  </p>
                </div>
              </div>
            )}

            {/* Existing Requests on Selected Date */}
            {selfEventsOnSelectedDate.length > 0 && (
              <div className="space-y-2 pb-3 border-b border-line-soft">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-muted">
                    Existing request{selfEventsOnSelectedDate.length > 1 ? "s" : ""}
                  </span>
                </div>
                {selfEventsOnSelectedDate.map((req) => {
                  const isReqWfh = req.kind === "wfh";
                  const isReqPending = req.status === "pending";
                  return (
                    <div
                      key={`${req.kind}-${req.id}`}
                      className="rounded-xl border border-line bg-surface p-2.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-ink">
                          {isReqWfh ? "Work from home" : LEAVE_LABELS[req.leave_type] || "Leave"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                            isReqPending
                              ? "bg-amber-100 text-[#6B4100]"
                              : req.status === "approved"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-[#A3142D]"
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                      {req.reason && (
                        <p className="text-[12px] text-muted line-clamp-2">
                          {req.reason}
                        </p>
                      )}
                      {isReqPending && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmTarget(req)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#B01732] hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" /> Withdraw
                        </button>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setShowApplyFormWithExisting((v) => !v)}
                  className="w-full py-1.5 px-3 rounded-lg border border-line bg-white hover:bg-surface text-[12px] font-semibold text-ink flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Plus className="h-3.5 w-3.5 text-brand" />
                    {showApplyFormWithExisting ? "Hide form" : "Submit another request"}
                  </span>
                </button>
              </div>
            )}

            {/* Apply Form */}
            {(selfEventsOnSelectedDate.length === 0 || showApplyFormWithExisting) && (
              <form onSubmit={handleApplySubmit} className="flex flex-col gap-3.5">
                <div>
                  <label className="block text-[12.5px] font-semibold text-muted mb-2">
                    What do you need?
                  </label>
                  <div className="flex flex-col gap-2">
                    {optionCards.map((opt) => {
                      const Icon = opt.icon;
                      const active = leaveType === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setLeaveType(opt.value)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? "border-2 border-brand bg-white ring-2 ring-brand/10"
                              : "border-line bg-white hover:bg-surface"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active ? opt.activeIconClass : "text-muted"
                              }`}
                              strokeWidth={2}
                            />
                            <span className="text-[13.5px] font-semibold text-ink truncate">
                              {opt.label}
                            </span>
                          </span>
                          {opt.leftText && (
                            <span className="text-[12px] text-muted shrink-0 tabular-nums">
                              {opt.leftText}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Floater quick picker */}
                {isFloaterType && floaterDatesForYear?.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5">
                    <p className="text-[11.5px] font-semibold text-[#6B4100] mb-1.5 flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-[#C46A00]" />
                      Approved {year} floater dates
                    </p>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto slick-scrollbar">
                      {floaterDatesForYear.map((d) => (
                        <button
                          key={d.date}
                          type="button"
                          onClick={() => {
                            setSelectedStart(d.date);
                            setSelectedEnd(d.date);
                            const [fYear, fMonth] = d.date.split("-").map(Number);
                            if (fYear !== year || fMonth !== month) {
                              setYear(fYear);
                              setMonth(fMonth);
                            }
                          }}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                            selectedStart === d.date
                              ? "bg-[#C46A00] text-white"
                              : "bg-white border border-amber-300 text-[#6B4100] hover:bg-amber-100"
                          }`}
                        >
                          {d.date.slice(5)} · {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[12.5px] font-semibold text-muted mb-1.5">
                    Reason
                  </label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Short trip"
                    rows={3}
                    className="w-full rounded-xl border border-line bg-white p-3 text-[13.5px] text-ink placeholder:text-faint outline-none focus:border-brand focus:ring-[3px] focus:ring-brand/20 resize-none"
                  />
                </div>

                {validationError && (
                  <div className="flex gap-2 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-[#A3142D] text-[12px] font-medium items-start">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{validationError}</span>
                  </div>
                )}

                {leaveType && leaveType !== "wfh" && !validationError && (
                  <p className="text-[11.5px] text-muted leading-relaxed">
                    {RAZORPAY_NEGATIVE_BALANCE_NOTE}
                  </p>
                )}

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStart(null);
                      setSelectedEnd(null);
                      setHoverDate(null);
                      setLeaveType("");
                      setReason("");
                    }}
                    className="h-[40px] px-4 rounded-control border border-line bg-white text-[13.5px] font-semibold text-ink hover:bg-surface transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitDisabled}
                    className="flex-1 h-[40px] rounded-xl bg-brand text-white text-[13.5px] font-semibold hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                  >
                    <span>
                      {createLeaveMutation.isPending || createWfhMutation.isPending
                        ? "Sending..."
                        : "Send request"}
                    </span>
                    <Send className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </aside>

      {/* Confirm Dialog for Withdrawing/Cancelling Request */}
      <ConfirmDialog
        isOpen={deleteConfirmTarget !== null}
        onClose={() => setDeleteConfirmTarget(null)}
        onConfirm={() => {
          if (!deleteConfirmTarget) return;
          if (deleteConfirmTarget.kind === "wfh") {
            deleteWfhMutation.mutate(deleteConfirmTarget.id);
          } else {
            deleteLeaveMutation.mutate(deleteConfirmTarget.id);
          }
        }}
        title={`Withdraw ${deleteConfirmTarget?.kind === "wfh" ? "WFH" : "Leave"} Request`}
        message={`Are you sure you want to withdraw your ${
          deleteConfirmTarget?.kind === "wfh" ? "WFH" : "leave"
        } request for ${
          deleteConfirmTarget?.start_date ||
          deleteConfirmTarget?.wfh_date ||
          deleteConfirmTarget?.date ||
          selectedStart
        }?`}
        variant="danger"
        confirmText="Withdraw"
        isPending={deleteLeaveMutation.isPending || deleteWfhMutation.isPending}
      />
    </div>
  );
}
