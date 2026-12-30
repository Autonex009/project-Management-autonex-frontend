import React, { useMemo, useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";

import {
  allocationApi,
  analyticsApi,
  assessmentApi,
  authApi,
  employeeApi,
  leaveApi,
  onboardingApi,
  perfEvalApi,
  subProjectApi,
  checkinApi,
  wfhApi,
  skillsApi,
  employeeNotesApi,
  badgesApi,
} from "../../services/api";
import HeroCard from "../../components/employee/HeroCard";
import LeaveDetailsModal from "../../components/employee/LeaveDetailsModal";
import EmployeeFormModal from "../../components/employee/EmployeeFormModal";
import useUpdateEmployee from "../../hooks/useUpdateEmployee";
import MonthCard from "../../components/employee/MonthCard";
import { resolveCheckinDays } from "../../components/employee/monthCheckins";
import { AttentionCard, HoursCard, LeaveLeftCard, RatingCard } from "../../components/employee/StatusCards";
import { BadgesCard, NotesCard, ProjectsCard } from "../../components/employee/WorkCards";
import useCheckinStore from "../../store/useCheckinStore";
import { useTodayCheckin } from "../../hooks/useTodayCheckin";

import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  History,
  X,
  Phone,
  BadgeCheck,
  Save,
  Loader2,
  Award,
  Plus,
} from "lucide-react";

import {
  ANNUAL_LEAVE_QUOTA,
  INTERN_MONTHLY_PAID_QUOTA,
  getWorkingDayCount,
  isIntern,
} from "../../utils/leaveTypes";
import {
  differenceInCalendarDays,
  differenceInMonths,
  differenceInYears,
  endOfMonth,
  format,
  getDay,
  getDaysInMonth,
  parseISO,
  startOfMonth,
} from "date-fns";
import { setPageDetailTitle } from "../../utils/pageDetailTitle";

import fiftyHoursBadge from "../../components/badges/50hrs.png";
import twoHundredHoursBadge from "../../components/badges/200hrs.png";
import weeklyTop1Badge from "../../components/badges/weekly_1.png";
import weeklyTop2Badge from "../../components/badges/weekly_2.png";
import weeklyTop3Badge from "../../components/badges/weekly_3.png";
import monthlyTop1Badge from "../../components/badges/monthly_1.png";
import monthlyTop2Badge from "../../components/badges/monthly_2.png";
import monthlyTop3Badge from "../../components/badges/monthly_3.png";
import threeMonthsBadge from "../../components/badges/3months.png";
import sixMonthsBadge from "../../components/badges/6months.png";
import yearlyBadge from "../../components/badges/yearly.png";

/* ── Helpers ────────────────────────────────────────── */
function getNameInitials(name) {
  if (!name) return "EM";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const normalizeLeaveType = (type) => {
  if (!type) return "paid";
  const t = type.toLowerCase();
  if (
    t === "first_half" ||
    t === "second_half" ||
    t === "paid" ||
    t === "earned" ||
    t === "annual"
  )
    return "paid";
  if (t === "casual_sick" || t === "sick" || t === "casual" || t === "medical")
    return "casual_sick";
  if (t === "floater") return "floater";
  if (t === "wfh" || t === "work_from_home") return "wfh";
  return "paid";
};

function calculateTenure(dateStr) {
  if (!dateStr) return "—";
  try {
    const cleanDate = String(dateStr).split("T")[0];
    const start = parseISO(cleanDate);
    const now = new Date();

    if (start > now) return "Not started";

    const years = differenceInYears(now, start);
    const months = differenceInMonths(now, start) % 12;

    if (years === 0 && months === 0) return "Just joined";
    if (years === 0) return `${months} Month${months !== 1 ? "s" : ""}`;
    if (months === 0) return `${years} Year${years !== 1 ? "s" : ""}`;
    return `${years} Year${years > 1 ? "s" : ""} ${months} Month${months !== 1 ? "s" : ""}`;
  } catch {
    return "—";
  }
}

/* ── Achievement badge visual config ── */
const BADGE_CONFIG = {
  hrs_50_week: {
    label: "50 Hours",
    meta: "Weekly",
    image: fiftyHoursBadge,
  },
  hrs_200_month: {
    label: "200 Hours",
    meta: "Monthly",
    image: twoHundredHoursBadge,
  },
  weekly_top: {
    label: "Weekly Top",
    meta: "Performer",
    image: weeklyTop1Badge,
  },
  monthly_top: {
    label: "Monthly Top",
    meta: "Performer",
    image: monthlyTop1Badge,
  },
  weekly_top_1: {
    label: "Weekly Top",
    meta: "Performer",
    image: weeklyTop1Badge,
  },
  weekly_top_2: {
    label: "Weekly Top",
    meta: "Performer",
    image: weeklyTop2Badge,
  },
  weekly_top_3: {
    label: "Weekly Top",
    meta: "Performer",
    image: weeklyTop3Badge,
  },
  monthly_top_1: {
    label: "Monthly Top",
    meta: "Performer",
    image: monthlyTop1Badge,
  },
  monthly_top_2: {
    label: "Monthly Top",
    meta: "Performer",
    image: monthlyTop2Badge,
  },
  monthly_top_3: {
    label: "Monthly Top",
    meta: "Performer",
    image: monthlyTop3Badge,
  },
  tenure: {
    label: "Tenure",
    meta: "Completed",
    image: threeMonthsBadge,
  },
  yearly_milestone: {
    label: "Yearly",
    meta: "Milestone",
    image: yearlyBadge,
  },
};

const DISPLAY_SLOTS = [
  "hrs_50_week",
  "hrs_200_month",
  "weekly_top",
  "monthly_top",
  "tenure",
  "yearly_milestone",
];

/* ── Previous period helpers (mirror backend) ── */
function getPreviousWeekRange(ref = new Date()) {
  const d = new Date(ref);
  const day = d.getDay(); // 0 = Sun … 6 = Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const thisMonday = new Date(d);
  thisMonday.setDate(d.getDate() + diffToMonday);
  thisMonday.setHours(0, 0, 0, 0);

  const prevMonday = new Date(thisMonday);
  prevMonday.setDate(thisMonday.getDate() - 7);

  const prevSunday = new Date(prevMonday);
  prevSunday.setDate(prevMonday.getDate() + 6);

  return { start: prevMonday, end: prevSunday };
}

function getPreviousMonthRange(ref = new Date()) {
  const d = new Date(ref);
  const firstOfThisMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  const lastOfPrevMonth = new Date(firstOfThisMonth);
  lastOfPrevMonth.setDate(0); // last day of previous month
  const firstOfPrevMonth = new Date(
    lastOfPrevMonth.getFullYear(),
    lastOfPrevMonth.getMonth(),
    1
  );
  return { start: firstOfPrevMonth, end: lastOfPrevMonth };
}

/** Returns true only for badges that should appear as “active / earned”. */
function isCurrentPeriodBadge(badge) {
  const code = badge.badge_code || "";
  const pStart = badge.period_start
    ? new Date(badge.period_start + "T00:00:00")
    : null;
  const pEnd = badge.period_end
    ? new Date(badge.period_end + "T00:00:00")
    : null;

  // Tenure & yearly never expire → always show as earned
  if (
    code === "tenure_3_months" ||
    code === "tenure_6_months" ||
    code === "yearly_milestone"
  ) {
    return true;
  }

  // Weekly badges → only previous week
  if (code === "hrs_50_week" || code.startsWith("weekly_top_")) {
    if (!pStart || !pEnd) return false;
    const { start, end } = getPreviousWeekRange();
    return (
      pStart.getTime() === start.getTime() &&
      pEnd.getTime() === end.getTime()
    );
  }

  // Monthly badges → only previous month
  if (code === "hrs_200_month" || code.startsWith("monthly_top_")) {
    if (!pStart || !pEnd) return false;
    const { start, end } = getPreviousMonthRange();
    return (
      pStart.getTime() === start.getTime() &&
      pEnd.getTime() === end.getTime()
    );
  }

  // Unknown codes stay locked
  return false;
}

/* ── Skills Multi-Select ─────────────────────────────── */
const SkillsMultiSelect = ({ selected, onChange, options, isLoading }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const toggle = (skillName) => {
    onChange(
      selected.includes(skillName)
        ? selected.filter((s) => s !== skillName)
        : [...selected, skillName]
    );
  };

  return (
    <div ref={ref} className="relative w-full">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {selected.map((skill) => (
          <span
            key={skill}
            className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-teal-800"
          >
            {skill}
            <button
              type="button"
              onClick={() => toggle(skill)}
              className="rounded text-indigo-600 hover:bg-teal-200 hover:text-teal-900"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
      </div>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-teal-300 focus:outline-none"
      >
        <span className="text-stone-400">Add or remove skills…</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-stone-400 transition-transform ${open ? "rotate-180" : ""
            }`}
        />
      </button>


      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-stone-200 bg-white py-1 shadow-lg">
          {isLoading ? (
            <div className="p-3 text-center text-xs text-stone-400">
              Loading skills…
            </div>
          ) : (
            options.map((skill) => {
              const isSelected = selected.includes(skill.name);
              return (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => toggle(skill.name)}
                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition-colors ${isSelected
                    ? "bg-indigo-50 font-semibold text-teal-800"
                    : "hover:bg-stone-50 text-stone-700"
                    }`}
                >
                  <div
                    className={`flex h-3.5 w-3.5 items-center justify-center rounded border ${isSelected
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-stone-300"
                      }`}
                  >
                    {isSelected && <Check className="h-2.5 w-2.5" />}
                  </div>
                  {skill.name}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

const formatPhoneNumber = (phone) => {
  if (!phone) return "";
  const str = String(phone).trim();
  if (!str) return "";

  if (str.startsWith("+91") || str.startsWith("+ 91")) {
    return str;
  }

  const cleanDigits = str.replace(/\D/g, "");
  if (cleanDigits.length === 12 && cleanDigits.startsWith("91")) {
    return `+91 ${cleanDigits.slice(2)}`;
  }

  if (cleanDigits.length === 10) {
    return `+91 ${cleanDigits}`;
  }

  if (str.startsWith("91")) {
    return `+${str}`;
  }

  return `+91 ${str}`;
};

/** Turns a badge slot into the drawn badge on the dashboard. */
function toBadge({ id, earned, label, meta, badgeText }) {
  const place = { "#1": "1st", "#2": "2nd", "#3": "3rd" }[badgeText] || "1st";
  const years = Number(String(badgeText || "1").replace(/\D/g, "")) || 1;
  const look = {
    hrs_50_week: { title: "50 hours", detail: "Weekly", mark: "50h", shape: "hexagon" },
    hrs_200_month: { title: "200 hours", detail: "Monthly", mark: "200", shape: "burst" },
    weekly_top: { title: "Top performer", detail: "Weekly", mark: place, shape: "burst" },
    monthly_top: { title: "Top performer", detail: "Monthly", mark: place, shape: "burst" },
    tenure: {
      title: label === "6 Months" ? "6 months" : "3 months",
      detail: earned ? "Completed" : "Milestone",
      mark: label === "6 Months" ? "6M" : "3M",
      shape: "hexagon",
    },
    yearly_milestone: {
      title: years > 1 ? `${years} years` : "1 year",
      detail: earned ? "Completed" : "Milestone",
      mark: `${years}Y`,
      shape: "burst",
    },
  }[id] || { title: label, detail: meta, mark: "", shape: "burst" };
  return { id, earned, ...look };
}

const EmployeeDashboard = () => {
  const queryClient = useQueryClient();
  const params = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [showFullFeedback, setShowFullFeedback] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [showBadgeLogsModal, setShowBadgeLogsModal] = useState(false);
  const [editEmail, setEditEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [profileTab, setProfileTab] = useState("attendance");
  const [bottomTab, setBottomTab] = useState("notes");
  const [notesModal, setNotesModal] = useState({ isOpen: false, type: null, title: "", data: [] });
  const [attendanceModalTab, setAttendanceModalTab] = useState(null);
  const todayStr = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);
  const [addNoteModal, setAddNoteModal] = useState({ isOpen: false, type: null });
  const [noteForm, setNoteForm] = useState({
    title: "",
    content: "",
    severity: "medium",
  });
  const [noteFormError, setNoteFormError] = useState("");
  const [showProratedInfo, setShowProratedInfo] = useState(false);

  useEffect(() => {
    if (!showProratedInfo) return;
    const handleOutsideClick = () => setShowProratedInfo(false);
    window.addEventListener("click", handleOutsideClick);
    return () => window.removeEventListener("click", handleOutsideClick);
  }, [showProratedInfo]);

  const localUser = JSON.parse(localStorage.getItem("user") || "{}");
  const userRole = localStorage.getItem("role") || localUser.role || "employee";
  const isAdmin = userRole === "admin";
  const isAdminOrHr = userRole === "admin" || userRole === "hr";
  const employeeId = params.id || localUser.employee_id || 1;
  const isSelf = !params.id || String(params.id) === String(localUser.employee_id);
  const isPortalView = location.pathname.startsWith("/admin") || location.pathname.startsWith("/pm");
  const showBackButton = isPortalView && (!!params.id || !isSelf);

  // Scroll to top on navigation / employee ID change
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    const mainEl = document.querySelector("main");
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
  }, [employeeId, params.id]);

  /* ── Queries ─────────────────────────────────────── */
  const canLoadDashboard = useCheckinStore((s) => s.canLoadDashboard);

  const { data: account } = useQuery({
    queryKey: ["auth-me"],
    queryFn: authApi.me,
  });
  const { data: employee } = useQuery({
    queryKey: ["employee-profile", employeeId],
    queryFn: () => employeeApi.getOne(employeeId),
    enabled: !!employeeId,
  });

  const loggedInEncordId = employee?.encord_id?.trim().toLowerCase() || "";

  const { data: allocations = [], isLoading: allocationsLoading } = useQuery({
    queryKey: ["my-allocations", employeeId],
    queryFn: () => allocationApi.getByEmployee(employeeId),
    enabled: !!employeeId && canLoadDashboard,
  });

  // Allocations carry their project's status. The full project list (~150 KB) is only needed
  // while the server is a version that does not send it yet.
  const { data: projects = [] } = useQuery({
    queryKey: ["sub-projects"],
    queryFn: () => subProjectApi.getAll(),
    enabled: canLoadDashboard && allocations.some((a) => a.project_status === undefined),
  });

  // How many days the signed-in person checked in on each project (My Projects shares this request).
  const { data: myProjects } = useQuery({
    queryKey: ["my-projects"],
    queryFn: () => subProjectApi.getMyProjects(),
    enabled: isSelf && canLoadDashboard,
    staleTime: 60_000,
  });

  const loggedInEmpId = Number(localUser.employee_id || account?.employee_id);
  const isTeamLeadOrPm = userRole === "pm" || userRole === "team_lead";

  const canViewNotes = isAdminOrHr || isTeamLeadOrPm || isSelf;
  const canManageNotes = isAdminOrHr || isTeamLeadOrPm;

  useEffect(() => {
    if (!canViewNotes && bottomTab === "notes") {
      setBottomTab("performance");
    }
  }, [canViewNotes, bottomTab]);

  // The check-in dates of this month as [date, mode]: a person reads their own, managers and
  // admins read other people's from the attendance table.
  const checkinMonth = format(new Date(), "yyyy-MM");
  const { data: checkinRecord } = useQuery({
    queryKey: ["employee-month-checkins", employeeId, checkinMonth],
    queryFn: async () => {
      if (isSelf) {
        const { days } = await checkinApi.getMyMonth(checkinMonth);
        return days.map((d) => [d.date, d.work_mode]);
      }
      const fetchMonth = isAdminOrHr ? checkinApi.getAdminMatrix : checkinApi.getTeamMatrix;
      const res = await fetchMonth(checkinMonth, { search: employee.name.trim(), limit: 50 });
      const row = (res?.rows || []).find((r) => String(r.employee_id) === String(employeeId));
      if (!row) return null;
      return Object.entries(row.checkins)
        .filter(([, cell]) => cell?.time)
        .map(([day, cell]) => [`${checkinMonth}-${day.padStart(2, "0")}`, cell.mode || ""]);
    },
    enabled: canLoadDashboard && (isSelf || ((isAdminOrHr || isTeamLeadOrPm) && !!employee?.name)),
    staleTime: 60_000,
    retry: false,
  });

  const { data: allLeaves = [] } = useQuery({
    queryKey: ["my-leaves", employeeId],
    queryFn: () => leaveApi.getAll({ employee_id: employeeId }),
    enabled: !!employeeId && canLoadDashboard,
  });

  const { data: serverBalances } = useQuery({
    queryKey: ["leave-balances", employeeId],
    queryFn: () => leaveApi.getBalances({ employee_id: employeeId }),
    enabled: !!employeeId && canLoadDashboard,
  });

  const { data: myWfh = [] } = useQuery({
    queryKey: ["my-wfh", employeeId],
    queryFn: () => wfhApi.getAll({ employee_id: employeeId }),
    enabled: !!employeeId && canLoadDashboard,
  });

  // Leave and work from home requests in one shape, for the leave details window.
  const leaveRecords = useMemo(() => {
    const status = (value) => {
      const v = (value || "pending").toLowerCase();
      return ["approved", "rejected"].includes(v) ? v : "pending";
    };
    return [
      ...allLeaves.map((l) => ({
        id: `leave-${l.leave_id ?? l.id}`,
        type: normalizeLeaveType(l.leave_type),
        from: l.start_date,
        to: l.end_date || l.start_date,
        half: Boolean(l.is_half_day) || ["first_half", "second_half", "half_day"].includes(l.leave_type),
        reason: l.reason,
        status: status(l.status),
        by: l.approved_by_name,
      })),
      ...myWfh.map((w) => ({
        id: `wfh-${w.id}`,
        type: "wfh",
        from: w.wfh_date,
        to: w.end_date || w.wfh_date,
        half: false,
        reason: w.reason,
        status: status(w.status),
        by: w.approved_by_name,
      })),
    ].filter((r) => r.from);
  }, [allLeaves, myWfh]);

  const { data: perfReviewsData } = useQuery({
    queryKey: ["employee-perf-reviews", employeeId],
    queryFn: () => perfEvalApi.getAll({ employee_id: employeeId }),
    enabled: !!employeeId && canLoadDashboard,
  });
  const perfReviews = perfReviewsData?.items || [];

  const { data: myRanks } = useQuery({
    queryKey: ["my-leaderboard-ranks"],
    queryFn: () => analyticsApi.getMyRanks(),
    enabled: canLoadDashboard,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const { data: skillsList = [], isLoading: skillsLoading } = useQuery({
    queryKey: ["skills"],
    queryFn: () => skillsApi.getAll(),
    enabled: canLoadDashboard,
  });

  /* ── Employee Notes (complaints / warnings / recognitions) ── */
  const { data: employeeNotes = [], isLoading: notesLoading } = useQuery({
    queryKey: ["employee-notes", employeeId],
    queryFn: () => employeeNotesApi.getByEmployee(employeeId),
    enabled: !!employeeId && canViewNotes && canLoadDashboard,
  });

  const { data: employeeBadges = [] } = useQuery({
    queryKey: ["employee-badges", employeeId],
    queryFn: async () => {
      const res = await badgesApi.getByEmployee(employeeId, { status: "active" });
      const payload = res?.data !== undefined ? res.data : res;
      return Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.items)
            ? payload.items
            : [];
    },
    enabled: !!employeeId && canLoadDashboard,
  });

  const { data: badgeLogs = [], isLoading: badgeLogsLoading } = useQuery({
    queryKey: ["employee-badge-logs", employeeId],
    queryFn: async () => {
      const res = await badgesApi.getLogs(employeeId);
      const payload = res?.data !== undefined ? res.data : res;
      return Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.items)
            ? payload.items
            : [];
    },
    enabled: !!employeeId && showBadgeLogsModal && canLoadDashboard,
  });

  const createNoteMutation = useMutation({
    mutationFn: (payload) => employeeNotesApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-notes", employeeId] });
      setAddNoteModal({ isOpen: false, type: null });
      setNoteForm({ title: "", content: "", severity: "medium" });
    },
    onError: (err) => {
      setNoteFormError(err?.response?.data?.detail || "Failed to create note.");
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (noteId) => employeeNotesApi.delete(noteId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-notes", employeeId] });
    },
    onError: (err) => {
      console.error(err?.response?.data?.detail || "Failed to delete note.");
    },
  });

  const resolveNoteMutation = useMutation({
    mutationFn: ({ id, resolution_note }) =>
      employeeNotesApi.resolve(id, { resolution_note }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-notes", employeeId] });
    },
    onError: (err) => {
      console.error(err?.response?.data?.detail || "Failed to resolve note.");
    },
  });

  const dailyRank = myRanks?.daily_rank ?? null;
  const weeklyRank = myRanks?.weekly_rank ?? null;
  const monthlyRank = myRanks?.monthly_rank ?? null;

  /* ── Profile ─────────────────────────────────────── */
  const profile = useMemo(() => {
    // Only fall back to the logged-in user's data when viewing *yourself*.
    // When HR/Admin/PM views another employee, never leak their own avatar/name/etc.
    const name =
      employee?.name ||
      (isSelf ? account?.name || localUser.name : "") ||
      "";
    const jobTitle =
      employee?.designation ||
      (isSelf ? account?.role : null) ||
      "Annotator/Reviewer";
    const status = employee?.status || "active";

    // CRITICAL FIX: do not show the viewer's avatar on another employee's profile
    const avatarUrl =
      employee?.avatar_url ||
      (isSelf ? account?.avatar_url || localUser.avatar_url : null) ||
      null;

    // ── Line 642: STRICT DOJ (NO created_at fallback) ──
    const rawJoiningDate = employee?.date_of_joining || null;
    const joiningDate = rawJoiningDate
      ? format(parseISO(String(rawJoiningDate).split("T")[0]), "d MMM yyyy")
      : "-";
    const rawFullTimeDate = employee?.converted_to_fulltime_at || null;
    const fullTimeDate = rawFullTimeDate
      ? format(parseISO(String(rawFullTimeDate).split("T")[0]), "d MMM yyyy")
      : "-";
    const tenure = rawJoiningDate ? calculateTenure(rawJoiningDate) : "—";

    const badge =
      employee?.employee_type ||
      (isSelf ? localUser.employee_type : "") ||
      "";
    const initials = getNameInitials(name);

    const email =
      employee?.email ||
      (isSelf ? account?.email || localUser.email : "") ||
      "";
    const rawPhone =
      employee?.phone || (isSelf ? account?.phone || "" : "") || "";
    const phone = formatPhoneNumber(rawPhone);
    const encordId = employee?.encord_id || "";
    const slackUserId = employee?.slack_user_id || "";
    const skills =
      employee?.skills ||
      (isSelf ? account?.skills || localUser.skills : []) ||
      [];
    const empId = employee?.id || employeeId || "";
    const workingHours = employee?.working_hours_per_day;
    const weeklyAvailability = employee?.weekly_availability;

    return {
      name,
      jobTitle,
      status,
      avatarUrl,
      joiningDate,
      fullTimeDate,
      tenure,
      badge,
      initials,
      email,
      phone,
      encordId,
      slackUserId,
      skills,
      empId,
      workingHours,
      weeklyAvailability,
    };
  }, [account, employee, localUser, employeeId, isSelf]);

  useEffect(() => {
    if (isAdmin && params.id && profile.name) {
      setPageDetailTitle(profile.name);
    }
  }, [isAdmin, params.id, profile.name]);

  /* ── Edit State & Mutations ──────────────────────── */
  const [isEditing, setIsEditing] = useState(false);
  const [editPhone, setEditPhone] = useState("");
  const [editSkills, setEditSkills] = useState([]);
  const [editSlackId, setEditSlackId] = useState("");
  const [editEncordId, setEditEncordId] = useState("");
  const [saveError, setSaveError] = useState("");

  const enterEditMode = () => {
    setEditEmail(profile.email || "");
    setEditPhone(profile.phone || "");
    setEditSkills([...(profile.skills || [])]);
    setEditSlackId(profile.slackUserId || "");
    setEditEncordId(profile.encordId || "");
    setSaveError("");
    setEmailError("");
    setIsEditing(true);
  };

  // Admin and HR edit everything about a person, in the same window as on the Employees page.
  const editsAll = isAdminOrHr && Boolean(params.id);
  // The list row has the managers, projects and leave that the profile request leaves out.
  const { data: listMatches, isError: listFailed } = useQuery({
    queryKey: ["employees-paginated", "one", employeeId],
    queryFn: () => employeeApi.getPaginated({ search: employee.email, include_archived: true, limit: 10 }),
    enabled: editsAll && Boolean(employee?.email),
  });
  const listRow = listMatches?.items.find((row) => String(row.id) === String(employeeId));
  const updateMutation = useUpdateEmployee(() => setIsEditing(false));

  const cancelEdit = () => {
    setIsEditing(false);
    setSaveError("");
    setEmailError("");
  };



  const saveMutation = useMutation({
    mutationFn: (data) => employeeApi.update(employeeId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["employee-profile", employeeId],
      });
      queryClient.invalidateQueries({ queryKey: ["auth-me"] });
    },
    onError: (err) => {
      setSaveError(err?.response?.data?.detail || "Failed to save changes.");
    },
  });

  const requestEmailChangeMutation = useMutation({
    mutationFn: (newEmail) => employeeApi.requestEmailChange(employeeId, { new_email: newEmail }),
    onError: (err) => {
      setEmailError(err?.response?.data?.detail || "Could not send OTP.");
    },
  });

  const COMPANY_DOMAIN = "autonexai360.com";

  const handleSave = async () => {
    setSaveError("");
    setEmailError("");

    const trimmedEmail = editEmail.trim().toLowerCase();
    const originalEmail = (profile.email || "").trim().toLowerCase();
    const emailChanged = !!trimmedEmail && trimmedEmail !== originalEmail;

    if (emailChanged) {
      if (!trimmedEmail.endsWith(`@${COMPANY_DOMAIN}`) || trimmedEmail.split("@")[0].length === 0) {
        setEmailError(`Email must be a valid @${COMPANY_DOMAIN} address.`);
        return;
      }
    }

    try {
      const promises = [];

      promises.push(
        saveMutation.mutateAsync({
          phone: editPhone || null,
          skills: editSkills,
          slack_user_id: editSlackId || null,
          encord_id: editEncordId || null,
        })
      );

      if (emailChanged) {
        promises.push(requestEmailChangeMutation.mutateAsync(trimmedEmail));
      }

      await Promise.all(promises);
      setIsEditing(false);
    } catch (err) {
      // Errors are caught and set by the mutation onError handlers
    }
  };

  /* ── Performance ─────────────────────────────────── */
  const latestPmReview = useMemo(() => {
    return [...(perfReviews || [])]
      .filter((review) => review.status === "reviewed")
      .sort(
        (a, b) =>
          new Date(b.reviewed_at || b.updated_at || b.created_at) -
          new Date(a.reviewed_at || a.updated_at || a.created_at)
      )[0];
  }, [perfReviews]);

  const latestRating = useMemo(() => {
    if (!latestPmReview?.parameter_values?.length) return null;
    const ratings = latestPmReview.parameter_values
      .map((p) => p.pm_rating)
      .filter((r) => r != null);
    if (!ratings.length) return null;
    return (
      ratings.reduce((sum, value) => sum + value, 0) / ratings.length
    ).toFixed(1);
  }, [latestPmReview]);

  /* ── Projects ────────────────────────────────────── */
  const allEmployeeProjects = useMemo(() => {
    return allocations
      .map((alloc) => {
        const subProjectId = alloc.sub_project_id || alloc.project_id;
        const project = projects.find((p) => p.id === subProjectId);
        const projectStatus = alloc.project_status ?? project?.project_status;
        const isActive = alloc.is_active !== undefined
          ? (alloc.is_active && (projectStatus ? projectStatus === "active" : true))
          : projectStatus === "active";
        return {
          id: alloc.id,
          allocation_id: alloc.id,
          sub_project_id: subProjectId,
          project_id: subProjectId,
          name: alloc.project_name || alloc.sub_project_name || project?.name || "Project",
          role:
            (alloc.role_tags || []).join(", ") || profile.jobTitle || "Developer",
          status: isActive ? "active" : "completed",
          startDate: alloc.active_start_date
            ? format(parseISO(alloc.active_start_date), "dd MMM yyyy")
            : "-",
          endDate: alloc.active_end_date
            ? format(parseISO(alloc.active_end_date), "dd MMM yyyy")
            : "Ongoing",
          symbol: (alloc.project_name || alloc.sub_project_name || project?.name || "P")[0].toUpperCase(),
        };
      })
      .sort((a, b) => (a.status === "active" ? -1 : 1));
  }, [allocations, projects, profile.jobTitle]);

  const activeProjects = useMemo(
    () => allEmployeeProjects.filter((p) => p.status === "active"),
    [allEmployeeProjects]
  );

  const currentMonthLabel = useMemo(() => format(new Date(), "MMMM yyyy"), []);
  const daysElapsedInMonth = useMemo(
    () => differenceInCalendarDays(new Date(), startOfMonth(new Date())) + 1,
    []
  );
  const startOfCurrentMonth = useMemo(() => format(startOfMonth(new Date()), "yyyy-MM-dd"), []);
  const todayDateStr = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);
  const currentSubProjectId =
    activeProjects[0]?.sub_project_id ||
    allEmployeeProjects[0]?.sub_project_id ||
    allocations[0]?.sub_project_id;

  const { data: encordActivity } = useQuery({
    queryKey: [
      "my-encord-activity",
      employeeId,
      currentSubProjectId,
      currentMonthLabel,
    ],
    queryFn: () =>
      analyticsApi.getMyEncordActivity({
        days: daysElapsedInMonth,
        date_from: startOfCurrentMonth,
        date_to: todayDateStr,
        sub_project_id: currentSubProjectId,
        employee_id: employeeId,
      }),
    enabled: !!employeeId && canLoadDashboard && !allocationsLoading,
  });

  const totalDailyHours = encordActivity?.total_hours ?? 0;
  const dailyData = encordActivity?.daily || [];

  const activityStats = useMemo(() => {
    if (!dailyData.length)
      return { avgHours: 0, avgTeamHours: 0, deltaPct: 0, activeDays: 0 };
    const empSum = dailyData.reduce((s, d) => s + (d.employee_hours || 0), 0);
    const teamSum = dailyData.reduce((s, d) => s + (d.team_avg_hours || 0), 0);
    const activeDays = dailyData.filter((d) => (d.employee_hours || 0) > 0).length;
    const avgHours = empSum / dailyData.length;
    const avgTeamHours = teamSum / dailyData.length;
    const deltaPct =
      avgTeamHours > 0
        ? Math.round(((avgHours - avgTeamHours) / avgTeamHours) * 100)
        : 0;
    return {
      avgHours: Math.round(avgHours * 10) / 10,
      avgTeamHours: Math.round(avgTeamHours * 10) / 10,
      deltaPct,
      activeDays,
    };
  }, [dailyData]);

  /* ── Chart ───────────────────────────────────────── */
  const CHART_W = 640;
  const CHART_H = 90;
  const chartMax = useMemo(() => {
    if (!dailyData.length) return 10;
    const maxVal = Math.max(
      ...dailyData.map((d) =>
        Math.max(d.employee_hours || 0, d.team_avg_hours || 0)
      )
    );
    return Math.max(6, Math.ceil(maxVal / 2) * 2);
  }, [dailyData]);

  const chartGeometry = useMemo(() => {
    const stepX = dailyData.length > 1 ? CHART_W / (dailyData.length - 1) : 0;
    const toY = (v) =>
      CHART_H - (Math.min(v || 0, chartMax) / chartMax) * CHART_H;
    const points = dailyData.map((d, i) => ({
      x: i * stepX,
      yEmp: toY(d.employee_hours),
      yTeam: toY(d.team_avg_hours),
      date: d.date,
      employee_hours: d.employee_hours,
      team_avg_hours: d.team_avg_hours,
    }));
    const empLine = points.map((p) => `${p.x},${p.yEmp}`).join(" ");
    const teamLine = points.map((p) => `${p.x},${p.yTeam}`).join(" ");
    const areaFill = points.length
      ? `0,${CHART_H} ${empLine} ${points[points.length - 1].x},${CHART_H}`
      : "";
    return { points, empLine, teamLine, areaFill, stepX };
  }, [dailyData, chartMax]);

  const [hoverIndex, setHoverIndex] = useState(null);
  const svgRef = useRef(null);

  const handleChartMouseMove = (e) => {
    if (!chartGeometry.points.length || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CHART_W;
    const idx = Math.round(relX / (chartGeometry.stepX || 1));
    setHoverIndex(
      Math.min(Math.max(idx, 0), chartGeometry.points.length - 1)
    );
  };

  const handleChartMouseLeave = () => setHoverIndex(null);
  const hoverPoint =
    hoverIndex !== null ? chartGeometry.points[hoverIndex] : null;

  /* ── Leaves & WFH ────────────────────────────────── */
  const employeeType =
    employee?.employee_type || localUser.employee_type || "Full-time";
  const internOrContractor = isIntern(employeeType);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const leavesAndWfhStats = useMemo(() => {
    const usedYear = { paid: 0, casual_sick: 0, floater: 0 };
    let paidUsedThisMonth = 0;

    allLeaves.forEach((leave) => {
      if ((leave.status || "pending").toLowerCase() !== "approved") return;
      const type = normalizeLeaveType(leave.leave_type);
      const isHalf =
        Boolean(leave.is_half_day) ||
        leave.leave_type === "first_half" ||
        leave.leave_type === "second_half" ||
        leave.leave_type === "half_day";
      const days = isHalf
        ? 0.5
        : leave.start_date && leave.end_date
          ? getWorkingDayCount(leave.start_date, leave.end_date)
          : 1.0;
      if (!leave.start_date || !leave.end_date) {
        if (type in usedYear) usedYear[type] += days;
        return;
      }
      const d = new Date(leave.start_date + "T00:00:00");
      if (internOrContractor && type === "paid") {
        if (d.getFullYear() === currentYear && d.getMonth() === currentMonth)
          paidUsedThisMonth += days;
        return;
      }
      if (type in usedYear && d.getFullYear() === currentYear)
        usedYear[type] += days;
    });

    const paidQuota = serverBalances?.paid?.quota ?? (internOrContractor
      ? INTERN_MONTHLY_PAID_QUOTA
      : ANNUAL_LEAVE_QUOTA?.paid || 12);
    const paidUsed = serverBalances?.paid?.used ?? (internOrContractor ? paidUsedThisMonth : usedYear.paid);
    const paidRemaining = serverBalances?.paid?.remaining ?? Math.max(paidQuota - paidUsed, 0);

    const casualQuota = serverBalances?.casual_sick?.quota ?? (internOrContractor
      ? 0
      : ANNUAL_LEAVE_QUOTA?.casual_sick || 6);
    const casualUsed = serverBalances?.casual_sick?.used ?? usedYear.casual_sick;
    const casualRemaining = serverBalances?.casual_sick?.remaining ?? Math.max(casualQuota - casualUsed, 0);

    const floaterQuota = serverBalances?.floater?.quota ?? (ANNUAL_LEAVE_QUOTA?.floater || 2);
    const floaterUsed = serverBalances?.floater?.used ?? usedYear.floater;
    const floaterRemaining = serverBalances?.floater?.remaining ?? Math.max(floaterQuota - floaterUsed, 0);

    let totalWfhApproved = 0;

    myWfh.forEach((wfh) => {
      if ((wfh.status || "pending").toLowerCase() !== "approved") return;
      if (!wfh.wfh_date) return;

      const wfhStart = new Date(`${wfh.wfh_date}T00:00:00`);

      if (
        wfhStart.getFullYear() !== currentYear ||
        wfhStart.getMonth() !== currentMonth
      ) {
        return;
      }

      const days =
        wfh.end_date && wfh.end_date !== wfh.wfh_date
          ? getWorkingDayCount(wfh.wfh_date, wfh.end_date)
          : 1;

      totalWfhApproved += days;
    });

    const wfhQuota = internOrContractor ? 2 : 4;
    const wfhRemaining = Math.max(wfhQuota - totalWfhApproved, 0);

    const currentLeave = allLeaves.find((leave) => {
      if ((leave.status || "pending").toLowerCase() === "rejected") return false;
      return (
        leave.start_date &&
        leave.end_date &&
        leave.start_date <= todayStr &&
        leave.end_date >= todayStr
      );
    });

    return {
      paidRemaining,
      paidQuota,
      casualRemaining,
      casualQuota,
      floaterRemaining,
      floaterQuota,
      wfhRemaining,
      wfhQuota,
      currentLeave,
      isInternOrContractor: internOrContractor,
    };
  }, [allLeaves, myWfh, internOrContractor, currentYear, currentMonth, todayStr, serverBalances]);

  // const achievementBadges = useMemo(() => {
  //   const list = Array.isArray(employeeBadges)
  //     ? employeeBadges
  //     : Array.isArray(employeeBadges?.data)
  //       ? employeeBadges.data
  //       : Array.isArray(employeeBadges?.items)
  //         ? employeeBadges.items
  //         : [];

  //   const getBadgeInfo = (codes) => {
  //     const codeArr = Array.isArray(codes) ? codes : [codes];
  //     const foundIdx = list.findIndex((b) => codeArr.includes(b.badge_code));
  //     if (foundIdx === -1) return { earned: false, awardedAt: null, listIndex: 999 };
  //     const item = list[foundIdx];
  //     return {
  //       earned: true,
  //       awardedAt: item.awarded_at || item.created_at || item.issued_at || null,
  //       listIndex: foundIdx,
  //     };
  //   };

  //   const has = (code) => list.some((b) => b.badge_code === code);

  //   // Best weekly rank
  //   let weeklyRank = null;
  //   if (has("weekly_top_1")) weeklyRank = 1;
  //   else if (has("weekly_top_2")) weeklyRank = 2;
  //   else if (has("weekly_top_3")) weeklyRank = 3;

  //   // Best monthly rank
  //   let monthlyRankBadge = null;
  //   if (has("monthly_top_1")) monthlyRankBadge = 1;
  //   else if (has("monthly_top_2")) monthlyRankBadge = 2;
  //   else if (has("monthly_top_3")) monthlyRankBadge = 3;

  //   // Tenure: prefer 6 months
  //   const has6 = has("tenure_6_months");
  //   const has3 = has("tenure_3_months");
  //   const tenureEarned = has6 || has3;
  //   const tenureLabel = has6 ? "6 Months" : has3 ? "3 Months" : "Tenure";
  //   const tenureImage = has6 ? sixMonthsBadge : threeMonthsBadge;

  //   // Yearly: one badge + count
  //   const yearlyCount = list.filter((b) => b.badge_code === "yearly_milestone").length;

  //   const rawBadges = DISPLAY_SLOTS.map((slot) => {
  //     const base = BADGE_CONFIG[slot];

  //     if (slot === "hrs_50_week") {
  //       const info = getBadgeInfo("hrs_50_week");
  //       return {
  //         id: slot,
  //         label: base.label,
  //         meta: base.meta,
  //         image: base.image,
  //         earned: info.earned,
  //         awardedAt: info.awardedAt,
  //         listIndex: info.listIndex,
  //         badgeText: null,
  //       };
  //     }

  //     if (slot === "hrs_200_month") {
  //       const info = getBadgeInfo("hrs_200_month");
  //       return {
  //         id: slot,
  //         label: base.label,
  //         meta: base.meta,
  //         image: base.image,
  //         earned: info.earned,
  //         awardedAt: info.awardedAt,
  //         listIndex: info.listIndex,
  //         badgeText: null,
  //       };
  //     }

  //     if (slot === "weekly_top") {
  //       const info = getBadgeInfo(["weekly_top_1", "weekly_top_2", "weekly_top_3"]);
  //       const dynamicImage = weeklyRank ? BADGE_CONFIG[`weekly_top_${weeklyRank}`]?.image : base.image;
  //       return {
  //         id: slot,
  //         label: base.label,
  //         meta: weeklyRank ? `#${weeklyRank}` : base.meta,
  //         image: dynamicImage,
  //         earned: weeklyRank != null,
  //         awardedAt: info.awardedAt,
  //         listIndex: info.listIndex,
  //         badgeText: weeklyRank ? `#${weeklyRank}` : null,
  //       };
  //     }

  //     if (slot === "monthly_top") {
  //       const info = getBadgeInfo(["monthly_top_1", "monthly_top_2", "monthly_top_3"]);
  //       const dynamicImage = monthlyRankBadge ? BADGE_CONFIG[`monthly_top_${monthlyRankBadge}`]?.image : base.image;
  //       return {
  //         id: slot,
  //         label: base.label,
  //         meta: monthlyRankBadge ? `#${monthlyRankBadge}` : base.meta,
  //         image: dynamicImage,
  //         earned: monthlyRankBadge != null,
  //         awardedAt: info.awardedAt,
  //         listIndex: info.listIndex,
  //         badgeText: monthlyRankBadge ? `#${monthlyRankBadge}` : null,
  //       };
  //     }

  //     if (slot === "tenure") {
  //       const info = getBadgeInfo(["tenure_6_months", "tenure_3_months"]);
  //       return {
  //         id: slot,
  //         label: tenureLabel,
  //         meta: tenureEarned ? "Completed" : base.meta,
  //         image: tenureImage,
  //         earned: tenureEarned,
  //         awardedAt: info.awardedAt,
  //         listIndex: info.listIndex,
  //         badgeText: null,
  //       };
  //     }

  //     if (slot === "yearly_milestone") {
  //       const info = getBadgeInfo("yearly_milestone");
  //       return {
  //         id: slot,
  //         label: base.label,
  //         meta: yearlyCount > 0 ? `${yearlyCount} yr${yearlyCount > 1 ? "s" : ""}` : base.meta,
  //         image: base.image,
  //         earned: yearlyCount > 0,
  //         awardedAt: info.awardedAt,
  //         listIndex: info.listIndex,
  //         badgeText: yearlyCount > 1 ? `×${yearlyCount}` : yearlyCount === 1 ? "1" : null,
  //       };
  //     }

  //     return null;
  //   }).filter(Boolean);

  //   // Sort: active/earned badges move to the front of the line (leftmost)
  //   // Within active badges, order by newest awarded timestamp / list index first
  //   return rawBadges.sort((a, b) => {
  //     if (a.earned !== b.earned) {
  //       return a.earned ? -1 : 1;
  //     }
  //     if (a.earned && b.earned) {
  //       if (a.awardedAt && b.awardedAt) {
  //         const tA = new Date(a.awardedAt).getTime();
  //         const tB = new Date(b.awardedAt).getTime();
  //         if (tA !== tB) return tB - tA;
  //       }
  //       return a.listIndex - b.listIndex;
  //     }
  //     return 0;
  //   });
  // }, [employeeBadges]);

  const achievementBadges = useMemo(() => {
    // 1. Normalise the list coming from the API
    const list = Array.isArray(employeeBadges)
      ? employeeBadges
      : Array.isArray(employeeBadges?.data)
        ? employeeBadges.data
        : Array.isArray(employeeBadges?.items)
          ? employeeBadges.items
          : [];

    // 2. Keep ONLY badges that belong to the previous week / previous month
    //    (plus tenure & yearly which never expire)
    const currentPeriodList = list.filter(isCurrentPeriodBadge);

    const getBadgeInfo = (codes) => {
      const codeArr = Array.isArray(codes) ? codes : [codes];
      const foundIdx = currentPeriodList.findIndex((b) =>
        codeArr.includes(b.badge_code)
      );
      if (foundIdx === -1)
        return { earned: false, awardedAt: null, listIndex: 999 };
      const item = currentPeriodList[foundIdx];
      return {
        earned: true,
        awardedAt:
          item.awarded_at || item.created_at || item.issued_at || null,
        listIndex: foundIdx,
      };
    };

    const has = (code) =>
      currentPeriodList.some((b) => b.badge_code === code);

    // Best weekly rank among the *current* period only
    let weeklyRank = null;
    if (has("weekly_top_1")) weeklyRank = 1;
    else if (has("weekly_top_2")) weeklyRank = 2;
    else if (has("weekly_top_3")) weeklyRank = 3;

    // Best monthly rank among the *current* period only
    let monthlyRankBadge = null;
    if (has("monthly_top_1")) monthlyRankBadge = 1;
    else if (has("monthly_top_2")) monthlyRankBadge = 2;
    else if (has("monthly_top_3")) monthlyRankBadge = 3;

    // Tenure: prefer 6 months over 3 months ONLY if date_of_joining is present
    const hasDoj = Boolean(employee?.date_of_joining);
    const has6 = hasDoj && has("tenure_6_months");
    const has3 = hasDoj && has("tenure_3_months");
    const tenureEarned = has6 || has3;
    const tenureLabel = has6 ? "6 Months" : has3 ? "3 Months" : "Tenure";
    const tenureImage = has6 ? sixMonthsBadge : threeMonthsBadge;

    // Yearly: count how many yearly_milestone badges exist (ONLY if date_of_joining is present)
    const yearlyCount = hasDoj
      ? currentPeriodList.filter(
          (b) => b.badge_code === "yearly_milestone"
        ).length
      : 0;

    const rawBadges = DISPLAY_SLOTS.map((slot) => {
      const base = BADGE_CONFIG[slot];

      if (slot === "hrs_50_week") {
        const info = getBadgeInfo("hrs_50_week");
        return {
          id: slot,
          label: base.label,
          meta: base.meta,
          image: base.image,
          earned: info.earned,
          awardedAt: info.awardedAt,
          listIndex: info.listIndex,
          badgeText: null,
        };
      }

      if (slot === "hrs_200_month") {
        const info = getBadgeInfo("hrs_200_month");
        return {
          id: slot,
          label: base.label,
          meta: base.meta,
          image: base.image,
          earned: info.earned,
          awardedAt: info.awardedAt,
          listIndex: info.listIndex,
          badgeText: null,
        };
      }

      if (slot === "weekly_top") {
        const info = getBadgeInfo([
          "weekly_top_1",
          "weekly_top_2",
          "weekly_top_3",
        ]);
        const dynamicImage = weeklyRank
          ? BADGE_CONFIG[`weekly_top_${weeklyRank}`]?.image
          : base.image;
        return {
          id: slot,
          label: base.label,
          meta: weeklyRank ? `#${weeklyRank}` : base.meta,
          image: dynamicImage,
          earned: weeklyRank != null,
          awardedAt: info.awardedAt,
          listIndex: info.listIndex,
          badgeText: weeklyRank ? `#${weeklyRank}` : null,
        };
      }

      if (slot === "monthly_top") {
        const info = getBadgeInfo([
          "monthly_top_1",
          "monthly_top_2",
          "monthly_top_3",
        ]);
        const dynamicImage = monthlyRankBadge
          ? BADGE_CONFIG[`monthly_top_${monthlyRankBadge}`]?.image
          : base.image;
        return {
          id: slot,
          label: base.label,
          meta: monthlyRankBadge ? `#${monthlyRankBadge}` : base.meta,
          image: dynamicImage,
          earned: monthlyRankBadge != null,
          awardedAt: info.awardedAt,
          listIndex: info.listIndex,
          badgeText: monthlyRankBadge ? `#${monthlyRankBadge}` : null,
        };
      }

      if (slot === "tenure") {
        const info = getBadgeInfo(["tenure_6_months", "tenure_3_months"]);
        return {
          id: slot,
          label: tenureLabel,
          meta: tenureEarned ? "Completed" : base.meta,
          image: tenureImage,
          earned: tenureEarned,
          awardedAt: info.awardedAt,
          listIndex: info.listIndex,
          badgeText: null,
        };
      }

      if (slot === "yearly_milestone") {
        const info = getBadgeInfo("yearly_milestone");
        return {
          id: slot,
          label: base.label,
          meta:
            yearlyCount > 0
              ? `${yearlyCount} yr${yearlyCount > 1 ? "s" : ""}`
              : base.meta,
          image: base.image,
          earned: yearlyCount > 0,
          awardedAt: info.awardedAt,
          listIndex: info.listIndex,
          badgeText:
            yearlyCount > 1
              ? `×${yearlyCount}`
              : yearlyCount === 1
                ? "1"
                : null,
        };
      }

      return null;
    }).filter(Boolean);

    // Sort: earned badges first, then by newest award date
    return rawBadges.sort((a, b) => {
      if (a.earned !== b.earned) return a.earned ? -1 : 1;
      if (a.earned && b.earned) {
        if (a.awardedAt && b.awardedAt) {
          const tA = new Date(a.awardedAt).getTime();
          const tB = new Date(b.awardedAt).getTime();
          if (tA !== tB) return tB - tA;
        }
        return a.listIndex - b.listIndex;
      }
      return 0;
    });
  }, [employeeBadges, employee?.date_of_joining]);

  const earnedBadgeCount = achievementBadges.filter((b) => b.earned).length;

  const display = (value, fallback = "Not set") => {
    if (value === null || value === undefined || value === "") return fallback;
    return value;
  };

  // Full lists (used by History modals)
  const complaintsList = useMemo(
    () => employeeNotes.filter((n) => n.type === "complaint"),
    [employeeNotes]
  );
  const warningsList = useMemo(
    () => employeeNotes.filter((n) => n.type === "warning"),
    [employeeNotes]
  );
  const recognitionsList = useMemo(
    () => employeeNotes.filter((n) => n.type === "recognition"),
    [employeeNotes]
  );

  // Open only (shown in the three cards)
  const openComplaints = useMemo(
    () => complaintsList.filter((n) => n.status !== "resolved"),
    [complaintsList]
  );
  const openWarnings = useMemo(
    () => warningsList.filter((n) => n.status !== "resolved"),
    [warningsList]
  );
  const openRecognitions = useMemo(
    () => recognitionsList.filter((n) => n.status !== "resolved"),
    [recognitionsList]
  );

  // Counts shown in profile Notes tab (open for complaints/warnings)
  const complaintsCount = openComplaints.length;
  const warningsCount = openWarnings.length;

  /* ── Dashboard Hero / Attention / Calendar Data ───── */
  const openCheckinModal = useCheckinStore((s) => s.open);
  const { data: todayCheckinData } = useTodayCheckin(isSelf && canLoadDashboard);
  const todayCheckin = todayCheckinData?.checkin || null;
  const isCheckedInToday = Boolean(todayCheckin);
  const todayWorkMode = (todayCheckin?.work_mode || todayCheckin?.location || "").toLowerCase();
  const isTodayWfh = todayWorkMode === "wfh" || todayWorkMode === "work_from_home" || todayWorkMode === "remote";

  const handleSaveEncordId = async (encordId) => {
    try {
      await saveMutation.mutateAsync({ encord_id: encordId });
      return true;
    } catch {
      toast.error("Could not save your Encord ID. Please try again.");
      return false;
    }
  };

  const { data: myEnrollments = [] } = useQuery({
    queryKey: ["my-assessment-enrollments"],
    queryFn: () => assessmentApi.getMyEnrollments(),
    enabled: isSelf && canLoadDashboard,
    staleTime: 60_000,
  });

  const { data: onboardingModules = [] } = useQuery({
    queryKey: ["onboarding-modules-summary"],
    queryFn: () => onboardingApi.getModules(false),
    enabled: isSelf && canLoadDashboard,
    staleTime: 5 * 60_000,
  });

  const { data: onboardingProgress = [] } = useQuery({
    queryKey: ["onboarding-progress-summary", employeeId],
    queryFn: () => onboardingApi.getProgress(employeeId),
    enabled: isSelf && !!employeeId && canLoadDashboard,
    staleTime: 60_000,
  });

  const { data: holidaysData = [] } = useQuery({
    queryKey: ["holidays", currentYear],
    queryFn: () => leaveApi.getHolidays(currentYear),
    enabled: canLoadDashboard,
    staleTime: 10 * 60_000,
  });

  const attentionItems = useMemo(() => {
    const items = [];
    const enrollmentsList = Array.isArray(myEnrollments) ? myEnrollments : myEnrollments?.items || [];
    const pendingAssessments = enrollmentsList.filter((e) => {
      const status = (e.status || "").toLowerCase();
      return status !== "completed" && status !== "submitted" && status !== "passed";
    });
    pendingAssessments.slice(0, 2).forEach((a) => {
      const due = a.deadline || a.due_date;
      const isOverdue = due ? new Date(due) < new Date() : false;
      const titleText = a.assessment_title || a.title || "Assessment";
      items.push({
        id: `assessment-${a.id || titleText}`,
        kind: "assessment",
        title: isOverdue ? `${titleText} is overdue` : `${titleText} is pending`,
        subtitle: due ? (
          <>
            The <strong className={isOverdue ? "font-bold text-[#A3142D]" : "font-semibold text-ink"}>deadline</strong>{" "}
            {isOverdue ? "was" : "is"}{" "}
            <strong className={isOverdue ? "font-bold text-[#A3142D]" : "font-semibold text-ink"}>
              {format(new Date(due), "d MMM yyyy")}
            </strong>
          </>
        ) : (
          "Complete your assigned assessment"
        ),
        actionLabel: "Open",
        onClick: () => navigate("/employee/assessments"),
      });
    });

    const mods = Array.isArray(onboardingModules) ? onboardingModules : [];
    const prog = Array.isArray(onboardingProgress) ? onboardingProgress : [];
    if (mods.length > 0) {
      const completedModuleIds = new Set(
        prog.filter((p) => p.completed || p.is_completed || p.status === "completed").map((p) => p.module_id || p.id)
      );
      const doneCount = mods.filter((m) => completedModuleIds.has(m.id)).length;
      if (doneCount < mods.length) {
        const nextMod = mods.find((m) => !completedModuleIds.has(m.id));
        items.push({
          id: "onboarding-progress",
          kind: "onboarding",
          title: "Continue your onboarding",
          subtitle: `${nextMod?.title ? `Next is ${nextMod.title}, ` : ""}${doneCount} of ${mods.length} done`,
          actionLabel: "Continue",
          onClick: () => navigate("/employee/onboarding"),
        });
      }
    }

    const pendingWfh = (myWfh || []).filter((w) => (w.status || "pending").toLowerCase() === "pending");
    if (pendingWfh.length > 0) {
      const dates = pendingWfh
        .filter((w) => w.wfh_date)
        .map((w) => ({ first: w.wfh_date.split("T")[0], last: (w.end_date || w.wfh_date).split("T")[0] }))
        .sort((a, b) => a.first.localeCompare(b.first));
      const listed = dates.slice(0, 2).map((d) => format(parseISO(d.first), "d MMM")).join(" and ");
      const more = dates.length > 2 ? ` and ${dates.length - 2} more` : "";
      const allPassed = dates.length > 0 && dates.every((d) => d.last < todayStr);
      const many = pendingWfh.length > 1;
      items.push({
        id: "pending-wfh",
        kind: "wfh",
        title: `${pendingWfh.length} WFH request${many ? "s" : ""} ${allPassed ? "never got an answer" : "waiting for an answer"}`,
        subtitle: listed && `For ${listed}${more}${allPassed ? `, ${many ? "these dates have" : "this date has"} passed` : ""}`,
        actionLabel: "Review",
        onClick: () => setAttendanceModalTab("wfh"),
      });
    }

    return items;
  }, [myEnrollments, onboardingModules, onboardingProgress, myWfh, navigate, todayStr]);

  const checkinStatsByProject = useMemo(() => {
    const all = [...(myProjects?.permanent_projects || []), ...(myProjects?.temporary_projects || [])];
    return new Map(all.map((p) => [p.id, p.checkin_stats || {}]));
  }, [myProjects]);
  const projectCheckins = useMemo(() => {
    const stats = [...checkinStatsByProject.values()];
    return {
      count: Math.max(0, ...stats.map((s) => s.this_month_days || 0)),
      dates: stats.map((s) => s.last_checkin_date).filter(Boolean),
    };
  }, [checkinStatsByProject]);

  const monthCalendar = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const daysInMonth = getDaysInMonth(now);
    const firstDayOfMonth = startOfMonth(now);
    // Monday = 0 .. Sunday = 6
    const leadingBlanks = (getDay(firstDayOfMonth) + 6) % 7;

    const holidaySet = new Map();
    (Array.isArray(holidaysData) ? holidaysData : holidaysData?.fixed_holidays || []).forEach((h) => {
      const d = (h.date || h.holiday_date || "").split("T")[0];
      if (d) holidaySet.set(d, h.name || h.title || "Holiday");
    });

    const leaveDateSet = new Set();
    const halfLeaveSet = new Set();
    (allLeaves || []).forEach((l) => {
      if ((l.status || "").toLowerCase() !== "approved") return;
      if (!l.start_date) return;
      const start = parseISO(String(l.start_date).split("T")[0]);
      const end = l.end_date ? parseISO(String(l.end_date).split("T")[0]) : start;
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        if (d.getFullYear() === year && d.getMonth() === month) {
          leaveDateSet.add(format(d, "yyyy-MM-dd"));
          if (l.is_half_day || ["first_half", "second_half", "half_day"].includes(l.leave_type)) {
            halfLeaveSet.add(format(d, "yyyy-MM-dd"));
          }
        }
      }
    });

    const wfhDateSet = new Set();
    (myWfh || []).forEach((w) => {
      if ((w.status || "").toLowerCase() !== "approved") return;
      if (!w.wfh_date) return;
      const start = parseISO(String(w.wfh_date).split("T")[0]);
      const end = w.end_date ? parseISO(String(w.end_date).split("T")[0]) : start;
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        if (d.getFullYear() === year && d.getMonth() === month) {
          wfhDateSet.add(format(d, "yyyy-MM-dd"));
        }
      }
    });

    const activeHoursSet = new Set();
    (dailyData || []).forEach((d) => {
      if ((d.employee_hours || 0) > 0 && d.date) {
        activeHoursSet.add(String(d.date).split("T")[0]);
      }
    });

    const todayIso = format(now, "yyyy-MM-dd");
    const joinedIso = String(employee?.date_of_joining || "").split("T")[0];

    // Working days so far: no weekends, holidays or full days of leave.
    const workdays = [];
    for (let day = 1; day <= now.getDate(); day++) {
      const d = new Date(year, month, day);
      const iso = format(d, "yyyy-MM-dd");
      if ([0, 6].includes(d.getDay()) || holidaySet.has(iso) || iso < joinedIso) continue;
      if (leaveDateSet.has(iso) && !halfLeaveSet.has(iso)) continue;
      if (iso === todayIso && isSelf && !isCheckedInToday) continue;
      workdays.push(iso);
    }
    const { days: checkinDays, exact: daysAreExact } = resolveCheckinDays({
      record: checkinRecord,
      workdays,
      knownDates: [...activeHoursSet, ...projectCheckins.dates],
      count: projectCheckins.count,
    });
    // Today's own check-in is always the freshest.
    if (isCheckedInToday) checkinDays.set(todayIso, isTodayWfh ? "WFH" : "WFO");

    let officeCount = 0;
    let wfhCount = 0;
    let leaveCount = 0;
    let holidayCount = 0;
    let checkedInCount = 0;

    const cells = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ empty: true, key: `blank-${i}` });
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(year, month, day);
      const iso = format(dateObj, "yyyy-MM-dd");
      const dayOfWeek = dateObj.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isToday = iso === todayIso;
      const isPastOrToday = iso <= todayIso;

      let type = "neutral";
      if (holidaySet.has(iso)) {
        type = "holiday";
        holidayCount += 1;
      } else if (leaveDateSet.has(iso) && !isWeekend) {
        type = "leave";
        leaveCount += halfLeaveSet.has(iso) ? 0.5 : 1;
        // The other half of a half-day leave is a working half day.
        if (halfLeaveSet.has(iso) && isPastOrToday && checkinDays.has(iso)) {
          if (checkinDays.get(iso) === "WFH") wfhCount += 0.5;
          else officeCount += 0.5;
          checkedInCount += 1;
        }
      } else if (
        checkinDays.get(iso) === "WFH" ||
        // An approved day counts, unless the record shows they came in or did not check in.
        (wfhDateSet.has(iso) &&
          !isWeekend &&
          checkinDays.get(iso) !== "WFO" &&
          !(daysAreExact && iso < todayIso && !checkinDays.has(iso)))
      ) {
        type = "wfh";
        wfhCount += 1;
        if (isPastOrToday) checkedInCount += 1;
      } else if (isPastOrToday && checkinDays.has(iso)) {
        type = "office";
        officeCount += 1;
        checkedInCount += 1;
      }

      cells.push({
        empty: false,
        key: iso,
        day,
        iso,
        label: format(dateObj, "EEE d MMM"),
        type,
        isToday,
        isWeekend,
        isFuture: iso > todayIso,
        isHalfLeave: type === "leave" && halfLeaveSet.has(iso),
        unconfirmed: !daysAreExact && type === "neutral" && iso < todayIso && !isWeekend,
        noCheckin: daysAreExact && type === "neutral" && iso < todayIso && !isWeekend,
        holidayName: holidaySet.get(iso),
      });
    }

    // Without the exact days, the count still says how many were in the office.
    const totalCheckedIn = checkinRecord
      ? checkinDays.size
      : Math.max(checkedInCount, projectCheckins.count);
    if (!daysAreExact) officeCount += totalCheckedIn - checkedInCount;
    return {
      monthName: format(now, "MMMM"),
      monthShort: format(now, "MMM"),
      daysInMonth,
      todayDay: now.getDate(),
      cells,
      officeCount,
      wfhCount,
      leaveCount,
      holidayCount,
      totalCheckedIn,
    };
  }, [holidaysData, allLeaves, myWfh, dailyData, isSelf, isCheckedInToday, isTodayWfh, projectCheckins, checkinRecord, employee?.date_of_joining]);

  const firstName = useMemo(() => {
    const n = (profile.name || "").trim();
    if (!n) return "there";
    return n.split(/\s+/)[0];
  }, [profile.name]);

  const monthActiveDaySet = useMemo(() => {
    const s = new Set();
    (dailyData || []).forEach((d) => {
      if ((d.employee_hours || 0) > 0 && d.date) {
        s.add(parseISO(String(d.date).split("T")[0]).getDate());
      }
    });
    return s;
  }, [dailyData]);

  /* ── What the cards show ─────────────────────────── */
  const portal = location.pathname.startsWith("/admin") ? "/admin" : isPortalView ? "/pm" : "/employee";
  const goToLeaves = () =>
    navigate({ "/admin": "/admin/leaves", "/pm": "/pm/my-leaves", "/employee": "/employee/leaves" }[portal]);

  const workPlace = isTodayWfh ? "working from home" : "working from office";
  // Only the signed-in person's own check-in is known here.
  const checkinStatus = !isSelf
    ? null
    : isCheckedInToday
      ? { done: true, label: `Checked in, ${workPlace}` }
      : { done: false, label: "Not checked in yet", onClick: openCheckinModal };
  const todayText = !isSelf ? null : isCheckedInToday ? workPlace : "not checked in";

  const rankText = (rank) => (!isSelf ? "Not shown" : rank ? `#${rank}` : "No rank yet");

  const leaveRows = [
    { key: "paid", label: "Paid leave", icon: "cal", tone: "brand", left: leavesAndWfhStats.paidRemaining, total: leavesAndWfhStats.paidQuota },
    { key: "floater", label: "Floater leave", icon: "star", tone: "amber", left: leavesAndWfhStats.floaterRemaining, total: leavesAndWfhStats.floaterQuota },
    { key: "wfh", label: "Work from home", icon: "home", tone: "violet", left: leavesAndWfhStats.wfhRemaining, total: leavesAndWfhStats.wfhQuota },
  ].map((row) => ({ ...row, onClick: () => setAttendanceModalTab(row.key) }));

  const projectRows = allEmployeeProjects.map((p) => {
    const stats = checkinStatsByProject.get(p.sub_project_id);
    return {
      id: p.id,
      name: p.name,
      symbol: (p.name.match(/[a-z0-9]/i)?.[0] || "P").toUpperCase(),
      detail: `${p.role}${p.startDate !== "-" ? `, since ${p.startDate.replace(/^0/, "")}` : ""}`,
      active: p.status === "active",
      monthDays: stats?.this_month_days ?? 0,
      totalDays: stats?.total_days,
    };
  });

  const noteRows = [
    { key: "complaints", title: "Complaints", count: complaintsCount, emptyText: "No open complaints", icon: "alert", tone: "red", data: complaintsList, addType: "complaint" },
    { key: "warnings", title: "Warnings", count: warningsCount, emptyText: "No open warnings", icon: "warn", tone: "amber", data: warningsList, addType: "warning" },
    { key: "recognitions", title: "Recognition", count: recognitionsList.length, emptyText: "No recognition yet", icon: "medal", tone: "brand", data: recognitionsList, addType: "recognition" },
  ].map(({ data, addType, ...row }) => ({
    ...row,
    onHistory: () => setNotesModal({ isOpen: true, type: row.key, title: `${row.title} History`, data }),
    onAdd:
      canManageNotes && !isSelf
        ? () => {
            setNoteForm({ title: "", content: "", severity: "medium" });
            setNoteFormError("");
            setAddNoteModal({ isOpen: true, type: addType });
          }
        : undefined,
  }));

  const reviewRows = [...perfReviews]
    .sort((a, b) => String(b.period || "").localeCompare(String(a.period || "")))
    .map((review) => {
      const ratings = (review.parameter_values || []).map((p) => p.pm_rating).filter((r) => r != null);
      return {
        id: review.id,
        period: /^\d{4}-\d{2}$/.test(review.period || "")
          ? format(parseISO(`${review.period}-01`), "MMMM yyyy")
          : review.period || "Review",
        comment: review.overall_comment || "No detailed comments.",
        rating: ratings.length ? (ratings.reduce((sum, r) => sum + r, 0) / ratings.length).toFixed(1) : null,
      };
    });

  return (
    <div className="flex w-full flex-col gap-[11.2px] text-ink">
      {/* Back button when viewing from Admin/PM */}
      {showBackButton && (
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back
          </button>
        </div>
      )}

      <HeroCard
        profile={{ ...profile, tenure: profile.tenure.replace(/ (Month|Year)/g, (word) => word.toLowerCase()) }}
        greeting={isSelf ? "Welcome back," : undefined}
        name={isSelf ? firstName : profile.name}
        showPhoto={!isSelf}
        onMoreSkills={isSelf ? () => navigate(`${portal}/profile`) : undefined}
        status={checkinStatus}
        onEdit={isSelf ? undefined : enterEditMode}
        encord={{ canAdd: isSelf, saving: saveMutation.isPending, onSave: handleSaveEncordId }}
      />

      <div className="flex flex-wrap items-stretch gap-[11.2px]">
        {(isSelf || attentionItems.length > 0) && (
          <AttentionCard items={attentionItems} style={{ flex: "38 1 min(100%, 416px)", animationDelay: "0.22s" }} />
        )}
        <MonthCard
          title={isSelf ? `My ${monthCalendar.monthName}` : monthCalendar.monthName}
          month={monthCalendar}
          todayText={todayText}
          style={{ flex: "62 1 min(100%, 608px)", animationDelay: "0.28s" }}
        />
      </div>

      <div className="flex flex-wrap items-stretch gap-[11.2px]">
        <LeaveLeftCard rows={leaveRows} onSeeDetails={() => setAttendanceModalTab("paid")} style={{ flex: "1 1 300px", animationDelay: "0.34s" }} />
        <RatingCard
          rating={latestRating}
          ranks={[
            { label: "Previous day", value: rankText(dailyRank) },
            { label: "This week", value: rankText(weeklyRank) },
            { label: "This month", value: rankText(monthlyRank) },
          ]}
          style={{ flex: "1 1 300px", animationDelay: "0.40s" }}
        />
        <HoursCard
          month={monthCalendar}
          monthLabel={currentMonthLabel}
          total={totalDailyHours}
          stats={activityStats}
          activeDays={monthActiveDaySet}
          style={{ flex: "1 1 300px", animationDelay: "0.46s" }}
        />
      </div>

      <div className="flex flex-wrap items-stretch gap-[11.2px]">
        <ProjectsCard
          title={isSelf ? "My projects" : "Projects"}
          projects={projectRows}
          onLogs={() => setShowLogsModal(true)}
          onViewAll={() => navigate(`${portal}/projects`)}
          onOpen={() => navigate(`${portal}/projects`)}
          style={{ flex: "60 1 min(100%, 608px)", animationDelay: "0.52s" }}
        />
        <NotesCard
          tab={bottomTab}
          onTab={setBottomTab}
          showNotes={canViewNotes}
          notes={noteRows}
          reviews={reviewRows}
          style={{ flex: "40 1 min(100%, 384px)", animationDelay: "0.58s" }}
        />
      </div>

      <BadgesCard badges={achievementBadges.map(toBadge)} onLogs={() => setShowBadgeLogsModal(true)} style={{ animationDelay: "0.64s" }} />

      {/* ════════════ ADD NOTE MODAL ════════════ */}
      {addNoteModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[rgba(13,18,48,.55)]">
          <div className="bg-white border border-stone-200 rounded-t-2xl sm:rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${addNoteModal.type === "complaint"
                    ? "bg-rose-50 text-rose-600"
                    : addNoteModal.type === "warning"
                      ? "bg-amber-50 text-amber-600"
                      : "bg-indigo-50 text-indigo-600"
                    }`}
                >
                  {addNoteModal.type === "complaint" ? (
                    <AlertCircle className="w-4 h-4" />
                  ) : addNoteModal.type === "warning" ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <Award className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-stone-800">
                    Add{" "}
                    {addNoteModal.type === "complaint"
                      ? "Complaint"
                      : addNoteModal.type === "warning"
                        ? "Warning"
                        : "Recognition"}
                  </h3>
                  <p className="text-[10px] text-stone-400">
                    This will be visible on the employee’s profile
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAddNoteModal({ isOpen: false, type: null })}
                className="w-8 h-8 rounded-control-sm text-stone-400 hover:text-stone-600 hover:bg-stone-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Title
                </label>
                <input
                  type="text"
                  value={noteForm.title}
                  onChange={(e) =>
                    setNoteForm((f) => ({ ...f, title: e.target.value }))
                  }
                  placeholder="Short title…"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Details
                </label>
                <textarea
                  value={noteForm.content}
                  onChange={(e) =>
                    setNoteForm((f) => ({ ...f, content: e.target.value }))
                  }
                  rows={4}
                  placeholder="Describe the issue or recognition…"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 resize-none"
                />
              </div>

              {(addNoteModal.type === "complaint" ||
                addNoteModal.type === "warning") && (
                  <div>
                    <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Severity
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      {["low", "medium", "high"].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() =>
                            setNoteForm((f) => ({ ...f, severity: s }))
                          }
                          className={`flex-1 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${noteForm.severity === s
                            ? s === "high"
                              ? "bg-rose-50 border-rose-300 text-rose-700"
                              : s === "medium"
                                ? "bg-amber-50 border-amber-300 text-amber-700"
                                : "bg-indigo-50 border-emerald-300 text-emerald-700"
                            : "bg-white border-stone-200 text-stone-500 hover:bg-stone-50"
                            }`}
                        >
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

              {noteFormError && (
                <p className="text-xs font-medium text-rose-600">
                  {noteFormError}
                </p>
              )}
            </div>

            <div className="px-4 py-3 border-t border-stone-100 bg-stone-50/60 flex items-center justify-end gap-2">
              <button
                onClick={() => setAddNoteModal({ isOpen: false, type: null })}
                className="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (!noteForm.title.trim() || !noteForm.content.trim()) {
                    setNoteFormError("Title and details are required.");
                    return;
                  }
                  setNoteFormError("");
                  createNoteMutation.mutate({
                    employee_id: Number(employeeId),
                    type: addNoteModal.type,
                    title: noteForm.title.trim(),
                    content: noteForm.content.trim(),
                    severity:
                      addNoteModal.type === "recognition"
                        ? null
                        : noteForm.severity,
                  });
                }}
                disabled={createNoteMutation.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-indigo-600 disabled:opacity-60"
              >
                {createNoteMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Add{" "}
                {addNoteModal.type === "complaint"
                  ? "Complaint"
                  : addNoteModal.type === "warning"
                    ? "Warning"
                    : "Recognition"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════ NOTES HISTORY MODAL ════════════════ */}
      {notesModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[rgba(13,18,48,.55)]">
          <div className="bg-white border border-stone-200 rounded-t-2xl sm:rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[85vh]">
            <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${notesModal.type === "complaints"
                    ? "bg-rose-50 text-rose-600"
                    : notesModal.type === "warnings"
                      ? "bg-amber-50 text-amber-600"
                      : "bg-indigo-50 text-indigo-600"
                    }`}
                >
                  {notesModal.type === "complaints" ? (
                    <AlertCircle className="w-4 h-4" />
                  ) : notesModal.type === "warnings" ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <Award className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-stone-800">
                    {notesModal.title}
                  </h3>
                  <p className="text-[10px] text-stone-400">
                    Complete history of records
                  </p>
                </div>
              </div>
              <button
                onClick={() => setNotesModal({ ...notesModal, isOpen: false })}
                className="w-8 h-8 rounded-control-sm text-stone-400 hover:text-stone-600 hover:bg-stone-100 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto db-scroll space-y-2 flex-1">
              {notesModal.data.length === 0 ? (
                <p className="text-xs text-stone-400 italic text-center py-8">
                  No records available.
                </p>
              ) : (
                [...(notesModal.data || [])].reverse().map((item, idx) => (
                  <div
                    key={item.id ?? idx}
                    className={`p-3 rounded-xl border ${notesModal.type === "complaints"
                      ? "bg-rose-50/30 border-rose-100"
                      : notesModal.type === "warnings"
                        ? "bg-amber-50/30 border-amber-100"
                        : "bg-indigo-50/30 border-indigo-100"
                      }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <p className="text-xs font-semibold text-stone-800">
                        {item.title || "Untitled"}
                      </p>
                      {item.status === "resolved" && (
                        <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-emerald-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded">
                          Resolved
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      {item.content ||
                        item.message ||
                        item.reason ||
                        item.note ||
                        "—"}
                    </p>
                    {item.severity && (
                      <p className="mt-1 text-[10px] text-stone-500">
                        Severity:{" "}
                        <span className="font-medium capitalize">
                          {item.severity}
                        </span>
                      </p>
                    )}
                    {item.resolution_note && (
                      <p className="mt-1.5 text-[10px] text-stone-500 italic">
                        Resolution: {item.resolution_note}
                      </p>
                    )}
                    {item.issued_at && (
                      <p className="mt-1 text-[9px] text-stone-400">
                        {format(parseISO(item.issued_at), "dd MMM yyyy")}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="px-4 py-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-400">
              <span>{notesModal.data.length} total entries</span>
              <button
                onClick={() => setNotesModal({ ...notesModal, isOpen: false })}
                className="px-3 py-1.5 bg-stone-800 hover:bg-stone-900 text-white font-medium rounded-xl text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════ PROJECT LOGS MODAL ════════════════ */}
      {showLogsModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[rgba(13,18,48,.55)]">
          <div className="bg-white border border-stone-200 rounded-t-2xl sm:rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[85vh]">
            <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between bg-white/50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-100/50 text-indigo-600 border border-indigo-200/50 flex items-center justify-center shadow-sm">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-stone-800">
                    All Project Logs
                  </h3>
                  <p className="text-[10px] text-stone-400">
                    Complete history of assigned projects
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowLogsModal(false)}
                className="w-8 h-8 rounded-control-sm text-stone-400 hover:text-stone-600 hover:bg-stone-200/50 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto db-scroll space-y-2 flex-1">
              {allEmployeeProjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center mb-3">
                    <History className="w-5 h-5 text-stone-400" />
                  </div>
                  <p className="text-xs font-semibold text-stone-600">No project logs available.</p>
                  <p className="text-[10px] text-stone-400 mt-1">Assignments will appear here once allocated.</p>
                </div>
              ) : (
                allEmployeeProjects.map((item) => {
                  const isActive = item.status === "active";
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-xl border ${isActive
                        ? "bg-indigo-50/40 border-indigo-100"
                        : "bg-stone-50 border-stone-100"
                        }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`px-2 py-0.5 text-[8.5px] font-bold uppercase rounded-md shrink-0 ${isActive
                              ? "bg-indigo-600 text-white"
                              : "bg-stone-200 text-stone-600"
                              }`}
                          >
                            {isActive ? "Active" : "Completed"}
                          </span>
                          <h4 className="font-bold text-stone-800 text-xs truncate">
                            {item.name}
                          </h4>
                        </div>
                        <span className="text-[9px] text-stone-400 font-data shrink-0">
                          {item.startDate} — {item.endDate}
                        </span>
                      </div>
                      <p className="text-[10px] text-stone-500">
                        Role:{" "}
                        <strong className="text-stone-700">{item.role}</strong>
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-3 border-t border-stone-100 bg-white flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-500">
                {allEmployeeProjects.length} total assignment{allEmployeeProjects.length !== 1 ? 's' : ''}
              </span>
              <button onClick={() => setShowLogsModal(false)} className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg text-xs transition-colors shadow-sm cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showBadgeLogsModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[rgba(13,18,48,.55)]">
          <div className="bg-white border border-stone-200 rounded-t-2xl sm:rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[85vh]">
            <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between bg-white/50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-100/50 text-indigo-600 border border-indigo-200/50 flex items-center justify-center shadow-sm">
                  <BadgeCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-stone-800">
                    Badge History
                  </h3>
                  <p className="text-[10px] text-stone-400">
                    History of earned badges and milestones
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBadgeLogsModal(false)}
                className="w-8 h-8 rounded-control-sm text-stone-400 hover:text-stone-600 hover:bg-stone-200/50 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto db-scroll space-y-2 flex-1">
              {badgeLogsLoading ? (
                <div className="flex items-center justify-center py-10">
                  <span className="text-xs text-stone-400">Loading logs...</span>
                </div>
              ) : badgeLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center mb-3">
                    <BadgeCheck className="w-5 h-5 text-stone-400" />
                  </div>
                  <p className="text-xs font-semibold text-stone-600">No badge logs available.</p>
                  <p className="text-[10px] text-stone-400 mt-1">Badge achievements will appear here.</p>
                </div>
              ) : (
                badgeLogs.map((log) => {
                  return (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl border bg-stone-50 border-stone-100 flex items-center gap-3"
                    >
                      <div className="w-10 h-10 rounded-full bg-white border border-stone-200 shadow-sm flex items-center justify-center shrink-0">
                        <img
                          src={
                            log.badge_code === "tenure_6_months" ? sixMonthsBadge :
                              log.badge_code === "tenure_3_months" ? threeMonthsBadge :
                                BADGE_CONFIG[log.badge_code]?.image || threeMonthsBadge
                          }
                          alt={log.badge_name || log.badge_code}
                          className="w-6 h-6 object-contain"
                        />
                      </div>
                      <div className="flex flex-col flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <h4 className="font-bold text-stone-800 text-xs truncate">
                            {log.badge_name || log.badge_code}
                          </h4>
                          <span className="text-[9px] text-stone-400 font-data shrink-0 ml-2">
                            {display(log.created_at?.split('T')[0])}
                          </span>
                        </div>
                        <p className="text-[10px] text-stone-500">
                          Action: <strong className="text-indigo-600 capitalize">{log.action}</strong>
                          {log.period_start && log.period_end && ` • ${log.period_start} to ${log.period_end}`}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-4 py-3 border-t border-stone-100 bg-white flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-500">
                {badgeLogs.length} total record{badgeLogs.length !== 1 ? 's' : ''}
              </span>
              <button onClick={() => setShowBadgeLogsModal(false)} className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg text-xs transition-colors shadow-sm cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════ LEAVE DETAILS ════════════ */}
      {attendanceModalTab && (
        <LeaveDetailsModal
          name={employee?.name || profile.name}
          tab={attendanceModalTab}
          onTabChange={setAttendanceModalTab}
          records={leaveRecords}
          balances={Object.fromEntries(leaveRows.map((row) => [row.key, { left: row.left, total: row.total }]))}
          onClose={() => setAttendanceModalTab(null)}
          onOpenAll={isSelf ? goToLeaves : undefined}
        />
      )}

      {/* ════════════ EDIT PROFILE MODAL ════════════ */}
      {isEditing && editsAll && employee && (listMatches || listFailed) && (
        <EmployeeFormModal
          employee={listRow || { ...employee, assigned_projects: activeProjects.map((p) => p.name) }}
          skills={skillsList}
          saving={updateMutation.isPending}
          onClose={cancelEdit}
          onSave={({ data, photo }) => updateMutation.mutate({ id: employee.id, data, photo })}
        />
      )}
      {isEditing && !editsAll && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[rgba(13,18,48,.55)]">
          <div className="bg-white border border-stone-200 rounded-t-2xl sm:rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-stone-800">
                Edit Profile Information
              </h3>
              <button
                onClick={cancelEdit}
                className="w-8 h-8 rounded-control-sm text-stone-400 hover:text-stone-600 hover:bg-stone-100 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Email Address
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="employee@autonexai360.com"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="+91 XXXXX XXXXX"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Encord ID
                </label>
                <input
                  type="text"
                  value={editEncordId}
                  onChange={(e) => setEditEncordId(e.target.value)}
                  placeholder="john.encord@example.com"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Slack Member ID
                </label>
                <input
                  type="text"
                  value={editSlackId}
                  onChange={(e) => setEditSlackId(e.target.value)}
                  placeholder="U0123ABC456"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5 block">
                  Skills &amp; Competencies
                </label>
                <SkillsMultiSelect
                  selected={editSkills}
                  onChange={setEditSkills}
                  options={skillsList}
                  isLoading={skillsLoading}
                />
              </div>
              {(saveError || emailError) && (
                <div className="bg-rose-50 px-3 py-2 rounded-lg border border-rose-100">
                  {saveError && <p className="text-xs font-medium text-rose-600">{saveError}</p>}
                  {emailError && <p className="text-xs font-medium text-rose-600">{emailError}</p>}
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-t border-stone-100 bg-white/60 flex items-center justify-end gap-2">
              <button
                onClick={cancelEdit}
                className="px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-100"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saveMutation.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-semibold hover:bg-indigo-600 disabled:opacity-60"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeDashboard;





