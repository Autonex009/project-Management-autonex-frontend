/* eslint-disable react/prop-types */
import { useState } from "react";
import { CardHead, DashCard, Glyph, SOFT } from "./dashParts";

const KIND = {
  office: { icon: "build", cls: SOFT.green, text: "in the office" },
  wfh: { icon: "home", cls: SOFT.violet, text: "work from home" },
  leave: { icon: "cal", cls: SOFT.brand, text: "on leave" },
  holiday: { icon: "flag", cls: SOFT.red, text: "holiday" },
};
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function describe(cell, todayText) {
  if (cell.isToday && todayText) return todayText;
  if (cell.holidayName) return `${cell.holidayName} holiday`;
  if (cell.isHalfLeave) return "half day leave";
  if (KIND[cell.type]) return KIND[cell.type].text;
  if (cell.isWeekend) return "weekend";
  if (cell.noCheckin) return "no check-in";
  if (cell.unconfirmed) return "check-in not confirmed";
  return cell.isFuture ? "coming up" : "nothing recorded";
}

/** The month as day tiles; clicking a day describes it in the chip at the top right. */
export default function MonthCard({ title, month, todayText, className, style }) {
  const [picked, setPicked] = useState(null);
  const days = month.cells.filter((c) => !c.empty);
  const selected = days.find((c) => c.iso === picked) || days.find((c) => c.isToday);
  const label = (cell) => `${cell.label}, ${describe(cell, todayText)}`;

  const totals = [
    ["office", "Office", month.officeCount],
    ["wfh", "Work from home", month.wfhCount],
    ["leave", "Leave", month.leaveCount],
    ["holiday", "Holiday", month.holidayCount],
  ];

  return (
    <DashCard tone="brand" className={`gap-[12.8px] ${className}`} style={style}>
      <CardHead
        icon="cal"
        tone="brand"
        title={title}
        subtitle={`${month.totalCheckedIn} ${month.totalCheckedIn === 1 ? "day" : "days"} checked in`}
      >
        <span
          role="status"
          className="rounded-[9px] border border-brand-line bg-[#F3F5FF] px-3 py-[7.2px] text-[12px] font-semibold leading-[1.45] text-brand-dark"
        >
          {selected && label(selected)}
        </span>
      </CardHead>

      <div className="flex flex-1 flex-wrap gap-x-[17.6px] gap-y-[12.8px]">
        <div className="flex min-w-0 flex-col gap-[6.4px]" style={{ flex: "999 1 300px" }}>
          <div className="grid grid-cols-7 gap-1 sm:gap-[5.6px]">
            {WEEKDAYS.map((d) => (
              <span key={d} className="text-center text-[11.2px] font-semibold text-muted">
                {d}
              </span>
            ))}
          </div>
          <div className="grid flex-1 auto-rows-[minmax(37px,1fr)] grid-cols-7 gap-1 sm:gap-[5.6px]">
            {month.cells.map((cell) => {
              if (cell.empty) return <span key={cell.key} />;
              const kind = KIND[cell.type];
              const on = cell.iso === selected?.iso;
              const plain = !kind && !cell.isWeekend;
              return (
                <button
                  key={cell.key}
                  type="button"
                  aria-label={label(cell)}
                  aria-pressed={on}
                  onClick={() => setPicked(cell.iso)}
                  className={`flex min-w-0 items-center justify-center rounded-[9px] border-[1.6px] text-[12.8px] sm:justify-between sm:px-[8.8px] ${
                    cell.isToday ? "font-extrabold" : "font-semibold"
                  } ${kind ? kind.cls : cell.isWeekend ? "bg-surface-sunken text-[#5D657F]" : "bg-white text-muted"} ${
                    on ? "border-brand" : plain ? "border-line" : "border-transparent"
                  }`}
                >
                  {cell.day}
                  {kind && <Glyph name={kind.icon} size={12.8} className="hidden sm:block" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-[6.4px]" style={{ flex: "1 1 160px" }}>
          {totals.map(([type, name, value]) => (
            <div
              key={type}
              className={`flex min-h-[43px] flex-1 items-center gap-[10.4px] rounded-[10px] px-[11.2px] ${KIND[type].cls}`}
            >
              <Glyph name={KIND[type].icon} size={16} />
              <span className="flex-1 text-[12px] font-semibold leading-[1.45]">{name}</span>
              <strong className="text-[17.6px] font-bold tracking-[-.02em]">{value}</strong>
            </div>
          ))}
        </div>
      </div>
    </DashCard>
  );
}
