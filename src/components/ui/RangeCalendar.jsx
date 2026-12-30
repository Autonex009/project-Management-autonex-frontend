/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import { addMonths, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from "lucide-react";
import { weeksOf } from "../../utils/monthWeeks";
import IconButton from "./IconButton";

const show = (date, pattern = "d MMM yyyy") => format(parseISO(date), pattern);

/** "29 Dec 2026", or "28 Dec to 3 Jan 2027" for several days. */
export const spanText = (from, to) => {
  if (from === to) return show(from);
  return `${show(from, from.slice(0, 4) === to.slice(0, 4) ? "d MMM" : "d MMM yyyy")} to ${show(to)}`;
};

/**
 * Small month calendar that picks one day or a range. The first click picks that
 * day, a click on another day makes it a range, and the next click starts again.
 * `from` and `to` are "yyyy-MM-dd", equal for one day and "" when nothing is picked.
 */
export default function RangeCalendar({ from, to, onChange }) {
  const today = format(new Date(), "yyyy-MM-dd");
  const [month, setMonth] = useState((from || today).slice(0, 7));
  const [hovered, setHovered] = useState("");
  const weeks = useMemo(() => weeksOf(month), [month]);

  const oneDay = from && from === to;
  const pick = (date) => {
    if (date === from && oneDay) onChange({ from: "", to: "" });
    else if (oneDay) onChange(date < from ? { from: date, to: from } : { from, to: date });
    else onChange({ from: date, to: date });
    if (!date.startsWith(month)) setMonth(date.slice(0, 7));
  };
  const step = (n) => setMonth(format(addMonths(parseISO(`${month}-01`), n), "yyyy-MM"));

  // While one day is picked, the day under the pointer previews the range.
  const preview = oneDay && hovered;
  const start = preview && hovered < from ? hovered : from;
  const end = preview && hovered > to ? hovered : to;

  return (
    <div className="rounded-[10px] border border-line p-[10px]">
      <div className="mb-1.5 flex items-center justify-between">
        <strong aria-live="polite" className="text-[13px] font-semibold text-ink">
          {show(`${month}-01`, "MMMM yyyy")}
        </strong>
        <div className="flex gap-[5px]">
          <IconButton icon={ChevronsLeft} size="sm" label="Previous year" onClick={() => step(-12)} />
          <IconButton icon={ChevronLeft} size="sm" label="Previous month" onClick={() => step(-1)} />
          <IconButton icon={ChevronRight} size="sm" label="Next month" onClick={() => step(1)} />
          <IconButton icon={ChevronsRight} size="sm" label="Next year" onClick={() => step(12)} />
        </div>
      </div>

      <div className="grid grid-cols-7 gap-y-0.5 text-center" onMouseLeave={() => setHovered("")}>
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
          <span key={d} className="py-[3px] text-[10.5px] font-semibold text-muted">
            {d}
          </span>
        ))}
        {weeks.flat().map((date) => {
          const picked = Boolean(from) && (date === from || date === to);
          const inside = Boolean(from) && start !== end && date >= start && date <= end;
          return (
            <button
              key={date}
              type="button"
              aria-pressed={picked || (Boolean(from) && date > from && date < to)}
              aria-label={show(date, "d MMMM yyyy")}
              onClick={() => pick(date)}
              onMouseEnter={() => setHovered(date)}
              className={`grid h-[27px] cursor-pointer place-items-center ${inside ? "bg-brand-soft" : ""} ${
                inside && date === start ? "rounded-l-full" : ""
              } ${inside && date === end ? "rounded-r-full" : ""}`}
            >
              <span
                className={`grid h-[26px] w-[26px] place-items-center rounded-full border-2 text-[11.5px] transition-colors ${
                  picked
                    ? "border-brand bg-brand font-bold text-white"
                    : date === today
                      ? "border-brand font-bold text-brand-dark"
                      : `border-transparent ${inside ? "" : "hover:bg-surface-head"} ${
                          date.startsWith(month) ? "font-semibold text-ink" : "text-faint"
                        }`
                }`}
              >
                {Number(date.slice(8))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-1.5 flex min-h-[22px] items-center justify-between gap-2 border-t border-line-faint pt-1.5 text-[11.5px]">
        {from ? (
          <>
            <strong className="font-semibold text-brand-dark">{spanText(from, to)}</strong>
            <button
              type="button"
              aria-label="Clear dates"
              onClick={() => onChange({ from: "", to: "" })}
              className="grid h-5 w-5 cursor-pointer place-items-center rounded-md text-muted transition-colors hover:bg-surface-head hover:text-ink"
            >
              <X className="h-3 w-3" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </>
        ) : (
          <span className="text-muted">Click one day, or two for a range</span>
        )}
      </div>
    </div>
  );
}
