/**
 * Which days of the month the person checked in, as a Map of "yyyy-MM-dd" to
 * "WFO", "WFH" or "" (checked in, place not known).
 *
 * `record` is the server's own list of [date, mode]. While it is missing (still loading,
 * or a server that does not send it yet) there is only the number of days (`count`) and
 * a few dates (`knownDates`). When that number covers every working day so far, each of
 * those days was a check-in. When it is lower we cannot tell which days were missed, so
 * only the known dates are returned.
 */
export function resolveCheckinDays({ record, workdays, knownDates, count }) {
  if (record) return { days: new Map(record), exact: true };
  const covered = workdays.length > 0 && count >= workdays.length;
  const dates = covered ? [...knownDates, ...workdays] : knownDates;
  return { days: new Map(dates.map((iso) => [iso, ""])), exact: covered };
}
