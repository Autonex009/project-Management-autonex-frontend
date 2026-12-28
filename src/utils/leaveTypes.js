export const LEAVE_TYPE_OPTIONS = [
  { value: "paid", label: "Paid Leave" },
  // TEMPORARILY PAUSED: Sick / Casual leave cannot be applied by anyone
  // { value: "casual_sick", label: "Casual/Sick Leave" },
  { value: "floater", label: "Floater Leave" },
  { value: "first_half", label: "First Half-day Leave" },
  { value: "second_half", label: "Second Half-day Leave" },
];

const LEGACY_LEAVE_TYPE_ALIASES = {
  vacation: "paid",
  casual: "casual_sick",
  sick: "casual_sick",
  personal: "floater",
  emergency: "floater",
  half_day: "paid",
  first_half: "paid",
  second_half: "paid",
};

const LEAVE_TYPE_LABELS = Object.fromEntries(
  LEAVE_TYPE_OPTIONS.map((option) => [option.value, option.label]),
);

const LEAVE_TYPE_BADGES = {
  paid: "bg-blue-50 text-blue-700",
  casual_sick: "bg-emerald-50 text-emerald-700",
  floater: "bg-amber-50 text-amber-700",
  first_half: "bg-indigo-50 text-indigo-700",
  second_half: "bg-violet-50 text-violet-700",
};

// Annual paid-leave entitlement (working days/year), mirrors the backend
// ANNUAL_LEAVE_QUOTA_BY_YEAR in app/constants/leave_types.py. Used to show
// remaining balances; once a type's quota is exhausted further days become unpaid.
export const ANNUAL_LEAVE_QUOTA_2026 = {
  paid: 12,
  casual_sick: 6,
  floater: 2,
};

export const ANNUAL_LEAVE_QUOTA_2027 = {
  paid: 15,
  casual_sick: 3,
  floater: 2,
};

export const ANNUAL_LEAVE_QUOTA = ANNUAL_LEAVE_QUOTA_2026;

export function getAnnualLeaveQuotaForYear(year) {
  const numericYear = Number(year);
  if (numericYear >= 2027) return ANNUAL_LEAVE_QUOTA_2027;
  return ANNUAL_LEAVE_QUOTA_2026;
}

// Interns accrue paid leave monthly (1/month, resets each month) instead of the
// annual quota above. Mirrors INTERN_MONTHLY_PAID_QUOTA in the backend.
export const INTERN_MONTHLY_PAID_QUOTA = 1;

export function isIntern(employeeType) {
  const type = (employeeType || "").trim().toLowerCase();
  return type === "intern" || type === "contract" || type === "contractor";
}

export const FLOATER_DATES_2026 = [
  { date: "2026-01-14", label: "Pongal / Makar Sankranti" },
  { date: "2026-01-23", label: "Vasant Panchami" },
  { date: "2026-02-15", label: "Maha Shivratri" },
  { date: "2026-02-19", label: "Shivaji Jayanti" },
  { date: "2026-03-19", label: "Ugadi / Gudi Padwa" },
  { date: "2026-03-21", label: "Ramzan Eid" },
  { date: "2026-03-31", label: "Mahavir Jayanti" },
  { date: "2026-04-03", label: "Good Friday" },
  { date: "2026-04-14", label: "Ambedkar Jayanti" },
  { date: "2026-05-27", label: "Bakrid" },
  { date: "2026-08-15", label: "Independence Day" },
  { date: "2026-08-26", label: "Onam" },
  { date: "2026-08-28", label: "Raksha Bandhan" },
  { date: "2026-09-04", label: "Janmashtami" },
  { date: "2026-10-20", label: "Dussehra" },
  { date: "2026-11-08", label: "Diwali" },
  { date: "2026-11-11", label: "Bhai Duj" },
  { date: "2026-11-24", label: "Guru Nanak Jayanti" },
  { date: "2026-12-23", label: "Hazarat Ali's Birthday" },
];

export const FLOATER_DATES_2027 = [
  { date: "2027-01-14", label: "Makar Sankranti" },
  { date: "2027-01-15", label: "Pongal" },
  { date: "2027-02-11", label: "Vasant Panchami" },
  { date: "2027-02-19", label: "Chhatrapati Shivaji Maharaj Jayanti" },
  { date: "2027-03-06", label: "Maha Shivratri" },
  { date: "2027-03-22", label: "Holi" },
  { date: "2027-03-26", label: "Good Friday" },
  { date: "2027-04-07", label: "Gudi Padwa" },
  { date: "2027-04-14", label: "Dr. Babasaheb Ambedkar Jayanti" },
  { date: "2027-04-19", label: "Mahavir Jayanti" },
  { date: "2027-05-17", label: "Bakrid / Eid al-Adha" },
  { date: "2027-06-16", label: "Muharram / Ashura" },
  { date: "2027-08-17", label: "Raksha Bandhan" },
  { date: "2027-08-25", label: "Janmashtami" },
  { date: "2027-09-12", label: "Onam" },
  { date: "2027-10-09", label: "Dussehra" },
  { date: "2027-10-31", label: "Bhai Dooj" },
  { date: "2027-11-14", label: "Guru Nanak Jayanti" },
  { date: "2027-12-12", label: "Hazarat Ali's Birthday" },
];

export const FIXED_HOLIDAYS_2026 = [
  { date: "2026-01-01", label: "New Year's Day" },
  { date: "2026-01-26", label: "Republic Day" },
  { date: "2026-03-04", label: "Holi" },
  { date: "2026-05-01", label: "Maharashtra Day" },
  { date: "2026-06-26", label: "Muharram" },
  { date: "2026-09-14", label: "Ganesh Chaturthi" },
  { date: "2026-10-02", label: "Mahatma Gandhi Jayanti" },
  { date: "2026-11-09", label: "Govardhan Puja" },
  { date: "2026-12-25", label: "Christmas" },
];

export const FIXED_HOLIDAYS_2027 = [
  { date: "2027-01-01", label: "New Year's Day" },
  { date: "2027-01-26", label: "Republic Day" },
  { date: "2027-03-10", label: "Ramzan Eid / Id-ul-Fitr" },
  { date: "2027-09-14", label: "Ganesh Visarjan / Anant Chaturdashi" },
  { date: "2027-10-29", label: "Diwali (Lakshmi Puja)" },
];

const STATIC_FLOATER_DATES_BY_YEAR = {
  2026: FLOATER_DATES_2026,
  2027: FLOATER_DATES_2027,
};

const STATIC_FIXED_HOLIDAYS_BY_YEAR = {
  2026: FIXED_HOLIDAYS_2026,
  2027: FIXED_HOLIDAYS_2027,
};

// Dynamic cache populated from GET /api/leaves/holidays?year=...
const dynamicHolidaysByYear = new Map();

/**
 * Cache fixed & floater holidays returned by GET /api/leaves/holidays
 * so synchronous helpers (isFixedHoliday, isValidFloaterDate, etc.) reflect
 * server-configured holidays for any year.
 */
export function registerHolidaysFromApi(year, apiData) {
  if (!apiData) return;
  const targetYear = Number(year ?? apiData.year);
  if (!Number.isFinite(targetYear)) return;

  const fixed = Array.isArray(apiData.fixed_holidays)
    ? apiData.fixed_holidays.map((h) => ({
        date: h.date,
        label: h.name || h.label || `Holiday (${h.date})`,
      }))
    : null;
  const floaters = Array.isArray(apiData.floater_dates)
    ? apiData.floater_dates.map((h) => ({
        date: h.date,
        label: h.name || h.label || `Floater (${h.date})`,
      }))
    : null;

  const prev = dynamicHolidaysByYear.get(targetYear) || {};
  dynamicHolidaysByYear.set(targetYear, {
    fixed: fixed ?? prev.fixed ?? STATIC_FIXED_HOLIDAYS_BY_YEAR[targetYear] ?? [],
    floaters:
      floaters ?? prev.floaters ?? STATIC_FLOATER_DATES_BY_YEAR[targetYear] ?? [],
  });
}

function _yearFromDateStr(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return null;
  const y = Number(dateStr.slice(0, 4));
  return Number.isFinite(y) ? y : null;
}

export function getFloaterDatesForYear(year) {
  const y = Number(year);
  const dyn = dynamicHolidaysByYear.get(y);
  if (dyn?.floaters) return dyn.floaters;
  return STATIC_FLOATER_DATES_BY_YEAR[y] || [];
}

export function getFixedHolidaysForYear(year) {
  const y = Number(year);
  const dyn = dynamicHolidaysByYear.get(y);
  if (dyn?.fixed) return dyn.fixed;
  return STATIC_FIXED_HOLIDAYS_BY_YEAR[y] || [];
}

export function getHolidaysMapForYear(year) {
  const map = {};
  for (const h of getFixedHolidaysForYear(year)) {
    map[h.date] = { name: h.label, type: "fixed" };
  }
  for (const h of getFloaterDatesForYear(year)) {
    map[h.date] = { name: h.label, type: "floater" };
  }
  return map;
}

export function isValidFloaterDate(dateStr) {
  const y = _yearFromDateStr(dateStr);
  if (!y) return false;
  return getFloaterDatesForYear(y).some((d) => d.date === dateStr);
}

export function getFloaterDateLabel(dateStr) {
  const y = _yearFromDateStr(dateStr);
  if (!y) return null;
  return getFloaterDatesForYear(y).find((d) => d.date === dateStr)?.label || null;
}

export function isFixedHoliday(dateStr) {
  const y = _yearFromDateStr(dateStr);
  if (!y) return false;
  return getFixedHolidaysForYear(y).some((d) => d.date === dateStr);
}

export function getFixedHolidayLabel(dateStr) {
  const y = _yearFromDateStr(dateStr);
  if (!y) return null;
  return getFixedHolidaysForYear(y).find((d) => d.date === dateStr)?.label || null;
}

export function isWeekend(dateStr) {
  if (!dateStr) return false;
  const day = new Date(dateStr + "T00:00:00").getDay(); // 0=Sun, 6=Sat
  return day === 0 || day === 6;
}

export function isNonWorkingDay(dateStr) {
  return isWeekend(dateStr) || isFixedHoliday(dateStr);
}

export function getNonWorkingDayLabel(dateStr) {
  if (isWeekend(dateStr)) {
    const day = new Date(dateStr + "T00:00:00").getDay();
    return day === 6 ? "Saturday" : "Sunday";
  }
  return getFixedHolidayLabel(dateStr) || null;
}

/**
 * Format a Date to a YYYY-MM-DD string using LOCAL calendar components.
 *
 * IMPORTANT: do not use Date.toISOString() for this — it converts to UTC, so in
 * any timezone ahead of UTC (e.g. IST, UTC+5:30) a local midnight rolls back to
 * the previous calendar day, shifting every day in a range by one and producing
 * wrong working-day counts (and wrongly blocking valid single-day leaves).
 */
export function toLocalISODate(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns the first non-working day found in [startDateStr, endDateStr],
 * or null if all days are working days.
 */
export function findNonWorkingDayInRange(startDateStr, endDateStr) {
  if (!startDateStr || !endDateStr) return null;
  const start = new Date(startDateStr + "T00:00:00");
  const end = new Date(endDateStr + "T00:00:00");
  const cur = new Date(start);
  while (cur <= end) {
    const ds = toLocalISODate(cur);
    if (isNonWorkingDay(ds)) return ds;
    cur.setDate(cur.getDate() + 1);
  }
  return null;
}

export function getWorkingDayCount(
  startDateStr,
  endDateStr,
  isHalfDay = false,
) {
  if (!startDateStr || !endDateStr) return 0;
  const start = new Date(startDateStr + "T00:00:00");
  const end = new Date(endDateStr + "T00:00:00");
  if (end < start) return 0;
  let count = 0;
  const cur = new Date(start);
  while (cur <= end) {
    if (!isNonWorkingDay(toLocalISODate(cur))) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return isHalfDay ? (count > 0 ? 0.5 : 0) : count;
}

export function countNonWorkingDaysInRange(startDateStr, endDateStr) {
  if (!startDateStr || !endDateStr) return 0;
  const start = new Date(startDateStr + "T00:00:00");
  const end = new Date(endDateStr + "T00:00:00");
  if (end < start) return 0;
  let count = 0;
  const cur = new Date(start);
  while (cur <= end) {
    if (isNonWorkingDay(toLocalISODate(cur))) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return count;
}

export const RAZORPAY_NEGATIVE_BALANCE_NOTE =
  "If your leave balance is exhausted, Razorpay may automatically convert this request to unpaid leave, which can affect payroll.";

export function normalizeLeaveType(value) {
  const normalized = (value || "").trim().toLowerCase().replace(/[- ]/g, "_");
  return LEGACY_LEAVE_TYPE_ALIASES[normalized] || normalized;
}

export function getLeaveTypeLabel(value) {
  const raw = (value || "").trim().toLowerCase().replace(/[- ]/g, "_");
  if (LEAVE_TYPE_LABELS[raw]) return LEAVE_TYPE_LABELS[raw];
  const normalized = normalizeLeaveType(value);
  return (
    LEAVE_TYPE_LABELS[normalized] ||
    normalized.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase())
  );
}

export function getLeaveTypeBadgeClass(value) {
  const raw = (value || "").trim().toLowerCase().replace(/[- ]/g, "_");
  if (LEAVE_TYPE_BADGES[raw]) return LEAVE_TYPE_BADGES[raw];
  return (
    LEAVE_TYPE_BADGES[normalizeLeaveType(value)] ||
    "bg-slate-100 text-slate-600"
  );
}

export function validateConsecutiveLeaves(
  startDateStr,
  endDateStr,
  leavesList,
  excludeLeaveId = null,
  isHalfDay = false,
) {
  if (isHalfDay) return true;
  if (!startDateStr || !endDateStr) return true;

  const start = new Date(startDateStr + "T00:00:00");
  const end = new Date(endDateStr + "T00:00:00");

  const windowStart = new Date(start);
  windowStart.setDate(windowStart.getDate() - 10);
  const windowEnd = new Date(end);
  windowEnd.setDate(windowEnd.getDate() + 10);

  const leaveDates = new Set();

  // Add new leave's working days
  let cur = new Date(start);
  while (cur <= end) {
    const ds = toLocalISODate(cur);
    if (!isNonWorkingDay(ds)) {
      leaveDates.add(ds);
    }
    cur.setDate(cur.getDate() + 1);
  }

  // Add existing non-rejected leaves' working days
  leavesList.forEach((l) => {
    if (l.status === "rejected" || l.leave_id === excludeLeaveId) return;
    if (
      l.is_half_day ||
      l.leave_type === "first_half" ||
      l.leave_type === "second_half" ||
      l.is_special_case
    )
      return;

    let lStart = new Date(l.start_date + "T00:00:00");
    let lEnd = new Date(l.end_date + "T00:00:00");

    let c = new Date(lStart < windowStart ? windowStart : lStart);
    let actualEnd = lEnd > windowEnd ? windowEnd : lEnd;

    while (c <= actualEnd) {
      const ds = toLocalISODate(c);
      if (!isNonWorkingDay(ds)) {
        leaveDates.add(ds);
      }
      c.setDate(c.getDate() + 1);
    }
  });

  // Scan the window day-by-day and track consecutive run per calendar month
  let consecutiveRun = 0;
  let currentYm = null;
  cur = new Date(windowStart);
  while (cur <= windowEnd) {
    const ds = toLocalISODate(cur);
    const ym = ds.slice(0, 7); // YYYY-MM
    if (ym !== currentYm) {
      consecutiveRun = 0;
      currentYm = ym;
    }
    if (!isNonWorkingDay(ds)) {
      if (leaveDates.has(ds)) {
        consecutiveRun++;
        if (consecutiveRun > 5) {
          return false; // Safely blocked!
        }
      } else {
        consecutiveRun = 0;
      }
    }
    cur.setDate(cur.getDate() + 1);
  }
  return true;
}

export function getLeaveOverLimitInfo(leave, allLeaves = [], employeeType = "") {
  const isInternUser = isIntern(employeeType);
  const limit = isInternUser ? 1 : null;

  if (!isInternUser) {
    return { overDays: 0, overDaysText: "", totalMonthDays: 0, limit };
  }

  if (!leave || !leave.start_date) {
    return { overDays: 1, overDaysText: "1 day", totalMonthDays: limit + 1, limit };
  }

  const startDate = new Date(leave.start_date + "T00:00:00");
  const month = startDate.getMonth();
  const year = startDate.getFullYear();

  const empId = leave.employee_id;
  const monthLeaves = (allLeaves || []).filter((l) => {
    if (l.employee_id !== empId) return false;
    if (!l.start_date) return false;
    if (l.status === "rejected" || l.status === "cancelled") return false;
    const d = new Date(l.start_date + "T00:00:00");
    return d.getMonth() === month && d.getFullYear() === year;
  });

  let totalMonthDays = 0;
  monthLeaves.forEach((l) => {
    totalMonthDays += getWorkingDayCount(l.start_date, l.end_date, l.is_half_day);
  });

  const currentDuration = getWorkingDayCount(leave.start_date, leave.end_date, leave.is_half_day) || 1;
  const calculatedOver = totalMonthDays > limit
    ? totalMonthDays - limit
    : currentDuration;

  const overDays = Math.max(0.5, Math.round(calculatedOver * 10) / 10);
  const overDaysText = `${overDays} ${overDays === 1 ? "day" : "days"}`;

  return {
    overDays,
    overDaysText,
    totalMonthDays: totalMonthDays || (limit + currentDuration),
    limit,
  };
}

const memoryAppliedMap = new Map();
const APPLIED_MAP_KEY = "autonex_applied_dates_map_v1";

export function recordLeaveApplication(data) {
  if (!data) return;
  try {
    const raw = localStorage.getItem(APPLIED_MAP_KEY);
    const map = raw ? JSON.parse(raw) : {};
    const timestamp = data.created_at || data.applied_on || new Date().toISOString();

    const empId = String(data.employee_id || data.emp_id || data.user_id || "");
    const sDate = (data.start_date || "").slice(0, 10);
    const eDate = (data.end_date || sDate).slice(0, 10);

    const keysToSet = [];
    if (data.id) keysToSet.push(String(data.id));
    if (data.leave_id) keysToSet.push(String(data.leave_id));
    if (empId && sDate) keysToSet.push(`${empId}_${sDate}_${eDate}`);

    keysToSet.forEach((key) => {
      if (key) {
        memoryAppliedMap.set(key, timestamp);
        map[key] = timestamp;
      }
    });

    localStorage.setItem(APPLIED_MAP_KEY, JSON.stringify(map));
  } catch (err) {
    console.error("Failed to record leave application date", err);
  }
}

export function resolveLeaveAppliedDate(leave) {
  if (!leave) return null;

  // 1. Return the ground-truth creation timestamp from the API / DB.
  const direct =
    leave.created_at ||
    leave.applied_on ||
    leave.applied_at ||
    leave.createdAt ||
    leave.submitted_at ||
    leave.created_on ||
    leave.date_applied ||
    leave.appliedDate ||
    leave.submittedAt ||
    leave.date_created ||
    leave.creation_date;

  if (direct) {
    return direct;
  }

  const sDate = (leave.start_date || "").slice(0, 10);
  const eDate = (leave.end_date || sDate).slice(0, 10);
  const empId = String(leave.employee_id || leave.emp_id || leave.user_id || "");
  const targetId = String(leave.id || leave.leave_id || "");

  const keysToCheck = [
    targetId,
    empId && sDate ? `${empId}_${sDate}_${eDate}` : null,
  ].filter(Boolean);

  // 2. Memory cache check
  for (const key of keysToCheck) {
    if (memoryAppliedMap.has(key)) {
      return memoryAppliedMap.get(key);
    }
  }

  // 3. Client-side localStorage map check
  try {
    const raw = localStorage.getItem(APPLIED_MAP_KEY);
    if (raw) {
      const map = JSON.parse(raw);
      for (const key of keysToCheck) {
        if (map[key]) {
          memoryAppliedMap.set(key, map[key]);
          return map[key];
        }
      }
    }
  } catch (e) { }

  // 4. Fallback for leave records without backend timestamp: default to start_date
  if (sDate) {
    return sDate.includes("T") ? sDate : sDate + "T00:00:00";
  }

  return null;
}

