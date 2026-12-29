import { format } from "date-fns";

const toDate = (value) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

/** "10 Dec 2026, 11:59 pm" */
export const formatWhen = (value) => {
  const d = toDate(value);
  return d ? format(d, "d MMM yyyy, h:mm aaa") : "";
};

export const formatPercent = (value) =>
  value === null || value === undefined ? "-" : `${Number(Number(value).toFixed(1))}%`;

/** What the signed-in person can do now with one assigned test. */
export function testState(enr) {
  const deadline = toDate(enr.deadline || enr.effective_deadline);
  const total = Number(enr.max_attempts || 1) + Number(enr.extra_attempts || 0);
  const used = Number(enr.attempts_used || 0);
  const left = Math.max(0, total - used);
  const passed = enr.status === "passed";
  const running = enr.status === "in_progress";
  const overdue = Boolean(!passed && deadline && deadline < new Date());

  let action = null; // "start" | "retake" | "resume"
  let blocked = null; // why there is no action, as shown on the button
  if (passed) blocked = null;
  // A sitting that is already running can be resumed; a new one needs time and attempts left.
  else if (running) action = "resume";
  else if (overdue) blocked = "Deadline passed";
  else if (left === 0) blocked = "No attempts left";
  else action = used > 0 ? "retake" : "start";

  return { deadline, total, used, left, passed, running, overdue, action, blocked };
}
