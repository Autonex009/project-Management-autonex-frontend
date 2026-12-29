/* eslint-disable react/prop-types, react-refresh/only-export-components */
import { format, parseISO } from "date-fns";
import Badge from "../ui/Badge";
import { getLeaveTypeLabel, normalizeLeaveType } from "../../utils/leaveTypes";

const TYPES = {
  paid: { label: "Paid", tone: "brand" },
  casual_sick: { label: "Sick", tone: "green" },
  floater: { label: "Floater", tone: "violet" },
  first_half: { label: "1st half", tone: "blue" },
  second_half: { label: "2nd half", tone: "blue" },
};

export const leaveTypeOf = (value) => {
  const raw = String(value || "").trim().toLowerCase().replace(/[- ]/g, "_");
  return TYPES[raw] || TYPES[normalizeLeaveType(value)] || { label: getLeaveTypeLabel(value) || "Leave", tone: "neutral" };
};

export const LeaveTypeTag = ({ type, className = "" }) => {
  const { label, tone } = leaveTypeOf(type);
  return (
    <Badge tone={tone} shape="tag" className={`justify-center ${className}`} title={getLeaveTypeLabel(type)}>
      {label}
    </Badge>
  );
};

const toDate = (value) => {
  const date = value ? parseISO(String(value).slice(0, 10)) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};

/** "29 Dec 2026", or "" when there is no usable date. */
export const longDate = (value) => {
  const date = toDate(value);
  return date ? format(date, "d MMM yyyy") : "";
};

/** "29 Dec", "29 to 31 Dec" or "29 Dec to 2 Jan". */
export const dateSpan = (start, end) => {
  const from = toDate(start);
  const to = toDate(end) || from;
  if (!from) return "";
  if (from.getTime() === to.getTime()) return format(from, "d MMM");
  const sameMonth = format(from, "yyyy-MM") === format(to, "yyyy-MM");
  return `${format(from, sameMonth ? "d" : "d MMM")} to ${format(to, "d MMM")}`;
};

/** "1 day", "2 days", "Half day". */
export const dayCount = (n) => (n === 0.5 ? "Half day" : `${n} ${n === 1 ? "day" : "days"}`);

/** "Approved by Asha: one-off exception". A remark that already names the approver stands alone. */
export const decisionNote = ({ status, approved_by_name: by, remark }) => {
  const note = (remark || "").trim();
  const decided =
    by && (status === "approved" || status === "rejected")
      ? `${status === "approved" ? "Approved" : "Rejected"} by ${by}`
      : "";
  if (!decided || !note) return note || decided;
  return /^approved by\b/i.test(note) ? note : `${decided}: ${note}`;
};
