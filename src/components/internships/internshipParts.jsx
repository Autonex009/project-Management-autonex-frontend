/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { addMonths, differenceInCalendarDays, format, parseISO } from "date-fns";
import { Glyph } from "../employee/dashParts";
import { formatDisplayName } from "../../utils/displayName";
import UserAvatar from "../ui/UserAvatar";

// Every size here is the design's size x 0.8.

export const isoDay = (date) => format(date, "yyyy-MM-dd");
/** Today in India, whatever the computer's own time zone is. */
export const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
export const longDate = (iso) => format(parseISO(iso), "d MMM yyyy");
export const shortDate = (iso) => format(parseISO(iso), "d MMM");
/** Stays on the last day of a shorter month: 31 Jan + 1 month is 28 Feb. */
export const monthsAfter = (iso, months) => isoDay(addMonths(parseISO(iso), months));
export const daysLeft = (iso) => (iso ? differenceInCalendarDays(parseISO(iso), parseISO(todayIST())) : null);

export const daysWords = (n) => {
  if (n === null) return "No end date";
  if (n === 0) return "Ends today";
  const days = `${Math.abs(n)} ${Math.abs(n) === 1 ? "day" : "days"}`;
  return n < 0 ? `Ended ${days} ago` : `${days} left`;
};
export const daysColour = (n) => (n === null ? "#5230B0" : n < 0 ? "#A3142D" : n <= 7 ? "#8F5200" : "#075A44");

/** The three outcomes, by the name the server uses. `row` is the word in the table. */
export const KINDS = {
  extend: {
    label: "Extend", row: "Extend", icon: "retry", dark: "#2733C2", solid: "#3442D9", soft: "#EBEDFD", dateLabel: "New end date",
    steps: ["Talk with the manager", "Send extension letter", "Get it signed"],
  },
  full_time: {
    label: "Make full-time", row: "Full-time", icon: "case", dark: "#075A44", solid: "#0B7D62", soft: "#DFF4EB", dateLabel: "Full-time from",
    steps: ["Talk with the manager", "Send offer letter", "Get it signed"],
  },
  end: {
    label: "End internship", row: "End", icon: "out", dark: "#A3142D", solid: "#D12F49", soft: "#FCE8EB", dateLabel: "Last working day",
    steps: ["Exit talk", "Give experience letter", "Close portal access"],
  },
};

export const FOOT_BUTTON = "!h-[38.4px] !min-h-0 !px-[17.6px] !text-[12.8px]";

export const Tick = ({ on, colour }) => (
  <span
    className="grid h-5 w-5 shrink-0 place-items-center rounded-[6.4px] border-[1.6px] text-white transition-colors"
    style={{ borderColor: on ? colour : "#A9B0C6", background: on ? colour : "#fff" }}
  >
    {on && <Glyph name="check" size={11.2} />}
  </span>
);

/** Name, picture and days left at the top of a window. */
export function PersonHead({ intern }) {
  const left = daysLeft(intern.end_date);
  return (
    <div className="flex items-center gap-[11.2px]">
      <UserAvatar src={intern.avatar_url} name={formatDisplayName(intern.name)} size="h-10 w-10 text-[14.4px]" rounded="rounded-[12.8px]" imgClassName="ring-0" fallbackClassName="!border-0 !bg-brand !text-white font-bold ring-0" />
      <div className="min-w-0 leading-[1.35]">
        <h2 title={intern.name} className="truncate !text-[17.6px] tracking-[-.035em]">{formatDisplayName(intern.name)}</h2>
        <span className="block truncate text-[12.8px] font-semibold" style={{ color: daysColour(left) }}>
          {left === null ? "No end date yet" : `${daysWords(left)}, ${longDate(intern.end_date)}`}
          {intern.note && <span className="font-normal text-muted">{` (note: ${intern.note})`}</span>}
        </span>
      </div>
    </div>
  );
}

export const problemText = (err, fallback) => {
  const detail = err?.response?.data?.detail;
  if (Array.isArray(detail)) return detail[0]?.msg || fallback;
  return typeof detail === "string" ? detail : fallback;
};
