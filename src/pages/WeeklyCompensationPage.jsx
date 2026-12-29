import React, { useState, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarCheck2,
  Clock,
  IndianRupee,
  AlertCircle,
  CheckCircle,
  XCircle,
  Lock,
  Edit2,
  RotateCcw,
  Calendar as CalendarIcon,
  Check,
  X,
  Briefcase,
} from "lucide-react";
import ExportButton from "../components/ui/ExportButton";
import toast from "react-hot-toast";

import { weeklyCompensationApi, subProjectApi } from "../services/api";
import { formatDisplayName } from "../utils/displayName";
import KpiCard, {
  KpiGrid,
  KpiRows,
  KpiTiles,
  KpiColumns,
  KpiDots,
} from "../components/ui/KpiCard";
import Badge from "../components/ui/Badge";
import Dropdown from "../components/ui/Dropdown";
import FilterButton from "../components/ui/FilterButton";
import IconButton from "../components/ui/IconButton";
import SearchBar from "../components/ui/SearchBar";
import Toolbar from "../components/ui/Toolbar";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import Input from "../components/ui/Input";
import UserAvatar from "../components/ui/UserAvatar";
import ReasonPopover from "../components/ui/ReasonPopover";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import DatePicker from "../components/ui/DatePicker";
import Table from "../components/ui/Table";

// Format seconds into "Xh Ym"
const formatSeconds = (totalSeconds) => {
  if (totalSeconds === null || totalSeconds === undefined) return "—";
  if (totalSeconds === 0) return "0h 00m";
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
};

// Compact date format: "Oct 18, Sun"
const formatDateWithDay = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
    const month = d.toLocaleDateString("en-US", { month: "short" });
    const day = d.getDate();
    return `${month} ${day}, ${dayName}`;
  } catch {
    return dateStr;
  }
};

// Split date into day+month ("27 Dec") and weekday ("Sun")
const splitDateWithDay = (dateStr) => {
  if (!dateStr) return { date: "—", day: "" };
  try {
    const d = new Date(dateStr);
    const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
    const month = d.toLocaleDateString("en-US", { month: "short" });
    const day = d.getDate();
    return { date: `${day} ${month}`, day: dayName };
  } catch {
    return { date: dateStr, day: "" };
  }
};

const shiftMonth = (monthStr, delta) => {
  if (!monthStr) return "";
  const [yStr, mStr] = monthStr.split("-");
  const d = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const formatShortMonth = (monthStr) => {
  if (!monthStr) return "";
  const [yStr, mStr] = monthStr.split("-");
  const d = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1, 1);
  return d.toLocaleDateString("en-US", { month: "short" });
};

const formatFullMonthName = (monthStr) => {
  if (!monthStr) return "";
  const [yStr, mStr] = monthStr.split("-");
  const d = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1, 1);
  return d.toLocaleDateString("en-US", { month: "long" });
};

const formatMonthLabel = (monthStr) => {
  if (!monthStr) return "";
  try {
    const [year, month] = monthStr.split("-");
    const d = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  } catch {
    return monthStr;
  }
};

const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const getPastMonths = () => {
  const options = [];
  const now = new Date();
  // Generate past 24 months
  for (let i = 1; i <= 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    options.push({ value: val, label });
  }
  return options;
};

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "payroll_locked", label: "Payroll Locked" },
];

const TABS = [
  { key: "current", label: "Current Month" },
  { key: "history", label: "History" },
];

export default function WeeklyCompensationPage() {
  const queryClient = useQueryClient();
  const currentMonth = useMemo(() => getCurrentMonth(), []);
  const historyMonthOptions = useMemo(() => getPastMonths(), []);

  // Tabs state
  const [activeTab, setActiveTab] = useState("current");
  const [selectedHistoryMonth, setSelectedHistoryMonth] = useState(
    historyMonthOptions[0]?.value || "2026-10"
  );

  // Active month based on tab
  const selectedMonth = activeTab === "current" ? currentMonth : selectedHistoryMonth;

  // Month date boundary for the DatePicker
  const [monthStart, monthEnd] = useMemo(() => {
    if (!selectedMonth) return [null, null];
    const [yStr, mStr] = selectedMonth.split("-");
    const y = parseInt(yStr, 10);
    const m = parseInt(mStr, 10);
    const s = new Date(y, m - 1, 1);
    const e = new Date(y, m, 0);
    return [s, e];
  }, [selectedMonth]);

  // Filter state
  const [projectFilter, setProjectFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateRange, setDateRange] = useState({ startDate: "", endDate: "" });
  const [searchQuery, setSearchQuery] = useState("");

  // Pagination state (default 10 shifts at a time for SSR)
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Modal states
  const [adjustTimeRecord, setAdjustTimeRecord] = useState(null);
  const [adjustHours, setAdjustHours] = useState("");
  const [adjustNote, setAdjustNote] = useState("");
  const [adjustError, setAdjustError] = useState("");

  const [payoutRecord, setPayoutRecord] = useState(null);
  const [overrideAmount, setOverrideAmount] = useState("");
  const [payoutNote, setPayoutNote] = useState("");
  const [payoutError, setPayoutError] = useState("");

  const [confirmRejectRecord, setConfirmRejectRecord] = useState(null);

  // 1. Fetch Projects for Dropdown Filter
  const { data: projectsData } = useQuery({
    queryKey: ["all-sub-projects"],
    queryFn: () => subProjectApi.getAll(),
    staleTime: 5 * 60 * 1000,
  });

  const projectsList = useMemo(() => {
    if (Array.isArray(projectsData)) return projectsData;
    if (Array.isArray(projectsData?.items)) return projectsData.items;
    return [];
  }, [projectsData]);

  const projectOptions = useMemo(() => {
    const list = [{ value: "all", label: "All projects" }];
    projectsList.forEach((p) => {
      list.push({
        value: String(p.id),
        label: p.batch_name || p.name || `Project #${p.id}`,
      });
    });
    return list;
  }, [projectsList]);

  // Query Parameters for Server-side Pagination & Filtering (10 per page)
  const queryParams = useMemo(() => {
    const params = {
      month: selectedMonth,
      page,
      page_size: pageSize,
    };
    if (statusFilter !== "all") params.status = statusFilter;
    if (projectFilter !== "all") params.project_id = Number(projectFilter);
    if (dateRange.startDate) params.start_date = dateRange.startDate;
    if (dateRange.endDate) params.end_date = dateRange.endDate;
    if (searchQuery.trim()) params.search = searchQuery.trim();
    return params;
  }, [selectedMonth, page, pageSize, statusFilter, projectFilter, dateRange, searchQuery]);

  // 2. Fetch Month Records
  const { data: monthSummary, isLoading, isError } = useQuery({
    queryKey: ["weekly-compensation", queryParams],
    queryFn: () => weeklyCompensationApi.getRecords(queryParams),
    staleTime: 30000,
  });

  // Fetch adjacent month summary for Total compensation comparison bars
  const compareMonth = useMemo(
    () => shiftMonth(selectedMonth, activeTab === "current" ? -1 : 1),
    [selectedMonth, activeTab]
  );

  const { data: compareSummary } = useQuery({
    queryKey: ["weekly-compensation-compare", compareMonth],
    queryFn: () => weeklyCompensationApi.getRecords({ month: compareMonth, page: 1, page_size: 1 }),
    staleTime: 60000,
    enabled: Boolean(compareMonth),
  });

  const isPayrollFinalized = Boolean(monthSummary?.is_payroll_finalized);

  const records = useMemo(() => {
    if (Array.isArray(monthSummary)) return monthSummary;
    if (Array.isArray(monthSummary?.records)) return monthSummary.records;
    return [];
  }, [monthSummary]);

  const totalFilteredRecords = monthSummary?.total_filtered_records ?? monthSummary?.total_records ?? records.length;

  const [isExporting, setIsExporting] = useState(false);

  const handleExportExcel = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const exportParams = { month: selectedMonth };
      if (statusFilter !== "all") exportParams.status = statusFilter;
      if (projectFilter !== "all") exportParams.project_id = Number(projectFilter);
      if (dateRange.startDate) exportParams.start_date = dateRange.startDate;
      if (dateRange.endDate) exportParams.end_date = dateRange.endDate;
      if (searchQuery.trim()) exportParams.search = searchQuery.trim();

      const blob = await weeklyCompensationApi.exportExcel(exportParams);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      const rangeSuffix = dateRange.startDate && dateRange.endDate
        ? `_${dateRange.startDate}_to_${dateRange.endDate}`
        : "";
      const statusSuffix = statusFilter !== "all" ? `_${statusFilter}` : "";
      link.href = url;
      link.setAttribute("download", `weekly_compensation_${selectedMonth}${rangeSuffix}${statusSuffix}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Excel exported successfully");
    } catch (err) {
      toast.error(err?.response?.data?.detail || "Failed to export Excel");
    } finally {
      setIsExporting(false);
    }
  };

  // Reset page helper when any filter changes
  const handleFilterChange = (setter) => (val) => {
    setter(val);
    setPage(1);
    setSelectedIds(new Set());
  };

  const handleClearFilters = () => {
    setProjectFilter("all");
    setStatusFilter("all");
    setDateRange({ startDate: "", endDate: "" });
    setSearchQuery("");
    setPage(1);
    setSelectedIds(new Set());
  };

  const hasActiveFilters =
    projectFilter !== "all" ||
    statusFilter !== "all" ||
    Boolean(dateRange.startDate || dateRange.endDate) ||
    Boolean(searchQuery.trim());

  // Aggregate Metrics for KPI Cards
  const metrics = useMemo(() => {
    const totalShifts = monthSummary?.total_records ?? records.length;
    let totalSeconds = monthSummary?.total_payable_seconds;
    if (totalSeconds === undefined || totalSeconds === null) {
      totalSeconds = 0;
      records.forEach((r) => {
        totalSeconds += r.final_duration_seconds || 0;
      });
    }

    const pendingCount =
      monthSummary?.pending_count ?? records.filter((r) => r.status === "pending").length;
    const decidedCount = Math.max(0, totalShifts - pendingCount);
    const decidedPct = totalShifts > 0 ? Math.round((decidedCount / totalShifts) * 100) : 0;
    const pendingPct = totalShifts > 0 ? Math.round((pendingCount / totalShifts) * 100) : 0;

    const hoursWhole = Math.floor(totalSeconds / 3600);
    const minsPart = Math.floor((totalSeconds % 3600) / 60);
    const hoursUnit = `h ${String(minsPart).padStart(2, "0")}m`;
    const avgHoursPerShift = totalShifts > 0 ? (totalSeconds / 3600 / totalShifts).toFixed(1) : "0.0";

    const totalPayoutVal = Math.round(Number(monthSummary?.total_effective_payout ?? 0));
    const comparePayoutVal = Math.round(Number(compareSummary?.total_effective_payout ?? 0));
    const selectedShort = formatShortMonth(selectedMonth);
    const compareShort = formatShortMonth(compareMonth);
    const compareFull = formatFullMonthName(compareMonth);

    const currBar = {
      label: selectedShort,
      value: totalPayoutVal,
      display: `₹${totalPayoutVal.toLocaleString("en-IN")}`,
      color: "#0B7D62",
      caption: selectedShort,
    };
    const compBar = {
      label: compareShort,
      value: comparePayoutVal,
      display: `₹${comparePayoutVal.toLocaleString("en-IN")}`,
      color: "#B8C0D4",
      caption: compareShort,
    };
    const comparisonBars = activeTab === "current" ? [compBar, currBar] : [currBar, compBar];

    const diff = Math.abs(totalPayoutVal - comparePayoutVal);
    let comparisonFooter = `Compared to ${compareFull}`;
    if (compareSummary !== undefined) {
      if (totalPayoutVal < comparePayoutVal) {
        comparisonFooter = `₹${diff.toLocaleString("en-IN")} less than ${compareFull}`;
      } else if (totalPayoutVal > comparePayoutVal) {
        comparisonFooter = `₹${diff.toLocaleString("en-IN")} more than ${compareFull}`;
      } else {
        comparisonFooter = `Same as ${compareFull}`;
      }
    }

    return {
      totalShifts,
      pendingCount,
      decidedCount,
      decidedPct,
      pendingPct,
      hoursWhole,
      hoursUnit,
      avgHoursPerShift,
      totalPayoutStr: `₹${totalPayoutVal.toLocaleString("en-IN")}`,
      comparisonBars,
      comparisonFooter,
    };
  }, [monthSummary, compareSummary, records, selectedMonth, compareMonth, activeTab]);

  // ── Cache Surgery Helper: patch row directly in RAM across queries ──────────
  const patchRecordInCache = (updatedRow) => {
    queryClient.setQueriesData({ queryKey: ["weekly-compensation"] }, (old) => {
      if (!old) return old;
      if (Array.isArray(old)) {
        return old.map((row) => (row.id === updatedRow.id ? updatedRow : row));
      }
      const updatedList = (old.records || []).map((row) =>
        row.id === updatedRow.id ? updatedRow : row
      );
      return {
        ...old,
        records: updatedList,
      };
    });
  };

  const patchMultipleInCache = (updatedRows) => {
    const updatedMap = new Map(updatedRows.map((r) => [r.id, r]));
    queryClient.setQueriesData({ queryKey: ["weekly-compensation"] }, (old) => {
      if (!old) return old;
      if (Array.isArray(old)) {
        return old.map((row) => updatedMap.get(row.id) || row);
      }
      const updatedList = (old.records || []).map(
        (row) => updatedMap.get(row.id) || row
      );
      return {
        ...old,
        records: updatedList,
      };
    });
  };

  // 3. Adjust Time Mutation
  const adjustTimeMutation = useMutation({
    mutationFn: ({ id, hours, note }) =>
      weeklyCompensationApi.adjustTime(id, {
        final_hours: parseFloat(hours),
        final_duration_hours: parseFloat(hours),
        edit_note: note,
        note,
      }),
    onSuccess: (updated) => {
      patchRecordInCache(updated);
      toast.success("Final time adjusted and payout recalculated!", { id: "time-adjust" });
      setAdjustTimeRecord(null);
    },
    onError: (err) => {
      const detail = err?.response?.data?.detail;
      let msg = "Failed to adjust time.";
      if (typeof detail === "string") msg = detail;
      else if (Array.isArray(detail)) msg = detail.map((d) => d.msg || JSON.stringify(d)).join(", ");
      setAdjustError(msg);
    },
  });

  // 4. Override Payout Mutation
  const overridePayoutMutation = useMutation({
    mutationFn: ({ id, amount, note }) =>
      weeklyCompensationApi.overridePayout(id, {
        override_payout: parseFloat(amount),
        edit_note: note,
        note,
      }),
    onSuccess: (updated) => {
      patchRecordInCache(updated);
      toast.success("Payout amount overridden successfully!", { id: "payout-override" });
      setPayoutRecord(null);
    },
    onError: (err) => {
      const detail = err?.response?.data?.detail;
      let msg = "Failed to override payout.";
      if (typeof detail === "string") msg = detail;
      else if (Array.isArray(detail)) msg = detail.map((d) => d.msg || JSON.stringify(d)).join(", ");
      setPayoutError(msg);
    },
  });

  // 5. Single Approve Mutation
  const approveMutation = useMutation({
    mutationFn: (id) => weeklyCompensationApi.approve(id),
    onSuccess: (updated) => {
      patchRecordInCache(updated);
      toast.success("Shift approved!", { id: `approve-${updated.id}` });
    },
    onError: (err) => {
      const msg = err?.response?.data?.detail || "Failed to approve shift.";
      toast.error(typeof msg === "string" ? msg : "Approval failed");
    },
  });

  // 6. Single Reject Mutation
  const rejectMutation = useMutation({
    mutationFn: (id) => weeklyCompensationApi.reject(id),
    onSuccess: (updated) => {
      patchRecordInCache(updated);
      toast.success("Shift marked as rejected.", { id: `reject-${updated.id}` });
      setConfirmRejectRecord(null);
    },
    onError: (err) => {
      const msg = err?.response?.data?.detail || "Failed to reject shift.";
      toast.error(typeof msg === "string" ? msg : "Rejection failed");
    },
  });

  // 7. Bulk Approve Mutation
  const bulkApproveMutation = useMutation({
    mutationFn: (ids) => weeklyCompensationApi.bulkApprove(ids),
    onSuccess: (res) => {
      const updatedRecords = Array.isArray(res) ? res : res?.records || [];
      if (updatedRecords.length > 0) {
        patchMultipleInCache(updatedRecords);
      }
      setSelectedIds(new Set());
      const count = updatedRecords.length || res?.count || 0;
      toast.success(res?.message || `Approved ${count} shift${count === 1 ? "" : "s"} atomically!`, {
        id: "bulk-approve-toast",
      });
    },
    onError: (err) => {
      const detail = err?.response?.data?.detail;
      let msg = "Bulk approval failed.";
      if (typeof detail === "string") msg = detail;
      else if (Array.isArray(detail)) msg = detail.map((d) => d.msg || JSON.stringify(d)).join(", ");
      toast.error(msg);
    },
  });

  // Bulk Selection Handlers
  const toggleSelectAll = useCallback(() => {
    if (isPayrollFinalized) return;
    if (selectedIds.size > 0) {
      setSelectedIds(new Set());
    } else {
      const eligible = records
        .filter((r) => !r.is_locked && !isPayrollFinalized && r.status !== "approved" && r.status !== "payroll_locked")
        .map((r) => r.id);
      setSelectedIds(new Set(eligible));
    }
  }, [isPayrollFinalized, selectedIds.size, records]);

  const toggleSelectOne = useCallback((id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  // Columns definition for the shared Table component
  const columns = useMemo(() => [
    {
      key: "select",
      label: (
        <button
          type="button"
          onClick={toggleSelectAll}
          className={`inline-grid h-4 w-4 place-items-center rounded-[4px] border transition-colors focus:outline-none ${
            selectedIds.size > 0
              ? "border-brand bg-brand text-white"
              : "border-line-strong bg-white hover:border-brand"
          }`}
          title="Select / Deselect all eligible shifts"
        >
          {selectedIds.size > 0 && <Check className="h-3 w-3 stroke-[3]" />}
        </button>
      ),
      width: "w-[3.5%]",
      align: "center",
      render: (_, record) => {
        const isSelected = selectedIds.has(record.id);
        const isLocked = record.is_locked || isPayrollFinalized;
        const isApproved = record.status === "approved" || record.status === "payroll_locked";
        const canSelect = !isLocked && !isApproved;

        return (
          <button
            type="button"
            disabled={!canSelect}
            onClick={(e) => {
              e.stopPropagation();
              toggleSelectOne(record.id);
            }}
            className={`inline-grid h-4 w-4 place-items-center rounded-[4px] border transition-colors focus:outline-none ${
              !canSelect
                ? "cursor-not-allowed border-line bg-surface-sunken opacity-40"
                : isSelected
                  ? "border-brand bg-brand text-white"
                  : "border-line-strong bg-white hover:border-brand"
            }`}
          >
            {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
          </button>
        );
      },
    },
    {
      key: "employee",
      label: "Employee",
      width: "w-[16%]",
      render: (_, record) => {
        const shortName = formatDisplayName(record.employee_name) || `Employee #${record.employee_id}`;
        return (
          <div className="flex items-center gap-2.5 min-w-0 py-0.5">
            <UserAvatar
              src={record.avatar_url || record.employee_avatar_url}
              name={record.employee_name}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p
                className="font-semibold text-ink leading-snug text-[13px] truncate"
                title={record.employee_name}
              >
                {shortName}
              </p>
              {record.employee_designation && (
                <p className="text-[11.5px] text-muted font-normal leading-none truncate mt-0.5">
                  {record.employee_designation}
                </p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "project",
      label: "Project",
      width: "w-[13%]",
      render: (_, record) =>
        record.project_name ? (
          <span
            className="inline-flex items-center rounded-md border border-line bg-surface-head px-2 py-0.5 text-[11.5px] font-medium text-ink truncate max-w-[140px]"
            title={record.project_name}
          >
            {record.project_name}
          </span>
        ) : (
          <span className="text-[12.5px] text-muted">None</span>
        ),
    },
    {
      key: "date",
      label: "Date",
      width: "w-[9.5%]",
      render: (_, record) => {
        const { date, day } = splitDateWithDay(record.work_date);
        return (
          <div className="text-[12.5px] whitespace-nowrap leading-tight">
            <span className="font-semibold text-ink">{date}</span>
            {day && <span className="text-muted font-normal ml-1">{day}</span>}
          </div>
        );
      },
    },
    {
      key: "portal_time",
      label: "Check in to out",
      width: "w-[10.5%]",
      render: (_, record) =>
        record.portal_duration_seconds !== null ? (
          <span className="font-normal text-ink text-[12.5px] tabular-nums">
            {formatSeconds(record.portal_duration_seconds)}
          </span>
        ) : (
          <Badge tone="amber" icon={AlertCircle} size="md">
            Missed out
          </Badge>
        ),
    },
    {
      key: "encord_time",
      label: "Encord time",
      width: "w-[8.5%]",
      render: (_, record) =>
        record.encord_duration_seconds > 0 ? (
          <span className="font-normal text-ink text-[12.5px] tabular-nums">
            {formatSeconds(record.encord_duration_seconds)}
          </span>
        ) : (
          <span className="text-muted text-[12.5px]">None</span>
        ),
    },
    {
      key: "final_time",
      label: "Final time",
      width: "w-[8%]",
      render: (_, record) => {
        const isLocked = record.is_locked || isPayrollFinalized;
        return (
          <div className="flex items-center gap-1.5 text-[12.5px]">
            <span className="font-bold text-ink tabular-nums">
              {(record.final_duration_seconds / 3600).toFixed(1)}h
            </span>
            {!isLocked && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAdjustTimeRecord(record);
                  setAdjustHours((record.final_duration_seconds / 3600).toFixed(1));
                  setAdjustNote(record.edit_note || "");
                  setAdjustError("");
                }}
                className="text-brand hover:text-brand-dark p-0.5 rounded transition-colors cursor-pointer"
                title="Adjust final payable duration"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        );
      },
    },
    {
      key: "effective_payout",
      label: "Payout",
      width: "w-[8.5%]",
      render: (_, record) => {
        const isLocked = record.is_locked || isPayrollFinalized;
        const payoutNum = parseFloat(record.effective_payout) || 0;
        const isOverCap = payoutNum > 1000;

        return (
          <div className="flex items-center gap-1.5 text-[12.5px]">
            <span className="font-bold text-ink tabular-nums tracking-tight">
              ₹{payoutNum.toLocaleString("en-IN", {
                minimumFractionDigits: 0,
                maximumFractionDigits: 2,
              })}
            </span>
            {!isLocked && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPayoutRecord(record);
                  setOverrideAmount(record.effective_payout);
                  setPayoutNote(record.edit_note || "");
                  setPayoutError("");
                }}
                className="text-brand hover:text-brand-dark p-0.5 rounded transition-colors cursor-pointer"
                title="Override payout amount"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            )}
            {isOverCap && (
              <AlertCircle
                className="w-3.5 h-3.5 text-[#C46A00] shrink-0"
                title="Custom override above ₹1,000 standard cap"
              />
            )}
          </div>
        );
      },
    },
    {
      key: "audit_note",
      label: "Audit note",
      width: "w-[6.5%]",
      render: (_, record) =>
        record.edit_note ? (
          <div onClick={(e) => e.stopPropagation()}>
            <ReasonPopover
              reason={record.edit_note}
              title="Audit Trail Note"
              subtitle={
                record.last_edited_by_name
                  ? `Edited by ${record.last_edited_by_name}`
                  : undefined
              }
            />
          </div>
        ) : (
          <span className="text-muted text-[12.5px]">None</span>
        ),
    },
    {
      key: "status",
      label: "Status",
      width: "w-[10.5%] min-w-[110px]",
      render: (_, record) => {
        const isFinalizedApproved =
          record.status === "payroll_locked" ||
          (record.status === "approved" && isPayrollFinalized);

        if (isFinalizedApproved) {
          return (
            <Badge
              tone="green"
              icon={CheckCircle}
              title="Approved & Finalized in Payroll"
            >
              <span>Approved</span>
              <Lock className="w-2.5 h-2.5 ml-0.5 shrink-0" />
            </Badge>
          );
        }
        if (record.status === "approved") {
          return (
            <Badge tone="green" icon={CheckCircle}>
              Approved
            </Badge>
          );
        }
        if (record.status === "rejected") {
          return (
            <Badge tone="red" icon={XCircle}>
              Rejected
            </Badge>
          );
        }
        return (
          <Badge tone="amber" icon={Clock}>
            Pending
          </Badge>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      width: "w-[7.5%]",
      render: (_, record) => {
        const isLocked = record.is_locked || isPayrollFinalized;
        if (isLocked) {
          return <span className="text-xs text-muted select-none">—</span>;
        }
        const isApproving =
          approveMutation.isPending && approveMutation.variables === record.id;
        return (
          <div className="flex items-center gap-1.5">
            {record.status !== "approved" && (
              <IconButton
                variant="approve"
                size="md"
                icon={isApproving ? undefined : Check}
                label="Approve shift"
                onClick={() => approveMutation.mutate(record.id)}
                disabled={isApproving}
              >
                {isApproving && (
                  <span className="w-3 h-3 border-2 border-emerald-700 border-t-transparent rounded-full animate-spin" />
                )}
              </IconButton>
            )}
            {record.status !== "rejected" && (
              <IconButton
                variant="reject"
                size="md"
                icon={X}
                label="Reject shift"
                onClick={() => setConfirmRejectRecord(record)}
                disabled={rejectMutation.isPending}
              />
            )}
          </div>
        );
      },
    },
  ], [selectedIds, isPayrollFinalized, approveMutation, rejectMutation.isPending, toggleSelectAll, toggleSelectOne]);

  return (
    <div className="space-y-4">
      {/* ── Tabs (Current Month vs History) + Policy Pill + History Month Picker ── */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div role="tablist" aria-label="Compensation period" className="flex">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveTab(tab.key);
                    setSelectedIds(new Set());
                    setProjectFilter("all");
                    setStatusFilter("all");
                    setDateRange({ startDate: "", endDate: "" });
                    setSearchQuery("");
                    setPage(1);
                  }}
                  className={`-mb-px flex h-[38px] items-center border-b-[3px] px-[13px] text-[13.5px] font-semibold transition-colors sm:px-4 ${
                    isActive
                      ? "border-brand text-brand-dark"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  <span className="whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Policy Pill */}
          <div className="hidden lg:inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-[12px] text-muted select-none">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#0B7D62]" />
            <span className="font-semibold text-ink">Policy</span>
            <span>
              <strong className="font-semibold text-ink tabular-nums">₹166.67</strong> an hour
            </span>
            <span>
              <strong className="font-semibold text-ink tabular-nums">₹1,000</strong> for 6 hours
            </span>
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
              Capped at ₹1,000
            </span>
          </div>
        </div>

        {/* History Tab Month Dropdown */}
        {activeTab === "history" && (
          <div className="py-[4px]">
            <Dropdown
              icon={CalendarIcon}
              options={historyMonthOptions}
              value={selectedHistoryMonth}
              onChange={(val) => {
                setSelectedHistoryMonth(val);
                setSelectedIds(new Set());
                setPage(1);
              }}
              searchable={true}
              className="w-48"
            />
          </div>
        )}
      </div>

      {/* ── KPI Summary Cards ── */}
      <KpiGrid>
        <KpiCard
          icon={CalendarCheck2}
          tone="brand"
          title="Total shifts"
          value={metrics.totalShifts}
          unit="shifts"
          sub={formatMonthLabel(selectedMonth)}
          loading={isLoading}
          onClick={() => handleFilterChange(setStatusFilter)("all")}
          visual={
            <KpiRows
              rows={[
                {
                  label: "Decided",
                  value: metrics.decidedCount,
                  tone: "green",
                  active: statusFilter === "approved" || statusFilter === "rejected",
                  onClick: () =>
                    handleFilterChange(setStatusFilter)(
                      statusFilter === "approved" ? "all" : "approved"
                    ),
                },
                {
                  label: "Pending",
                  value: metrics.pendingCount,
                  tone: "amber",
                  active: statusFilter === "pending",
                  onClick: () =>
                    handleFilterChange(setStatusFilter)(
                      statusFilter === "pending" ? "all" : "pending"
                    ),
                },
              ]}
            />
          }
          footer={
            <>
              <strong className="font-semibold text-[#0B7D62]">{metrics.decidedPct}%</strong>{" "}
              decided so far
            </>
          }
        />

        <KpiCard
          icon={Clock}
          tone="blue"
          title="Payable hours"
          value={metrics.hoursWhole}
          unit={metrics.hoursUnit}
          sub="final durations"
          loading={isLoading}
          onClick={() => handleClearFilters()}
          visual={
            <KpiTiles
              tiles={[
                {
                  icon: Clock,
                  value: `${metrics.avgHoursPerShift}h`,
                  label: "Per shift",
                  tone: "blue",
                },
                {
                  icon: IndianRupee,
                  value: "6h",
                  label: "Full pay",
                  tone: "brand",
                },
              ]}
            />
          }
          footer={
            <>
              Across <strong className="font-semibold text-ink">{metrics.totalShifts}</strong> shifts
            </>
          }
        />

        <KpiCard
          icon={IndianRupee}
          tone="green"
          title="Total compensation"
          value={metrics.totalPayoutStr}
          sub="gross amount"
          loading={isLoading}
          onClick={() => {}}
          visual={<KpiColumns items={metrics.comparisonBars} height={42} width={38} />}
          footer={metrics.comparisonFooter}
        />

        <KpiCard
          icon={AlertCircle}
          tone="amber"
          title="Pending approvals"
          value={metrics.pendingCount}
          unit="shifts"
          sub="awaiting review"
          loading={isLoading}
          active={statusFilter === "pending"}
          onClick={() =>
            handleFilterChange(setStatusFilter)(
              statusFilter === "pending" ? "all" : "pending"
            )
          }
          visual={
            <KpiDots
              value={metrics.pendingCount}
              total={metrics.totalShifts}
              tone="amber"
              columns={10}
              max={50}
            />
          }
          footer={
            <>
              <strong className="font-semibold text-[#C46A00]">{metrics.pendingPct}%</strong> of
              all shifts
            </>
          }
        />
      </KpiGrid>

      {/* ── Filter & Search Toolbar ── */}
      <Toolbar
        right={
          <>
            {/* Payroll Finalized & Locked Indicator */}
            {isPayrollFinalized && (
              <div className="group relative flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => (window.location.href = "/admin/payroll")}
                  className="flex items-center justify-center w-[37px] h-[37px] rounded-[9px] bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100 hover:border-amber-300 transition-colors cursor-pointer"
                  title="Payroll Finalized & Locked (Click to open Payroll)"
                >
                  <Lock className="w-4 h-4 text-amber-600" />
                </button>

                {/* Hover card showing rich detail */}
                <div className="absolute right-0 sm:right-auto sm:left-0 top-full mt-2 hidden group-hover:flex flex-col gap-2 z-50 p-3 bg-white text-slate-800 rounded-xl shadow-xl border border-amber-200 min-w-[270px] max-w-[320px] pointer-events-auto animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700 shrink-0 mt-0.5">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900 leading-tight">
                        Payroll Finalized &amp; Locked
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        All approved shifts for {formatMonthLabel(selectedMonth)} are locked into the finalized payroll run.
                      </p>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => (window.location.href = "/admin/payroll")}
                      className="text-[11px] font-semibold text-amber-700 hover:text-amber-800 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Go to Payroll</span>
                      <span>&rarr;</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Direct Excel Export (icon-only, matching design) */}
            <ExportButton
              variant="icon"
              size="md"
              onClick={handleExportExcel}
              isExporting={isExporting}
              disabled={isLoading || totalFilteredRecords === 0}
              title="Download filtered rows as Excel (.xlsx)"
            />

            {/* Calendar Range View (Select weeks) */}
            <DatePicker
              type="range"
              accentColor="indigo"
              startDate={dateRange.startDate}
              endDate={dateRange.endDate}
              minDate={monthStart}
              maxDate={monthEnd}
              className="w-40"
              onRangeChange={(range) => {
                setDateRange(range);
                setPage(1);
              }}
              customTrigger={({ isOpen, displayValue }) => (
                <FilterButton
                  icon={CalendarIcon}
                  open={isOpen}
                  active={Boolean(displayValue)}
                  className="w-full"
                >
                  {displayValue || "Select weeks"}
                </FilterButton>
              )}
            />

            {/* Project Filter */}
            <Dropdown
              icon={Briefcase}
              options={projectOptions}
              value={projectFilter}
              onChange={handleFilterChange(setProjectFilter)}
              placeholder="All projects"
              searchable={true}
              className="w-44"
            />

            {/* Status Filter */}
            <Dropdown
              icon={Check}
              options={STATUS_OPTIONS}
              value={statusFilter}
              onChange={handleFilterChange(setStatusFilter)}
              placeholder="All statuses"
              className="w-36"
            />

            {/* Clear All Filters */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 h-[37px] px-2.5 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50/70 hover:bg-rose-100/80 border border-rose-200 rounded-control transition-colors"
                title="Reset all filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}

            {/* Bulk Action Button */}
            {selectedIds.size > 0 && (
              <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 px-3 h-[37px] rounded-control animate-fade-in shrink-0">
                <span className="text-xs font-semibold text-indigo-700">
                  {selectedIds.size} selected
                </span>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => bulkApproveMutation.mutate(Array.from(selectedIds))}
                  isLoading={bulkApproveMutation.isPending}
                  loadingText="Approving..."
                  className="!h-7 !py-0 !px-2.5 text-xs font-semibold"
                >
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Bulk Approve
                </Button>
              </div>
            )}
          </>
        }
      >
        <SearchBar
          value={searchQuery}
          onChange={(val) => {
            setSearchQuery(val);
            setPage(1);
          }}
          placeholder="Search employee or project..."
          width="w-full sm:w-72"
          clearable
        />
      </Toolbar>

      {/* ── Shifts Table with Shared Table Component & Built-in SSR Pagination (10 per page) ── */}
      {isError ? (
        <div className="p-10 text-center text-xs text-red-600 bg-white rounded-2xl border border-red-200">
          Failed to load compensation records for {selectedMonth}.
        </div>
      ) : (
        <Table
          variant="untitled"
          allowOverflow={true}
          columns={columns}
          data={records}
          loading={isLoading}
          skeletonRows={10}
          pageSize={pageSize}
          currentPage={page}
          totalItems={totalFilteredRecords}
          onPageChange={(p) => setPage(p)}
          rowClassName={(record) => (selectedIds.has(record.id) ? "!bg-indigo-50/35" : "")}
          emptyState={{
            title: "No shifts found",
            description: `No weekend or holiday shifts logged for ${formatMonthLabel(selectedMonth)} under current filters.`,
          }}
        />
      )}

      {/* ── Adjust Final Time Modal ── */}
      {adjustTimeRecord && (
        <Modal
          isOpen={Boolean(adjustTimeRecord)}
          onClose={() => setAdjustTimeRecord(null)}
          size="md"
        >
          <Modal.Header onClose={() => setAdjustTimeRecord(null)}>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Adjust Final Payable Time</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {adjustTimeRecord.employee_name} — {formatDateWithDay(adjustTimeRecord.work_date)}
            </p>
          </Modal.Header>

          <Modal.Body className="space-y-4">
            <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl text-xs">
              <div>
                <span className="text-slate-400">Portal Duration:</span>
                <p className="font-semibold text-slate-700">
                  {formatSeconds(adjustTimeRecord.portal_duration_seconds)}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Encord Telemetry:</span>
                <p className="font-semibold text-slate-700">
                  {formatSeconds(adjustTimeRecord.encord_duration_seconds)}
                </p>
              </div>
            </div>

            <Input
              label="Final Duration (in Hours)"
              type="number"
              step="0.1"
              min="0"
              max="16"
              value={adjustHours}
              onChange={(e) => setAdjustHours(e.target.value)}
              placeholder="e.g. 6.0"
            />

            {/* Live Policy Calculation Preview */}
            {Boolean(adjustHours) && (
              <div className="flex items-center justify-between p-3 bg-indigo-50/60 rounded-xl border border-indigo-100 text-xs">
                <div>
                  <span className="text-slate-500 font-medium">Auto-Calculated Payout:</span>
                  <p className="text-[13px] font-bold text-indigo-950 font-mono mt-0.5">
                    ₹{Math.min(1000, Math.round((parseFloat(adjustHours) || 0) * 166.67 * 100) / 100).toLocaleString("en-IN", {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 2,
                    })}
                    {(parseFloat(adjustHours) || 0) >= 6 && (
                      <span className="ml-1.5 text-[10px] text-indigo-700 font-semibold bg-indigo-100 px-1.5 py-0.2 rounded border border-indigo-200/60">
                        Capped at Max ₹1,000
                      </span>
                    )}
                  </p>
                </div>
                <div className="text-right text-[11px] text-slate-500">
                  <span className="font-semibold text-slate-700">₹166.67/hr</span>
                  <p className="text-slate-400">Policy: ₹1,000 for 6 hrs</p>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Mandatory Reason Note <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="Explain why this adjustment is being made (e.g. annotator forgot check-out; verified continuous labeling in Encord)..."
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            {adjustError && (
              <p className="text-xs font-medium text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-200">
                {adjustError}
              </p>
            )}
          </Modal.Body>

          <Modal.Footer>
            <Button
              variant="cancel"
              onClick={() => setAdjustTimeRecord(null)}
              disabled={adjustTimeMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!adjustNote.trim()) {
                  setAdjustError("A reason note is required for all adjustments.");
                  return;
                }
                adjustTimeMutation.mutate({
                  id: adjustTimeRecord.id,
                  hours: adjustHours,
                  note: adjustNote.trim(),
                });
              }}
              isLoading={adjustTimeMutation.isPending}
              loadingText="Saving..."
            >
              Save Adjustment
            </Button>
          </Modal.Footer>
        </Modal>
      )}

      {/* ── Override Payout Modal ── */}
      {payoutRecord && (
        <Modal
          isOpen={Boolean(payoutRecord)}
          onClose={() => setPayoutRecord(null)}
          size="md"
        >
          <Modal.Header onClose={() => setPayoutRecord(null)}>
            <div className="flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Override Payout Amount</h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {payoutRecord.employee_name} — {formatDateWithDay(payoutRecord.work_date)}
            </p>
          </Modal.Header>

          <Modal.Body className="space-y-4">
            <div className="p-3 bg-slate-50 rounded-xl text-xs space-y-1.5 border border-slate-200/60">
              <div className="flex justify-between">
                <span className="text-slate-500">Auto-Calculated Payout:</span>
                <span className="font-semibold text-slate-800 font-mono">₹{payoutRecord.calculated_payout}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Policy Standard:</span>
                <span className="font-semibold text-slate-800">₹166.67/hr (Auto-capped at ₹1,000 for 6 hrs)</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200/60 text-[11px] text-indigo-700">
                <span>Manager Discretion:</span>
                <span className="font-medium">Can enter any custom amount (including &gt; ₹1,000)</span>
              </div>
            </div>

            <Input
              label="Override Payout (₹)"
              type="number"
              step="1"
              min="0"
              value={overrideAmount}
              onChange={(e) => setOverrideAmount(e.target.value)}
              placeholder="e.g. 1000 or custom amount"
            />

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Mandatory Reason Note <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                value={payoutNote}
                onChange={(e) => setPayoutNote(e.target.value)}
                placeholder="Explain why this payout is being overridden (e.g. rounded to round figure per company agreement)..."
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
            </div>

            {payoutError && (
              <p className="text-xs font-medium text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-200">
                {payoutError}
              </p>
            )}
          </Modal.Body>

          <Modal.Footer>
            <Button
              variant="cancel"
              onClick={() => setPayoutRecord(null)}
              disabled={overridePayoutMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (!payoutNote.trim()) {
                  setPayoutError("A reason note is required for all payout overrides.");
                  return;
                }
                overridePayoutMutation.mutate({
                  id: payoutRecord.id,
                  amount: overrideAmount,
                  note: payoutNote.trim(),
                });
              }}
              isLoading={overridePayoutMutation.isPending}
              loadingText="Saving..."
            >
              Save Override
            </Button>
          </Modal.Footer>
        </Modal>
      )}

      {/* ── Rejection Confirmation Dialog ── */}
      <ConfirmDialog
        isOpen={Boolean(confirmRejectRecord)}
        onClose={() => setConfirmRejectRecord(null)}
        onConfirm={() => {
          if (confirmRejectRecord) {
            rejectMutation.mutate(confirmRejectRecord.id);
          }
        }}
        title="Reject Shift Compensation"
        message={`Are you sure you want to reject the weekend shift for ${confirmRejectRecord?.employee_name}?`}
        details={[
          { label: "Date", value: formatDateWithDay(confirmRejectRecord?.work_date) },
          { label: "Payable Time", value: confirmRejectRecord?.final_time_formatted || "—" },
          {
            label: "Payroll Impact",
            value: `₹${Number(confirmRejectRecord?.effective_payout || 0).toLocaleString("en-IN")} excluded`,
            highlight: true,
          },
        ]}
        confirmText="Reject Shift"
        variant="danger"
        isPending={rejectMutation.isPending}
      />
    </div>
  );
}
