import { addDays, endOfMonth, format, parseISO, startOfMonth, startOfWeek } from "date-fns";

/** Weeks of a "yyyy-MM" month as "yyyy-MM-dd" days, Monday first, padded with the days around it. */
export const weeksOf = (monthStr) => {
  const first = startOfMonth(parseISO(`${monthStr}-01`));
  const last = endOfMonth(first);
  const weeks = [];
  for (let day = startOfWeek(first, { weekStartsOn: 1 }); day <= last; day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => format(addDays(day, i), "yyyy-MM-dd")));
  }
  return weeks;
};
