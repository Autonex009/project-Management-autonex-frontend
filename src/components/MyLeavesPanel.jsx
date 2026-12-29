import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Button from "./ui/Button";
import DatePicker from "./ui/DatePicker";
import Modal from "./ui/Modal";
import { leaveApi, wfhApi } from "../services/api";
import Spinner from "./ui/LoadingSpinner";
import {
  Calendar,
  Plus,
  X,
  CheckCircle,
  XCircle,
  Clock,
  Home,
  AlertTriangle,
  Pencil,
  Trash2,
  HeartPulse,
  Star,
  FileText,
} from "lucide-react";
import Tabs from "./ui/Tabs";
import KpiCard, { KpiGrid } from "./ui/KpiCard";
import Toolbar from "./ui/Toolbar";
import SearchBar from "./ui/SearchBar";
import ExportButton from "./ui/ExportButton";
import Segmented from "./ui/Segmented";
import Badge from "./ui/Badge";
import IconTile from "./ui/IconTile";
import Table from "./ui/Table";
import { formatDisplayName } from "../utils/displayName";
import { format, parseISO } from "date-fns";
import toast from "react-hot-toast";
import Dropdown from "./ui/Dropdown";
import {
  getEndDateValidationMessage,
  isEndDateBeforeStartDate,
} from "../utils/dateValidation";
import {
  getLeaveTypeLabel,
  normalizeLeaveType,
  LEAVE_TYPE_OPTIONS,
  RAZORPAY_NEGATIVE_BALANCE_NOTE,
  getFloaterDatesForYear,
  registerHolidaysFromApi,
  isValidFloaterDate,
  getFloaterDateLabel,
  isNonWorkingDay,
  getNonWorkingDayLabel,
  getWorkingDayCount,
  countNonWorkingDaysInRange,
  toLocalISODate,
  getAnnualLeaveQuotaForYear,
  INTERN_MONTHLY_PAID_QUOTA,
  isIntern,
  validateConsecutiveLeaves,
  recordLeaveApplication,
} from "../utils/leaveTypes";
import OverLimitHoverCard from "./ui/OverLimitHoverCard";

import LeaveCalendar from "./LeaveCalendar";
import ConfirmDialog from "./ui/ConfirmDialog";

const TABS = ["Calendar", "My Leaves", "Work From Home"];

const today = toLocalISODate(new Date());

const checkHalfDayTiming = (startDateStr, slot) => {
  return null;
};

function FloaterDatePicker({
  value,
  onChange,
  label = "Date",
  required = false,
}) {
  const currentYear = new Date().getFullYear();
  const nextYear = currentYear + 1;

  const { data: currHolidays } = useQuery({
    queryKey: ["leave-holidays", currentYear],
    queryFn: () => leaveApi.getHolidays(currentYear),
    staleTime: 5 * 60 * 1000,
  });
  const { data: nextHolidays } = useQuery({
    queryKey: ["leave-holidays", nextYear],
    queryFn: () => leaveApi.getHolidays(nextYear),
    staleTime: 5 * 60 * 1000,
  });

  const upcomingFloaterDates = useMemo(() => {
    if (currHolidays) registerHolidaysFromApi(currentYear, currHolidays);
    if (nextHolidays) registerHolidaysFromApi(nextYear, nextHolidays);
    const combined = [
      ...getFloaterDatesForYear(currentYear),
      ...getFloaterDatesForYear(nextYear),
    ];
    return combined.filter((d) => d.date >= today);
  }, [currentYear, nextYear, currHolidays, nextHolidays]);

  const isInvalid = value && !isValidFloaterDate(value);
  const matchedLabel = value ? getFloaterDateLabel(value) : null;
  return (
    <div className="md:col-span-2 space-y-2">
      <label className="block text-sm font-medium text-slate-700">
        {label}
      </label>
      <DatePicker
        type="date"
        value={value}
        onChange={onChange}
        error={isInvalid}
        required={required}
      />
      {isInvalid && (
        <p className="text-xs text-red-600 flex items-center gap-1">
          <AlertTriangle className="w-3 h-3 inline-block" /> This date is not an
          approved floater holiday date.
        </p>
      )}
      {matchedLabel && !isInvalid && (
        <p className="text-xs text-emerald-700">Approved: {matchedLabel}</p>
      )}
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
        <p className="text-xs font-medium text-amber-800 mb-1.5">
          Floater Leave can only be taken on these approved dates:
        </p>
        <div className="flex flex-wrap gap-1.5">
          {upcomingFloaterDates.length > 0 ? (
            upcomingFloaterDates.map((d) => (
              <button
                key={d.date}
                type="button"
                onClick={() => onChange({ target: { value: d.date } })}
                className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${value === d.date
                  ? "bg-amber-600 text-white"
                  : "bg-white border border-amber-300 text-amber-800 hover:bg-amber-100"
                  }`}
              >
                {d.date.slice(5)} — {d.label}
              </button>
            ))
          ) : (
            <span className="text-xs text-amber-700">
              No upcoming floater dates for this year.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function DateRangeSummary({ startDate, endDate, isHalfDay = false }) {
  if (!startDate || !endDate || (!isHalfDay && endDate < startDate))
    return null;
  const effectiveEndDate = isHalfDay ? startDate : endDate;
  const workingDays = getWorkingDayCount(
    startDate,
    effectiveEndDate,
    isHalfDay,
  );
  const skipped = isHalfDay
    ? 0
    : countNonWorkingDaysInRange(startDate, effectiveEndDate);
  const startNonWorking = isNonWorkingDay(startDate);
  const endNonWorking = !isHalfDay && isNonWorkingDay(effectiveEndDate);
  if (workingDays === 0) {
    return (
      <div className="md:col-span-2">
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>
            No working days in this range — all selected dates are weekends or
            public holidays. Please adjust your dates.
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className="md:col-span-2 space-y-2">
      {(startNonWorking || endNonWorking) && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>
            {startNonWorking && (
              <>
                Start date falls on a{" "}
                <strong>{getNonWorkingDayLabel(startDate)}</strong>.{" "}
              </>
            )}
            {endNonWorking && (
              <>
                End date falls on a{" "}
                <strong>{getNonWorkingDayLabel(effectiveEndDate)}</strong>.{" "}
              </>
            )}
            Weekends and public holidays are not counted as leave days.
          </span>
        </div>
      )}
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
        <span className="font-medium">
          {workingDays} working day{workingDays !== 1 ? "s" : ""}
        </span>
        {skipped > 0 && (
          <span className="text-slate-400">
            — {skipped} weekend{skipped !== 1 ? "s" : ""}/holiday
            {skipped !== 1 ? "s" : ""} will be automatically skipped
          </span>
        )}
      </div>
    </div>
  );
}

const STATUS_STYLES = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
};

const BALANCE_ACCENTS = {
  paid: "border-blue-200 bg-blue-50/60",
  casual_sick: "border-emerald-200 bg-emerald-50/60",
  floater: "border-amber-200 bg-amber-50/60",
};

// StatCard tone + icon per leave type (mapped from the accent colours above).
const BALANCE_TONES = {
  paid: "sky",
  casual_sick: "emerald",
  floater: "amber",
};
const BALANCE_ICONS = {
  paid: Calendar,
  casual_sick: HeartPulse,
  floater: Star,
};

/**
 * Self-service leave & WFH management panel. Reads the signed-in user's
 * employee_id from localStorage, so it works identically for employees and PMs
 * (PMs are linked to an employee record at login). All requests go through the
 * shared leave/WFH APIs; approval/rejection is performed by the PM (for
 * employees) or Admin (for PMs) elsewhere.
 */
const MyLeavesPanel = ({
  title = "Leaves & Attendance",
  subtitle = "Manage your time off and WFH requests",
}) => {
  const queryClient = useQueryClient();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const employeeId = user.employee_id;

  const [activeTab, setActiveTab] = useState("Calendar");
  const [leaveSearch, setLeaveSearch] = useState("");
  const [leaveStatusFilter, setLeaveStatusFilter] = useState("all");
  const [leavePage, setLeavePage] = useState(1);
  const [wfhSearch, setWfhSearch] = useState("");
  const [wfhStatusFilter, setWfhStatusFilter] = useState("all");
  const [wfhPage, setWfhPage] = useState(1);
  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [showWfhForm, setShowWfhForm] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    leave_type: "paid",
    start_date: "",
    end_date: "",
    reason: "",
    is_half_day: false,
    half_day_slot: "",
    is_emergency: false,
  });
  const [wfhForm, setWfhForm] = useState({
    wfh_date: "",
    end_date: "",
    reason: "",
  });
  const [editingLeave, setEditingLeave] = useState(null);
  const [editForm, setEditForm] = useState({
    leave_type: "paid",
    start_date: "",
    end_date: "",
    reason: "",
    is_half_day: false,
    half_day_slot: "",
    is_emergency: false,
  });
  const [editingWfh, setEditingWfh] = useState(null);
  const [editWfhForm, setEditWfhForm] = useState({
    wfh_date: "",
    end_date: "",
    reason: "",
  });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [wfhDeleteConfirm, setWfhDeleteConfirm] = useState(null);
  const [formLeaveType, setFormLeaveType] = useState("paid");
  const [editFormLeaveType, setEditFormLeaveType] = useState("paid");

  // Edit/delete only allowed when the date is strictly in the future AND status is pending
  const canModify = (leave) => leave.start_date > today && (leave.status === "pending" || !leave.status);
  const canModifyWfh = (wfh) => wfh.wfh_date > today && (wfh.status === "pending" || !wfh.status);

  const { data: allLeaves = [], isLoading } = useQuery({
    queryKey: ["my-leaves", employeeId],
    queryFn: () => leaveApi.getAll({ employee_id: employeeId }),
    enabled: !!employeeId,
  });

  const { data: serverBalances } = useQuery({
    queryKey: ["leave-balances", employeeId],
    queryFn: () => leaveApi.getBalances({ employee_id: employeeId }),
    enabled: !!employeeId,
  });

  const { data: myWfh = [] } = useQuery({
    queryKey: ["my-wfh", employeeId],
    queryFn: () => wfhApi.getAll({ employee_id: employeeId }),
    enabled: !!employeeId,
  });

  // ── Leave balances ──
  // Uses server-authoritative balance (respects promotion cutoff dates automatically).
  // Falls back to local calculation if server data is loading.
  const intern = isIntern(user.employee_type);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-based
  const balances = useMemo(() => {
    if (serverBalances) {
      const cards = [];
      // TEMPORARILY PAUSED: Sick / Casual leave KPI is hidden (only 2 cards: Paid & Floater)
      const order = ["paid", "floater"];
      order.forEach((t) => {
        if (serverBalances[t]) {
          cards.push({
            type: t,
            quota: serverBalances[t].quota,
            used: serverBalances[t].used,
            remaining: serverBalances[t].remaining,
            period: serverBalances[t].period || "year",
          });
        }
      });
      return cards;
    }

    const yearQuotas = getAnnualLeaveQuotaForYear(currentYear);
    const usedYear = {};
    Object.keys(yearQuotas).forEach((t) => {
      usedYear[t] = 0;
    });
    let paidUsedThisMonth = 0;
    allLeaves.forEach((leave) => {
      if ((leave.status || "pending") !== "approved") return;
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
        if (type in usedYear) {
          usedYear[type] += days;
        }
        return;
      }
      const d = new Date(leave.start_date + "T00:00:00");
      if (intern && type === "paid") {
        if (d.getFullYear() === currentYear && d.getMonth() === currentMonth)
          paidUsedThisMonth += days;
        return;
      }
      if (!(type in usedYear)) return;
      if (d.getFullYear() !== currentYear) return;
      usedYear[type] += days;
    });

    const cards = [];
    if (intern) {
      cards.push({
        type: "paid",
        quota: INTERN_MONTHLY_PAID_QUOTA,
        used: paidUsedThisMonth,
        remaining: Math.max(INTERN_MONTHLY_PAID_QUOTA - paidUsedThisMonth, 0),
        period: "month",
      });
    } else {
      cards.push({
        type: "paid",
        quota: yearQuotas.paid,
        used: usedYear.paid,
        remaining: Math.max(yearQuotas.paid - usedYear.paid, 0),
        period: "year",
      });
    }
    // TEMPORARILY PAUSED: Sick / Casual leave KPI is hidden (only 2 cards: Paid & Floater)
    ["floater"].forEach((t) => {
      const quota = intern && t === "casual_sick" ? 0 : yearQuotas[t];
      cards.push({
        type: t,
        quota: quota,
        used: usedYear[t],
        remaining: Math.max(quota - usedYear[t], 0),
        period: "year",
      });
    });
    return cards;
  }, [serverBalances, allLeaves, intern, currentYear, currentMonth]);

  const createLeaveMutation = useMutation({
    mutationFn: (data) =>
      leaveApi.create({
        ...data,
        employee_id: employeeId,
        created_at: new Date().toISOString(),
        applied_on: format(new Date(), "yyyy-MM-dd"),
      }),
    onSuccess: (data, variables) => {
      recordLeaveApplication({ ...variables, ...data });
      queryClient.invalidateQueries({ queryKey: ["my-leaves"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      setShowLeaveForm(false);
      setLeaveForm({
        leave_type: "paid",
        start_date: "",
        end_date: "",
        reason: "",
        is_half_day: false,
        half_day_slot: "",
      });
      if (data.flagged) {
        toast.success(
          "Leave request submitted — flagged for exceeding monthly limit, awaiting approval with justification.",
        );
      } else {
        toast.success("Leave request submitted successfully");
      }
    },
    onError: (err) =>
      toast.error(
        err?.response?.data?.detail?.[0]?.msg ||
        err?.response?.data?.detail ||
        "Failed to submit leave",
      ),
  });

  const createWfhMutation = useMutation({
    mutationFn: (data) => wfhApi.create({ ...data, employee_id: employeeId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-wfh"] });
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      setShowWfhForm(false);
      setWfhForm({ wfh_date: "", end_date: "", reason: "" });
      toast.success("WFH request submitted successfully");
    },
    onError: (err) =>
      toast.error(
        err?.response?.data?.detail || "Failed to submit WFH request",
      ),
  });

  const updateLeaveMutation = useMutation({
    mutationFn: ({ id, data }) =>
      leaveApi.update(id, { ...data, employee_id: employeeId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-leaves"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      setEditingLeave(null);
      toast.success("Leave request updated");
    },
    onError: (err) =>
      toast.error(err?.response?.data?.detail || "Failed to update leave"),
  });

  const deleteLeaveMutation = useMutation({
    mutationFn: (id) => leaveApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-leaves"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("Leave request deleted");
    },
    onError: (err) =>
      toast.error(err?.response?.data?.detail || "Failed to delete leave"),
  });

  const updateWfhMutation = useMutation({
    mutationFn: ({ id, data }) =>
      wfhApi.update(id, { ...data, employee_id: employeeId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-wfh"] });
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      setEditingWfh(null);
      toast.success("WFH request updated");
    },
    onError: (err) =>
      toast.error(
        err?.response?.data?.detail || "Failed to update WFH request",
      ),
  });

  const deleteWfhMutation = useMutation({
    mutationFn: (id) => wfhApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-wfh"] });
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("WFH request deleted");
    },
    onError: (err) =>
      toast.error(
        err?.response?.data?.detail || "Failed to delete WFH request",
      ),
  });

  const handleLeaveSubmit = (e) => {
    e.preventDefault();
    if (!leaveForm.reason || !leaveForm.reason.trim()) {
      toast.error("Please enter a reason for your leave request.");
      return;
    }
    const isHalf =
      leaveForm.leave_type === "first_half" ||
      leaveForm.leave_type === "second_half";
    const sDate = leaveForm.start_date;
    const eDate = isHalf ? sDate : leaveForm.end_date;

    if (isHalf) {
      const timingErr = checkHalfDayTiming(sDate, leaveForm.leave_type);
      if (timingErr) {
        toast.error(timingErr);
        return;
      }
    } else {
      if (isEndDateBeforeStartDate(sDate, eDate)) {
        toast.error(getEndDateValidationMessage());
        return;
      }
    }

    if (getWorkingDayCount(sDate, eDate, isHalf) === 0) {
      toast.error(
        "No working days in the selected range. Please choose dates that include at least one working day.",
      );
      return;
    }

    if (leaveForm.leave_type === "floater") {
      if (!isValidFloaterDate(sDate)) {
        toast.error("Start date is not an approved floater holiday date.");
        return;
      }
      if (eDate !== sDate && !isValidFloaterDate(eDate)) {
        toast.error("End date is not an approved floater holiday date.");
        return;
      }
    }

    // Validate consecutive leaves safeguard
    if (
      leaveForm.leave_type !== "wfh" &&
      !validateConsecutiveLeaves(sDate, eDate, allLeaves, null, isHalf)
    ) {
      toast.error(
        "Safe guard triggered: You cannot apply for more than 5 consecutive leaves.",
      );
      return;
    }

    const payload = {
      ...leaveForm,
      employee_id: employeeId,
      is_half_day: isHalf,
      half_day_slot: isHalf ? leaveForm.leave_type : null,
      end_date: eDate,
      created_at: new Date().toISOString(),
      applied_on: format(new Date(), "yyyy-MM-dd"),
    };
    recordLeaveApplication(payload);
    createLeaveMutation.mutate(payload);
  };

  const handleWfhSubmit = (e) => {
    e.preventDefault();
    const todayStr = format(new Date(), "yyyy-MM-dd");
    if (!wfhForm.reason || !wfhForm.reason.trim()) {
      toast.error("Please enter a reason for your WFH request.");
      return;
    }
    if (!wfhForm.wfh_date) {
      toast.error("Please select a date");
      return;
    }
    createWfhMutation.mutate({ ...wfhForm, end_date: wfhForm.wfh_date });
  };

  const handleEditOpen = (leave) => {
    setEditingLeave(leave);
    setEditForm({
      leave_type: leave.leave_type,
      start_date: leave.start_date,
      end_date: leave.end_date,
      reason: leave.reason || "",
      is_half_day: leave.is_half_day || false,
      half_day_slot: leave.half_day_slot || "",
      is_emergency: leave.is_emergency || false,
    });
    setShowLeaveForm(false);
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editForm.reason || !editForm.reason.trim()) {
      toast.error("Please enter a reason for your leave request.");
      return;
    }
    const isHalf =
      editForm.leave_type === "first_half" ||
      editForm.leave_type === "second_half";
    const sDate = editForm.start_date;
    const eDate = isHalf ? sDate : editForm.end_date;

    const todayStr = format(new Date(), "yyyy-MM-dd");

    if (isHalf) {
      const timingErr = checkHalfDayTiming(sDate, editForm.leave_type);
      if (timingErr) {
        toast.error(timingErr);
        return;
      }
    } else {
      if (isEndDateBeforeStartDate(sDate, eDate)) {
        toast.error(getEndDateValidationMessage());
        return;
      }
    }

    if (getWorkingDayCount(sDate, eDate, isHalf) === 0) {
      toast.error(
        "No working days in the selected range. Please choose dates that include at least one working day.",
      );
      return;
    }

    if (editForm.leave_type === "floater") {
      if (!isValidFloaterDate(sDate)) {
        toast.error("Start date is not an approved floater holiday date.");
        return;
      }
      if (eDate !== sDate && !isValidFloaterDate(eDate)) {
        toast.error("End date is not an approved floater holiday date.");
        return;
      }
    }

    // Validate consecutive leaves safeguard
    if (
      editForm.leave_type !== "wfh" &&
      !validateConsecutiveLeaves(
        sDate,
        eDate,
        allLeaves,
        editingLeave.leave_id,
        isHalf,
      )
    ) {
      toast.error(
        "Safe guard triggered: You cannot apply for more than 5 consecutive leaves.",
      );
      return;
    }

    updateLeaveMutation.mutate({
      id: editingLeave.leave_id,
      data: {
        ...editForm,
        is_half_day: isHalf,
        half_day_slot: isHalf ? editForm.leave_type : null,
        end_date: eDate,
      },
    });
  };

  const handleDelete = (leave) => {
    setDeleteTarget(leave);
  };

  const handleWfhEditOpen = (wfh) => {
    setEditingWfh(wfh);
    setEditWfhForm({
      wfh_date: wfh.wfh_date,
      end_date: wfh.end_date || wfh.wfh_date,
      reason: wfh.reason || "",
    });
    setShowWfhForm(false);
  };

  const handleWfhEditSubmit = (e) => {
    e.preventDefault();
    const todayStr = format(new Date(), "yyyy-MM-dd");
    if (!editWfhForm.reason || !editWfhForm.reason.trim()) {
      toast.error("Please enter a reason for your WFH request.");
      return;
    }
    if (!editWfhForm.wfh_date) {
      toast.error("Please select a date");
      return;
    }
    updateWfhMutation.mutate({
      id: editingWfh.id,
      data: { ...editWfhForm, end_date: editWfhForm.wfh_date },
    });
  };

  const handleWfhDelete = (wfh) => {
    setWfhDeleteConfirm(wfh);
  };

  const myEmployeeIdSet = useMemo(() => {
    const s = new Set();
    const addId = (id) => {
      if (id != null) {
        s.add(id);
        s.add(Number(id));
        s.add(String(id));
      }
    };
    addId(employeeId);
    return s.size > 0 ? s : null;
  }, [employeeId]);

  const leaveCounts = useMemo(() => {
    const valid = allLeaves.filter((l) => l.start_date && l.end_date);
    return {
      all: valid.length,
      approved: valid.filter((l) => (l.status || "pending") === "approved").length,
      pending: valid.filter((l) => (l.status || "pending") === "pending").length,
      rejected: valid.filter((l) => (l.status || "pending") === "rejected").length,
    };
  }, [allLeaves]);

  const filteredLeaves = useMemo(() => {
    const q = leaveSearch.trim().toLowerCase();
    return allLeaves
      .filter((l) => l.start_date && l.end_date)
      .filter((l) => {
        if (leaveStatusFilter !== "all" && (l.status || "pending") !== leaveStatusFilter) return false;
        if (!q) return true;
        const typeLabel = getLeaveTypeLabel(l.leave_type).toLowerCase();
        return (
          typeLabel.includes(q) ||
          (l.reason || "").toLowerCase().includes(q) ||
          (l.approved_by_name || "").toLowerCase().includes(q) ||
          (l.start_date || "").includes(q)
        );
      });
  }, [allLeaves, leaveStatusFilter, leaveSearch]);

  const wfhCounts = useMemo(() => ({
    all: myWfh.length,
    approved: myWfh.filter((w) => (w.status || "pending") === "approved").length,
    pending: myWfh.filter((w) => (w.status || "pending") === "pending").length,
    rejected: myWfh.filter((w) => (w.status || "pending") === "rejected").length,
  }), [myWfh]);

  const filteredWfh = useMemo(() => {
    const q = wfhSearch.trim().toLowerCase();
    return myWfh.filter((w) => {
      if (wfhStatusFilter !== "all" && (w.status || "pending") !== wfhStatusFilter) return false;
      if (!q) return true;
      return (
        "work from home".includes(q) ||
        (w.reason || "").toLowerCase().includes(q) ||
        (w.wfh_date || "").includes(q)
      );
    });
  }, [myWfh, wfhStatusFilter, wfhSearch]);

  const wfhUsedThisMonth = useMemo(() => {
    const prefix = today.slice(0, 7);
    return myWfh.filter(
      (w) => (w.wfh_date || "").startsWith(prefix) && (w.status || "pending") === "approved",
    ).length;
  }, [myWfh]);
  const wfhQuota = serverBalances?.wfh?.quota ?? 4;
  const wfhLeftThisMonth = serverBalances?.wfh?.remaining ?? Math.max(0, wfhQuota - wfhUsedThisMonth);
  const latestApprovedWfh = useMemo(
    () => myWfh.find((w) => (w.status || "pending") === "approved"),
    [myWfh],
  );

  const exportLeavesExcel = async () => {
    try {
      const XLSX = await import("xlsx");
      const rows = filteredLeaves.map((l) => ({
        Request: getLeaveTypeLabel(l.leave_type),
        "Start Date": l.start_date,
        "End Date": l.end_date,
        Reason: l.reason || "",
        "Decided By": l.approved_by_name ? formatDisplayName(l.approved_by_name) : "",
        Status: l.status || "pending",
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "My Leaves");
      XLSX.writeFile(wb, `my_leaves_${today}.xlsx`);
    } catch {
      toast.error("Failed to export Excel");
    }
  };

  const exportWfhExcel = async () => {
    try {
      const XLSX = await import("xlsx");
      const rows = filteredWfh.map((w) => ({
        Request: "Work from home",
        Date: w.wfh_date,
        "End Date": w.end_date || w.wfh_date,
        Reason: w.reason || "",
        Status: w.status || "pending",
      }));
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "My WFH");
      XLSX.writeFile(wb, `my_wfh_${today}.xlsx`);
    } catch {
      toast.error("Failed to export Excel");
    }
  };

  return (
    <div className="space-y-4">
      <Tabs
        items={[
          { key: "Calendar", label: "Calendar", icon: Calendar },
          { key: "My Leaves", label: "My leaves", icon: FileText },
          { key: "Work From Home", label: "WFH", icon: Home },
        ]}
        value={activeTab}
        onChange={setActiveTab}
      />

      {/* ── My Leaves ── */}
      {activeTab === "My Leaves" && (
        <>
          <KpiGrid>
            {balances.map(({ type, quota, used, remaining, period }) => {
              const isPaid = type === "paid";
              const tone = isPaid ? "brand" : "amber";
              const blocks = Math.max(1, Math.min(6, Math.round(quota || 2)));
              const filled = Math.min(blocks, Math.ceil(remaining || 0));
              return (
                <KpiCard
                  key={type}
                  icon={BALANCE_ICONS[type] || Calendar}
                  tone={tone}
                  title={isPaid ? "Paid leave" : "Floater leave"}
                  value={remaining}
                  unit={`of ${quota} ${period === "month" ? "days this month" : "days left"}`}
                  footer={`${used} used ${period === "month" ? "this month" : `in ${currentYear}`}`}
                  visual={
                    <div className="flex items-center gap-1.5 shrink-0">
                      {Array.from({ length: blocks }, (_, idx) => (
                        <span
                          key={idx}
                          className={`h-8 w-5 rounded-md border ${
                            idx < filled
                              ? isPaid
                                ? "bg-brand border-brand"
                                : "bg-[#C46A00] border-[#C46A00]"
                              : "bg-white border-line"
                          }`}
                        />
                      ))}
                    </div>
                  }
                />
              );
            })}

            <KpiCard
              icon={FileText}
              tone="green"
              title="My requests"
              value={leaveCounts.all}
              unit="in total"
              footer={`${leaveCounts.approved} approved, ${leaveCounts.rejected} rejected, ${leaveCounts.pending} waiting`}
            />
          </KpiGrid>

          <Toolbar
            right={
              <>
                <ExportButton
                  variant="icon"
                  size="md"
                  onClick={exportLeavesExcel}
                  disabled={filteredLeaves.length === 0}
                  title="Download leaves as Excel (.xlsx)"
                />
                <Segmented
                  value={leaveStatusFilter}
                  onChange={(v) => { setLeaveStatusFilter(v); setLeavePage(1); }}
                  items={[
                    { key: "all", label: "All", count: leaveCounts.all },
                    { key: "approved", label: "Approved", count: leaveCounts.approved },
                    { key: "pending", label: "Pending", count: leaveCounts.pending },
                    { key: "rejected", label: "Rejected", count: leaveCounts.rejected },
                  ]}
                />
              </>
            }
          >
            <SearchBar
              value={leaveSearch}
              onChange={(v) => { setLeaveSearch(v); setLeavePage(1); }}
              placeholder="Search my requests..."
              width="w-full sm:w-[240px]"
            />
            <button
              type="button"
              onClick={() => setShowLeaveForm(true)}
              className="inline-flex h-[37px] items-center gap-1.5 rounded-control bg-brand px-3.5 text-[13.5px] font-semibold text-white hover:bg-brand-dark transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span>Request leave</span>
            </button>
          </Toolbar>

          {/* New leave request modal */}
          {showLeaveForm && (
            <Modal
              isOpen
              onClose={() => setShowLeaveForm(false)}
              size="lg"
            >
              <Modal.Header onClose={() => setShowLeaveForm(false)}>
                <h2 className="text-xl font-semibold text-slate-900">
                  Request Leave
                </h2>
              </Modal.Header>
              <form onSubmit={handleLeaveSubmit} className="flex-1 flex flex-col min-h-0">
                <Modal.Body className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Leave Type <span className="text-red-500">*</span>
                    </label>
                    <Dropdown
                      options={LEAVE_TYPE_OPTIONS}
                      value={leaveForm.leave_type}
                      onChange={(e) =>
                        setLeaveForm({
                          ...leaveForm,
                          leave_type: e,
                          start_date: "",
                          end_date: "",
                        })
                      }
                    />
                  </div>
                  <div>
                    {leaveForm.leave_type === "floater" ? (
                      <FloaterDatePicker
                        label="Floater Date"
                        value={leaveForm.start_date}
                        onChange={(e) =>
                          setLeaveForm({
                            ...leaveForm,
                            start_date: e.target.value,
                            end_date: e.target.value,
                          })
                        }
                        required
                      />
                    ) : (
                      <>
                        {leaveForm.leave_type === "first_half" ||
                          leaveForm.leave_type === "second_half" ? (
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              Date <span className="text-red-500">*</span>
                            </label>
                            <DatePicker
                              type="date"
                              value={leaveForm.start_date}
                              onChange={(e) => {
                                const sDate = e.target.value;
                                setLeaveForm((prev) => ({
                                  ...prev,
                                  start_date: sDate,
                                  end_date: sDate,
                                }));
                              }}
                              required
                            />
                          </div>
                        ) : (
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              Leave Duration (Start & End Date) <span className="text-red-500">*</span>
                            </label>
                            <DatePicker
                              type="range"
                              startDate={leaveForm.start_date}
                              endDate={leaveForm.end_date}
                              onRangeChange={({ startDate, endDate }) => {
                                setLeaveForm((prev) => ({
                                  ...prev,
                                  start_date: startDate,
                                  end_date: endDate,
                                }));
                              }}
                              placeholder="Click to select start and end dates from calendar"
                              required
                            />
                          </div>
                        )}
                        <DateRangeSummary
                          startDate={leaveForm.start_date}
                          endDate={
                            leaveForm.leave_type === "first_half" ||
                              leaveForm.leave_type === "second_half"
                              ? leaveForm.start_date
                              : leaveForm.end_date
                          }
                          isHalfDay={
                            leaveForm.leave_type === "first_half" ||
                            leaveForm.leave_type === "second_half"
                          }
                        />
                      </>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Reason <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={leaveForm.reason}
                      onChange={(e) =>
                        setLeaveForm({ ...leaveForm, reason: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      placeholder="Why is this leave being requested?"
                      required
                    />
                  </div>
                  {(leaveForm.leave_type === "first_half" ||
                    leaveForm.leave_type === "second_half") && (
                      <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-indigo-950 mb-2">
                          <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                          Half-day Leave Policy
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="rounded-lg bg-white border border-indigo-100 px-3 py-2">
                            <p className="font-semibold text-indigo-900">First Half</p>
                            <p className="text-slate-600 mt-0.5">9:00 AM – 2:00 PM</p>
                            <p className="text-slate-500 mt-0.5">Apply ≥ 1 day in advance</p>
                          </div>
                          <div className="rounded-lg bg-white border border-indigo-100 px-3 py-2">
                            <p className="font-semibold text-indigo-900">Second Half</p>
                            <p className="text-slate-600 mt-0.5">2:00 PM – 7:00 PM</p>
                            <p className="text-slate-500 mt-0.5">Apply before 2:00 PM same day</p>
                          </div>
                        </div>
                      </div>
                    )}
                  <div>
                    <label className="flex items-start gap-2 cursor-pointer mt-2">
                      <input
                        type="checkbox"
                        checked={leaveForm.is_emergency}
                        onChange={(e) =>
                          setLeaveForm({
                            ...leaveForm,
                            is_emergency: e.target.checked,
                          })
                        }
                        className="mt-1 h-4 w-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-slate-700">Emergency Leave</span>
                        <p className="text-xs text-slate-500">
                          Check this if this is an emergency. Emergency leave will be flagged with a red dot on the leave page for managers.
                        </p>
                      </div>
                    </label>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    {RAZORPAY_NEGATIVE_BALANCE_NOTE}
                  </div>
                </Modal.Body>
                <Modal.Footer>
                  <Button
                    type="button"
                    variant="cancel"
                    onClick={() => setShowLeaveForm(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="success"
                    disabled={createLeaveMutation.isPending}
                    isLoading={createLeaveMutation.isPending}
                  >
                    {!createLeaveMutation.isPending && "Apply Leave"}
                  </Button>
                </Modal.Footer>
              </form>
            </Modal>
          )}

          {/* Edit leave request modal */}
          {editingLeave && (
            <Modal isOpen onClose={() => setEditingLeave(null)}>
              <Modal.Header onClose={() => setEditingLeave(null)}>
                <h2 className="text-xl font-semibold text-slate-900">
                  Edit Leave Request
                </h2>
              </Modal.Header>
              <form onSubmit={handleEditSubmit} className="flex-1 flex flex-col min-h-0">
                <Modal.Body className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Leave Type <span className="text-red-500">*</span>
                    </label>
                    <Dropdown
                      options={LEAVE_TYPE_OPTIONS}
                      value={editForm.leave_type}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          leave_type: e,
                          start_date: "",
                          end_date: "",
                        })
                      }
                    />
                  </div>
                  <div>
                    {editForm.leave_type === "floater" ? (
                      <FloaterDatePicker
                        label="Floater Date"
                        value={editForm.start_date}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            start_date: e.target.value,
                            end_date: e.target.value,
                          })
                        }
                        required
                      />
                    ) : (
                      <>
                        {editForm.leave_type === "first_half" ||
                          editForm.leave_type === "second_half" ? (
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              Date <span className="text-red-500">*</span>
                            </label>
                            <DatePicker
                              type="date"
                              value={editForm.start_date}
                              onChange={(e) => {
                                const sDate = e.target.value;
                                setEditForm((prev) => ({
                                  ...prev,
                                  start_date: sDate,
                                  end_date: sDate,
                                }));
                              }}
                              required
                            />
                          </div>
                        ) : (
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              Leave Duration (Start & End Date) <span className="text-red-500">*</span>
                            </label>
                            <DatePicker
                              type="range"
                              startDate={editForm.start_date}
                              endDate={editForm.end_date}
                              onRangeChange={({ startDate, endDate }) => {
                                setEditForm((prev) => ({
                                  ...prev,
                                  start_date: startDate,
                                  end_date: endDate,
                                }));
                              }}
                              placeholder="Click to select start and end dates from calendar"
                              required
                            />
                          </div>
                        )}
                        <DateRangeSummary
                          startDate={editForm.start_date}
                          endDate={
                            editForm.leave_type === "first_half" ||
                              editForm.leave_type === "second_half"
                              ? editForm.start_date
                              : editForm.end_date
                          }
                          isHalfDay={
                            editForm.leave_type === "first_half" ||
                            editForm.leave_type === "second_half"
                          }
                        />
                      </>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Reason <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={3}
                      value={editForm.reason}
                      onChange={(e) =>
                        setEditForm({ ...editForm, reason: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      placeholder="Reason for leave (required)"
                      required
                    />
                  </div>
                  {(editForm.leave_type === "first_half" ||
                    editForm.leave_type === "second_half") && (
                      <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-indigo-950 mb-2">
                          <Clock className="w-4 h-4 text-indigo-600 shrink-0" />
                          Half-day Leave Policy
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="rounded-lg bg-white border border-indigo-100 px-3 py-2">
                            <p className="font-semibold text-indigo-900">First Half</p>
                            <p className="text-slate-600 mt-0.5">9:00 AM – 2:00 PM</p>
                            <p className="text-slate-500 mt-0.5">Apply ≥ 1 day in advance</p>
                          </div>
                          <div className="rounded-lg bg-white border border-indigo-100 px-3 py-2">
                            <p className="font-semibold text-indigo-900">Second Half</p>
                            <p className="text-slate-600 mt-0.5">2:00 PM – 7:00 PM</p>
                            <p className="text-slate-500 mt-0.5">Apply before 2:00 PM same day</p>
                          </div>
                        </div>
                      </div>
                    )}
                  <div>
                    <label className="flex items-start gap-2 cursor-pointer mt-2">
                      <input
                        type="checkbox"
                        checked={editForm.is_emergency}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            is_emergency: e.target.checked,
                          })
                        }
                        className="mt-1 h-4 w-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-slate-700">Emergency Leave</span>
                        <p className="text-xs text-slate-500">
                          Check this if this is an emergency. Emergency leave will be flagged with a red dot on the leave page for managers.
                        </p>
                      </div>
                    </label>
                  </div>
                  <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-700">
                    Editing will reset the approval status back to{" "}
                    <strong>pending</strong> so your manager can re-review.
                  </div>
                </Modal.Body>
                <Modal.Footer>
                  <Button
                    type="button"
                    variant="cancel"
                    onClick={() => setEditingLeave(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="blue"
                    disabled={updateLeaveMutation.isPending}
                    isLoading={updateLeaveMutation.isPending}
                  >
                    {!updateLeaveMutation.isPending && "Save Changes"}
                  </Button>
                </Modal.Footer>
              </form>
            </Modal>
          )
          }

          <Table
            loading={isLoading}
            data={filteredLeaves}
            currentPage={leavePage}
            pageSize={10}
            onPageChange={setLeavePage}
            emptyState={{
              title: "No leave requests",
              description: "Click \"Request leave\" to submit a new request.",
            }}
            columns={[
              {
                key: "request",
                label: "Request",
                width: "w-[18%]",
                render: (_, leave) => (
                  <div className="flex items-center gap-2.5">
                    <IconTile
                      icon={leave.leave_type === "floater" ? Star : Calendar}
                      tone={leave.leave_type === "floater" ? "amber" : "brand"}
                      soft
                    />
                    <span className="font-semibold text-ink text-[13px] truncate">
                      {leave.leave_type === "floater" ? "Floater leave" : "Paid leave"}
                    </span>
                  </div>
                ),
              },
              {
                key: "dates",
                label: "Dates",
                width: "w-[16%]",
                render: (_, leave) => {
                  const s = format(parseISO(leave.start_date), "d MMM yyyy");
                  const e = format(parseISO(leave.end_date), "d MMM yyyy");
                  return (
                    <span className="font-semibold text-ink text-[13px] tabular-nums">
                      {leave.start_date === leave.end_date ? s : `${format(parseISO(leave.start_date), "d MMM")} – ${e}`}
                    </span>
                  );
                },
              },
              {
                key: "duration",
                label: "Duration",
                width: "w-[17%]",
                render: (_, leave) => {
                  if (leave.is_half_day || leave.leave_type === "first_half" || leave.leave_type === "second_half") {
                    const slot = leave.half_day_slot === "first_half" || leave.leave_type === "first_half" ? "first half" : "second half";
                    return <span className="text-[13px] text-ink">Half day, {slot}</span>;
                  }
                  const days = getWorkingDayCount(leave.start_date, leave.end_date);
                  return (
                    <span className="text-[13px] text-ink">
                      {days} day{days !== 1 ? "s" : ""}
                    </span>
                  );
                },
              },
              {
                key: "reason",
                label: "Reason",
                width: "w-[22%]",
                render: (_, leave) => (
                  <span className="block truncate text-[13px] text-ink">
                    {leave.reason || "—"}
                  </span>
                ),
              },
              {
                key: "decided_by",
                label: "Decided by",
                width: "w-[13%]",
                render: (_, leave) => (
                  <span className="text-[13px] text-muted truncate block">
                    {leave.approved_by_name ? formatDisplayName(leave.approved_by_name) : "Not shown"}
                  </span>
                ),
              },
              {
                key: "status",
                label: "Status",
                width: "w-[10%]",
                render: (_, leave) => {
                  const status = leave.status || "pending";
                  const tone = status === "approved" ? "green" : status === "rejected" ? "red" : "amber";
                  return (
                    <Badge tone={tone} size="md" className="capitalize">
                      {status}
                    </Badge>
                  );
                },
              },
              {
                key: "actions",
                label: "Actions",
                align: "right",
                width: "w-[8%]",
                render: (_, leave) => {
                  if (!canModify(leave)) return null;
                  return (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditOpen(leave)}
                        className="p-1.5 rounded-lg text-muted hover:bg-surface-head hover:text-brand transition-colors cursor-pointer"
                        title="Edit leave request"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(leave)}
                        disabled={deleteLeaveMutation.isPending}
                        className="rounded-lg border border-line bg-white px-2.5 py-1 text-[12px] font-semibold text-ink hover:bg-rose-50 hover:text-[#B01732] hover:border-rose-200 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  );
                },
              },
            ]}
          />
        </>
      )}

      {/* ── Calendar ── */}
      {activeTab === "Calendar" && (
        <LeaveCalendar filterEmployeeIds={myEmployeeIdSet} isSelfView={true} />
      )}

      {/* ── Work From Home ── */}
      {
        activeTab === "Work From Home" && (
          <>
            {/* New WFH request modal */}
            {showWfhForm && (
              <Modal isOpen onClose={() => setShowWfhForm(false)}>
                <Modal.Header onClose={() => setShowWfhForm(false)}>
                  <h2 className="text-xl font-semibold text-slate-900">
                    Request WFH
                  </h2>
                </Modal.Header>
                <form
                  onSubmit={handleWfhSubmit}
                  className="flex-1 flex flex-col min-h-0"
                >
                  <Modal.Body className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Date <span className="text-red-500">*</span>
                      </label>
                      <DatePicker
                        type="date"
                        accentColor="purple"
                        value={wfhForm.wfh_date}
                        onChange={(e) =>
                          setWfhForm({ ...wfhForm, wfh_date: e.target.value })
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Reason <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        rows={3}
                        value={wfhForm.reason}
                        onChange={(e) =>
                          setWfhForm({ ...wfhForm, reason: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                        placeholder="Reason for WFH (required)"
                        required
                      />
                    </div>
                  </Modal.Body>
                  <Modal.Footer>
                    <Button
                      type="button"
                      variant="cancel"
                      onClick={() => setShowWfhForm(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="bg-purple-600 hover:bg-purple-700 text-white"
                      disabled={createWfhMutation.isPending}
                      isLoading={createWfhMutation.isPending}
                    >
                      {!createWfhMutation.isPending && "Submit WFH Request"}
                    </Button>
                  </Modal.Footer>
                </form>
              </Modal>
            )}

            {/* Edit WFH request modal */}
            {editingWfh && (
              <Modal isOpen onClose={() => setEditingWfh(null)}>
                <Modal.Header onClose={() => setEditingWfh(null)}>
                  <h2 className="text-xl font-semibold text-slate-900">
                    Edit WFH Request
                  </h2>
                </Modal.Header>
                <form
                  onSubmit={handleWfhEditSubmit}
                  className="flex-1 flex flex-col min-h-0"
                >
                  <Modal.Body className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Date <span className="text-red-500">*</span>
                      </label>
                      <DatePicker
                        type="date"
                        accentColor="purple"
                        value={editWfhForm.wfh_date}
                        onChange={(e) =>
                          setEditWfhForm({
                            ...editWfhForm,
                            wfh_date: e.target.value,
                          })
                        }
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Reason <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        rows={3}
                        value={editWfhForm.reason}
                        onChange={(e) =>
                          setEditWfhForm({ ...editWfhForm, reason: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                        placeholder="Reason for WFH (required)"
                        required
                      />
                    </div>
                    <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-700">
                      Editing will reset the approval status back to{" "}
                      <strong>pending</strong> so your manager can re-review.
                    </div>
                  </Modal.Body>
                  <Modal.Footer>
                    <Button
                      type="button"
                      variant="cancel"
                      onClick={() => setEditingWfh(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="blue"
                      disabled={updateWfhMutation.isPending}
                      isLoading={updateWfhMutation.isPending}
                    >
                      {!updateWfhMutation.isPending && "Save Changes"}
                    </Button>
                  </Modal.Footer>
                </form>
              </Modal>
            )}

            <KpiGrid>
              <KpiCard
                icon={Home}
                tone="violet"
                title="Left this month"
                value={wfhLeftThisMonth}
                unit={`of ${wfhQuota} days`}
                footer={`${wfhUsedThisMonth} used in ${format(now, "MMMM")}`}
                visual={
                  <div className="flex items-center gap-1.5 shrink-0">
                    {Array.from({ length: Math.min(6, wfhQuota) }, (_, idx) => (
                      <span
                        key={idx}
                        className={`h-8 w-5 rounded-md border ${
                          idx < Math.min(wfhQuota, wfhLeftThisMonth)
                            ? "bg-[#6D45DB] border-[#6D45DB]"
                            : "bg-white border-line"
                        }`}
                      />
                    ))}
                  </div>
                }
              />
              <KpiCard
                icon={CheckCircle}
                tone="green"
                title="Approved"
                value={wfhCounts.approved}
                unit="requests"
                footer={
                  latestApprovedWfh?.wfh_date
                    ? `Latest is ${format(new Date(latestApprovedWfh.wfh_date + "T00:00:00"), "d MMM")}`
                    : "No approved WFH yet"
                }
              />
              <KpiCard
                icon={Clock}
                tone="amber"
                title="Waiting"
                value={wfhCounts.pending}
                unit="requests"
                footer="Dates that have passed are marked"
              />
            </KpiGrid>

            <Toolbar
              right={
                <>
                  <ExportButton
                    variant="icon"
                    size="md"
                    onClick={exportWfhExcel}
                    disabled={filteredWfh.length === 0}
                    title="Download WFH requests as Excel (.xlsx)"
                  />
                  <Segmented
                    value={wfhStatusFilter}
                    onChange={(v) => { setWfhStatusFilter(v); setWfhPage(1); }}
                    items={[
                      { key: "all", label: "All", count: wfhCounts.all },
                      { key: "approved", label: "Approved", count: wfhCounts.approved },
                      { key: "pending", label: "Pending", count: wfhCounts.pending },
                      { key: "rejected", label: "Rejected", count: wfhCounts.rejected },
                    ]}
                  />
                </>
              }
            >
              <SearchBar
                value={wfhSearch}
                onChange={(v) => { setWfhSearch(v); setWfhPage(1); }}
                placeholder="Search my requests..."
                width="w-full sm:w-[240px]"
              />
              <button
                type="button"
                onClick={() => setShowWfhForm(true)}
                className="inline-flex h-[37px] items-center gap-1.5 rounded-control bg-brand px-3.5 text-[13.5px] font-semibold text-white hover:bg-brand-dark transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                <span>Request WFH</span>
              </button>
            </Toolbar>

            <Table
              data={filteredWfh}
              currentPage={wfhPage}
              pageSize={10}
              onPageChange={setWfhPage}
              emptyState={{
                title: "No WFH requests",
                description: "Click \"Request WFH\" to apply in advance.",
              }}
              columns={[
                {
                  key: "request",
                  label: "Request",
                  width: "w-[22%]",
                  render: () => (
                    <div className="flex items-center gap-2.5">
                      <IconTile icon={Home} tone="violet" soft />
                      <span className="font-semibold text-ink text-[13px]">
                        Work from home
                      </span>
                    </div>
                  ),
                },
                {
                  key: "dates",
                  label: "Dates",
                  width: "w-[17%]",
                  render: (_, w) => (
                    <span className="font-semibold text-ink text-[13px] tabular-nums">
                      {w.end_date && w.end_date !== w.wfh_date
                        ? `${format(new Date(w.wfh_date + "T00:00:00"), "d MMM")} – ${format(new Date(w.end_date + "T00:00:00"), "d MMM yyyy")}`
                        : format(new Date(w.wfh_date + "T00:00:00"), "d MMM yyyy")}
                    </span>
                  ),
                },
                {
                  key: "duration",
                  label: "Duration",
                  width: "w-[13%]",
                  render: (_, w) => {
                    const days = w.end_date && w.end_date !== w.wfh_date
                      ? getWorkingDayCount(w.wfh_date, w.end_date)
                      : 1;
                    return (
                      <span className="text-[13px] text-ink">
                        {days} day{days !== 1 ? "s" : ""}
                      </span>
                    );
                  },
                },
                {
                  key: "reason",
                  label: "Reason",
                  width: "w-[26%]",
                  render: (_, w) => (
                    <span className="block truncate text-[13px] text-ink">
                      {w.reason || "—"}
                    </span>
                  ),
                },
                {
                  key: "status",
                  label: "Status",
                  width: "w-[14%]",
                  render: (_, w) => {
                    const status = w.status || "pending";
                    const tone = status === "approved" ? "green" : status === "rejected" ? "red" : "amber";
                    const passed = status === "pending" && w.wfh_date && w.wfh_date < today;
                    return (
                      <div className="flex flex-col items-start gap-1">
                        <Badge tone={tone} size="md" className="capitalize">
                          {status}
                        </Badge>
                        {passed && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C46A00]">
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                            Date has passed
                          </span>
                        )}
                      </div>
                    );
                  },
                },
                {
                  key: "actions",
                  label: "Actions",
                  align: "right",
                  width: "w-[8%]",
                  render: (_, w) => {
                    if (!canModifyWfh(w)) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => handleWfhDelete(w)}
                        disabled={deleteWfhMutation.isPending}
                        className="rounded-lg border border-line bg-white px-2.5 py-1 text-[12px] font-semibold text-ink hover:bg-rose-50 hover:text-[#B01732] hover:border-rose-200 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    );
                  },
                },
              ]}
            />
          </>
        )
      }
      {
        deleteTarget && (
          <ConfirmDialog
            isOpen={!!deleteTarget}
            onClose={() => setDeleteTarget(null)}
            onConfirm={() => {
              if (deleteTarget) {
                deleteLeaveMutation.mutate(deleteTarget.leave_id, {
                  onSuccess: () => setDeleteTarget(null),
                });
              }
            }}
            isPending={deleteLeaveMutation.isPending}
            title="Delete Leave Request"
            message={`Are you sure you want to delete this ${getLeaveTypeLabel(deleteTarget.leave_type)} request (${deleteTarget.start_date} — ${deleteTarget.end_date})?`}
            variant="danger"
            confirmText="Delete"
          />
        )
      }
      <ConfirmDialog
        isOpen={wfhDeleteConfirm !== null}
        onClose={() => setWfhDeleteConfirm(null)}
        onConfirm={() => {
          deleteWfhMutation.mutate(wfhDeleteConfirm.id);
          setWfhDeleteConfirm(null);
        }}
        title="Delete WFH Request"
        message={`Delete WFH request for ${wfhDeleteConfirm?.wfh_date}?`}
        variant="danger"
        confirmText="Delete"
        isPending={deleteWfhMutation.isPending}
      />
    </div >
  );
};

export default MyLeavesPanel;
