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
} from "lucide-react";
import StatCard from "./dashboard/StatCard";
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

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-3 gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
          <p className="text-slate-500 text-[13px] mt-0.5">{subtitle}</p>
        </div>
        <div className="flex gap-2">
          {activeTab === "My Leaves" && (
            <Button variant="success" onClick={() => setShowLeaveForm(true)}>
              <Plus className="w-4 h-4" /> Request Leave
            </Button>
          )}
          {activeTab === "Work From Home" && (
            <Button
              onClick={() => setShowWfhForm(true)}
              className="bg-purple-600 hover:bg-purple-700"
            >
              <Plus className="w-4 h-4" /> Request WFH
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 w-fit">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 text-[13px] font-semibold rounded-md transition-all whitespace-nowrap ${activeTab === tab
              ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/70"
              : "text-slate-500 hover:text-slate-800"
              }`}
          >
            {tab === "Work From Home" ? (
              <span className="flex items-center gap-1.5">
                <Home className="w-3.5 h-3.5" />
                WFH
              </span>
            ) : tab === "Calendar" ? (
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {tab}
              </span>
            ) : (
              tab
            )}
          </button>
        ))}
      </div>

      {/* ── My Leaves ── */}
      {activeTab === "My Leaves" && (
        <>
          {/* Leave balances */}
          <div className={`grid grid-cols-1 ${balances.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"} gap-3`}>
            {balances.map(({ type, quota, used, remaining, period }) => (
              <StatCard
                key={type}
                title={getLeaveTypeLabel(type)}
                value={remaining}
                unit={`/ ${quota} ${period === "month" ? "this month" : "days left"}`}
                icon={BALANCE_ICONS[type] || Calendar}
                tone={BALANCE_TONES[type] || "slate"}
                hint={`${used} used ${period === "month" ? "this month" : `in ${currentYear}`}`}
              />
            ))}
          </div>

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

          {
            isLoading ? (
              <div className="text-center py-12 text-slate-400 animate-pulse">
                Loading...
              </div>
            ) : allLeaves.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500 font-medium">No leave records</p>
                <p className="text-sm text-slate-400 mt-1">
                  Click "Request Leave" to submit a new request.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {allLeaves
                  .filter((leave) => leave.start_date && leave.end_date)
                  .map((leave) => {
                    const status = leave.status || "pending";
                    const modifiable = canModify(leave);
                    const isEditing = editingLeave?.leave_id === leave.leave_id;
                    return (
                      <div
                        key={leave.leave_id}
                        className={`bg-white rounded-xl border shadow-sm p-4 transition-colors ${isEditing ? "border-blue-300" : "border-slate-200/60"}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div
                              className={`p-2 rounded-lg ${status === "approved" ? "bg-emerald-50" : status === "rejected" ? "bg-red-50" : "bg-amber-50"}`}
                            >
                              {status === "approved" && (
                                <CheckCircle className="w-5 h-5 text-emerald-600" />
                              )}
                              {status === "rejected" && (
                                <XCircle className="w-5 h-5 text-red-500" />
                              )}
                              {status === "pending" && (
                                <Clock className="w-5 h-5 text-amber-600" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-medium text-slate-800">
                                  {getLeaveTypeLabel(leave.leave_type)}
                                </p>
                                {leave.flagged && (
                                  <OverLimitHoverCard leave={leave} allLeaves={allLeaves} employeeType={user.employee_type} />
                                )}
                                {leave.is_emergency && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-100 text-red-700 border border-red-200">
                                    <span className="h-1.5 w-1.5 rounded-full bg-red-600"></span>
                                    Emergency Leave
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-400">
                                {leave.is_half_day ? (
                                  <>
                                    {format(
                                      parseISO(leave.start_date),
                                      "MMM dd, yyyy",
                                    )}{" "}
                                    (0.5 day —{" "}
                                    {leave.half_day_slot === "first_half"
                                      ? "First Half"
                                      : "Second Half"}
                                    )
                                  </>
                                ) : (
                                  <>
                                    {format(parseISO(leave.start_date), "MMM dd")}{" "}
                                    —{" "}
                                    {format(
                                      parseISO(leave.end_date),
                                      "MMM dd, yyyy",
                                    )}{" "}
                                    (
                                    {getWorkingDayCount(
                                      leave.start_date,
                                      leave.end_date,
                                    )}{" "}
                                    day
                                    {getWorkingDayCount(
                                      leave.start_date,
                                      leave.end_date,
                                    ) !== 1
                                      ? "s"
                                      : ""}
                                    )
                                  </>
                                )}
                                {leave.reason && ` • ${leave.reason}`}
                              </p>
                              {(leave.approval_remark || leave.approved_by_name) && (
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {leave.approval_remark &&
                                    `Approval remark: ${leave.approval_remark}`}
                                  {/* Anyone managing a project this person is on can decide, so
                            name the decider rather than leaving it to be guessed. */}
                                  {leave.approved_by_name && (
                                    <span className={leave.approval_remark ? "ml-1" : ""}>
                                      {leave.approval_remark ? "— " : ""}
                                      {status === "rejected"
                                        ? "Rejected"
                                        : "Actioned"} by {leave.approved_by_name}
                                    </span>
                                  )}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${STATUS_STYLES[status]}`}
                            >
                              {status}
                            </span>
                            {modifiable && (
                              <>
                                <button
                                  onClick={() =>
                                    isEditing
                                      ? setEditingLeave(null)
                                      : handleEditOpen(leave)
                                  }
                                  className="p-1.5 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                                  title="Edit leave request"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDelete(leave)}
                                  disabled={deleteLeaveMutation.isPending}
                                  className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500 transition-colors disabled:opacity-50"
                                  title="Delete leave request"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )
          }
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

            {myWfh.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                <Home className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500 font-medium">No WFH requests</p>
                <p className="text-sm text-slate-400 mt-1">
                  Click "Request WFH" to apply in advance.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {myWfh.map((w) => {
                  const status = w.status || "pending";
                  const modifiable = canModifyWfh(w);
                  const isEditing = editingWfh?.id === w.id;
                  return (
                    <div
                      key={w.id}
                      className={`bg-white rounded-xl border shadow-sm p-4 flex items-center justify-between transition-colors ${isEditing ? "border-blue-300" : "border-slate-200/60"}`}
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`p-2 rounded-lg ${status === "approved" ? "bg-purple-50" : status === "rejected" ? "bg-red-50" : "bg-amber-50"}`}
                        >
                          {status === "approved" && (
                            <CheckCircle className="w-5 h-5 text-purple-600" />
                          )}
                          {status === "rejected" && (
                            <XCircle className="w-5 h-5 text-red-500" />
                          )}
                          {status === "pending" && (
                            <Clock className="w-5 h-5 text-amber-600" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-slate-800">
                              Work From Home
                            </p>
                            {w.flagged && (
                              <div className="relative group flex items-center">
                                <span className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-orange-100 text-orange-600 border border-orange-200 cursor-help">
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                </span>
                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block px-2 py-1 bg-white text-slate-700 shadow border border-slate-100 text-xs rounded whitespace-nowrap z-50">
                                  Over limit
                                </div>
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">
                            {w.end_date && w.end_date !== w.wfh_date
                              ? `${format(new Date(w.wfh_date + "T00:00:00"), "MMM dd")} — ${format(new Date(w.end_date + "T00:00:00"), "MMM dd, yyyy")}`
                              : format(
                                new Date(w.wfh_date + "T00:00:00"),
                                "MMM dd, yyyy",
                              )}
                            {w.reason && ` • ${w.reason}`}
                          </p>
                          {w.remark && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              Remark: {w.remark}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${STATUS_STYLES[status]}`}
                        >
                          {status}
                        </span>
                        {modifiable && (
                          <>
                            <button
                              onClick={() =>
                                isEditing
                                  ? setEditingWfh(null)
                                  : handleWfhEditOpen(w)
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                              title="Edit WFH request"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleWfhDelete(w)}
                              disabled={deleteWfhMutation.isPending}
                              className="p-1.5 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500 transition-colors disabled:opacity-50"
                              title="Delete WFH request"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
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
