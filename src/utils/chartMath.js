import { format, parseISO } from "date-fns";

/** S-curve between neighbours: never dips below zero or overshoots a peak. */
export const smoothLine = (points) =>
  points.reduce((path, [x, y], i) => {
    if (i === 0) return `M${x} ${y}`;
    const [px, py] = points[i - 1];
    const mid = (px + x) / 2;
    return `${path}C${mid} ${py} ${mid} ${y} ${x} ${y}`;
  }, "");

/**
 * Round axis for values up to `max`, split into at most `parts` steps. A value a
 * hair over a gridline (40.1 on a 0-40 axis) does not add a whole extra step.
 */
export const niceAxis = (max, parts, slack = 0) => {
  const peak = Math.max(Number(max) || 0, 1);
  const unit = 10 ** Math.floor(Math.log10(peak / parts));
  const step = [1, 2, 5, 10, 20, 50, 100].map((n) => n * unit).find((n) => Math.ceil(peak / n - slack) <= parts);
  const count = Math.max(1, Math.ceil(peak / step - slack));
  return { step, count, top: step * count };
};

/** Up to `max` evenly spaced indexes, first and last included. */
export const tickIndexes = (length, max = 5) => {
  if (length <= max) return Array.from({ length }, (_, i) => i);
  return Array.from({ length: max }, (_, i) => Math.round((i / (max - 1)) * (length - 1)));
};

export const dayLabel = (value) => {
  try {
    return format(parseISO(value), "d MMM");
  } catch {
    return value || "";
  }
};

export const hoursOf = (row) => Number(row?.hours ?? row?.platform_hours ?? 0) || 0;

export const oneDecimal = (n) => Math.round((Number(n) || 0) * 10) / 10;
