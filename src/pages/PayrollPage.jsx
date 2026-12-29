import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { payrollApi, weeklyCompensationApi } from "../services/api";
import Button from "../components/ui/Button";
import toast from "react-hot-toast";
import {
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  IndianRupee,
  Wallet,
  Lock,
  Unlock,
  Gift,
  Plus,
  RotateCcw,
  Trash2,
  Sparkles,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  CalendarCheck2,
  Building2,
  Check,
  FileText,
} from "lucide-react";
import { usePayrollStore } from "../store/usePayrollStore";
import Table from "../components/ui/Table";
import Modal from "../components/ui/Modal";
import Toolbar from "../components/ui/Toolbar";
import SearchBar from "../components/ui/SearchBar";
import ExportButton from "../components/ui/ExportButton";
import IconTile from "../components/ui/IconTile";
import Badge from "../components/ui/Badge";
import UserAvatar from "../components/ui/UserAvatar";
import { formatDisplayName } from "../utils/displayName";
import { useDynamicPopover } from "../hooks/useDynamicPopover";

const LEAVE_LABELS = {
  paid: "Paid",
  casual_sick: "Casual/Sick",
  floater: "Floater",
};

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTHS_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const fmtCurrencySmart = (n) => {
  const num = Number(n || 0);
  const isWhole = Math.abs(num - Math.round(num)) < 0.005;
  return `₹${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num)}`;
};

const fmtMonthLabel = (ym) => {
  if (!ym || !ym.includes("-")) return ym || "";
  const [y, m] = ym.split("-");
  const idx = parseInt(m, 10) - 1;
  return `${MONTHS_FULL[idx] || m} ${y}`;
};

const fmtMonthNameOnly = (ym) => {
  if (!ym || !ym.includes("-")) return "";
  const [, m] = ym.split("-");
  const idx = parseInt(m, 10) - 1;
  return MONTHS_FULL[idx] || m;
};

const fmtDay = (iso) => {
  const [, m, d] = (iso || "").split("-");
  return m && d
    ? `${parseInt(d, 10)} ${MONTHS_SHORT[parseInt(m, 10) - 1]}`
    : iso;
};

const fmtStamp = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : `on ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} at ${d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
};

const currentMonthStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const getColumns = ({
  bonuses,
  setBonuses,
  additionalPayments,
  setAdditionalPayments,
  setReviewModal,
  locked,
  setWeeklyCompModal,
}) => [
  {
    key: "employee",
    label: "Employee",
    width: "w-[16%]",
    render: (_, row) => {
      const shortName = formatDisplayName(row.employee_name) || row.employee_name;
      const role = row.employee_type || row.designation || "";
      return (
        <div className="flex items-center gap-3">
          <UserAvatar
            src={row.avatar_url}
            name={shortName}
            size="sm"
            className="w-[32px] h-[32px]"
          />
          <div className="group relative min-w-0">
            <div className="font-semibold truncate text-[13px] text-ink">
              {shortName}
            </div>
            {role && (
              <div className="text-[11.5px] text-muted truncate leading-tight">
                {role}
              </div>
            )}
            {row.employee_name !== shortName && (
              <div className="absolute left-0 bottom-full mb-1.5 hidden group-hover:block z-50 pointer-events-none">
                <div className="px-2.5 py-1.5 bg-white text-ink text-xs font-medium rounded-lg shadow-lg border border-line whitespace-nowrap">
                  {row.employee_name}
                </div>
              </div>
            )}
          </div>
        </div>
      );
    },
  },
  {
    key: "salary",
    label: "Base pay",
    width: "w-[11%]",
    render: (_, row) =>
      row.salary_missing ? (
        <Badge tone="amber" size="md">
          Not set
        </Badge>
      ) : (
        <div>
          <p className="font-semibold text-[13px] text-ink">
            {fmtCurrencySmart(row.base_salary)}
          </p>
          <p className="text-[11.5px] text-muted leading-tight">
            {fmtCurrencySmart(row.per_day_rate)} a day
          </p>
        </div>
      ),
  },
  {
    key: "leave",
    label: "Leave taken",
    width: "w-[10%]",
    render: (_, row) =>
      row.total_leave_days > 0 ? (
        <Badge tone="amber" size="md">
          {row.total_leave_days} {row.total_leave_days === 1 ? "day" : "days"}
        </Badge>
      ) : (
        <span className="text-muted text-[13px]">None</span>
      ),
  },
  {
    key: "deduction",
    label: "Deducted",
    width: "w-[10%]",
    render: (_, row) =>
      row.total_deduction > 0 ? (
        <span className="text-[#B01732] font-semibold text-[13px]">
          −{fmtCurrencySmart(row.total_deduction)}
        </span>
      ) : (
        <span className="text-muted text-[13px]">None</span>
      ),
  },
  {
    key: "bonus",
    label: "Bonus",
    width: "w-[12%]",
    render: (_, row) => {
      if (row.salary_missing || row.bonus_limit <= 0)
        return <span className="text-muted text-[13px]">None</span>;
      if (row.bonus_eligible === false)
        return (
          <div
            title={
              row.bonus_ineligible_reason ||
              "Ineligible: Self-evaluation not completed by end of month"
            }
          >
            <Badge tone="red" size="md">
              Ineligible
            </Badge>
          </div>
        );
      if (locked)
        return row.bonus > 0 ? (
          <span className="font-semibold text-amber-700 text-[13px]">
            {fmtCurrencySmart(row.bonus)}
          </span>
        ) : (
          <span className="text-muted text-[13px]">None</span>
        );
      return (
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={row.bonus > 0}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) =>
              setBonuses((p) => ({
                ...p,
                [row.employee_id]: e.target.checked ? row.bonus_limit : 0,
              }))
            }
          />
          {row.bonus > 0 ? (
            <div>
              <div className="flex items-center gap-1">
                <span className="text-muted text-xs">₹</span>
                <input
                  type="number"
                  min={0}
                  max={row.bonus_limit}
                  value={bonuses[row.employee_id] ?? row.bonus}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    setBonuses((p) => ({
                      ...p,
                      [row.employee_id]: e.target.value,
                    }))
                  }
                  onWheel={(e) => e.target.blur()}
                  className="w-20 px-2 py-1 border border-brand rounded-lg text-[13px] text-right [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </div>
              <p className="text-[10px] text-muted">
                max {fmtCurrencySmart(row.bonus_limit)}
              </p>
            </div>
          ) : (
            <span className="text-xs text-muted">
              up to {fmtCurrencySmart(row.bonus_limit)}
            </span>
          )}
        </div>
      );
    },
  },
  {
    key: "additional",
    label: "Additional",
    width: "w-[10%]",
    render: (_, row) =>
      locked ? (
        row.additional_payment > 0 ? (
          <span className="font-medium text-ink text-[13px]">
            {fmtCurrencySmart(row.additional_payment)}
          </span>
        ) : (
          <span className="text-muted text-[13px]">None</span>
        )
      ) : (
        <div className="inline-flex items-center justify-between w-[92px] h-8 px-2.5 rounded-lg border border-line bg-white focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
          <span className="text-muted text-[12.5px]">₹</span>
          <input
            type="number"
            min={0}
            disabled={row.salary_missing}
            value={
              additionalPayments[row.employee_id] ??
              (row.additional_payment || "")
            }
            onClick={(e) => e.stopPropagation()}
            onChange={(e) =>
              setAdditionalPayments((p) => ({
                ...p,
                [row.employee_id]: e.target.value,
              }))
            }
            onWheel={(e) => e.target.blur()}
            placeholder="0"
            className="w-14 text-right text-[13px] text-ink bg-transparent outline-none disabled:opacity-50 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
        </div>
      ),
  },
  {
    key: "weekly_compensation",
    label: "Weekly comp",
    width: "w-[9%]",
    render: (_, row) => {
      const amount = Number(row.weekly_compensation || 0);
      if (amount <= 0) return <span className="text-muted text-[13px]">None</span>;
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setWeeklyCompModal({
              employeeId: row.employee_id,
              employeeName: row.employee_name,
              amount,
            });
          }}
          className="group inline-flex items-center gap-1 font-semibold text-[13px] text-brand hover:text-brand-dark cursor-pointer transition-colors"
          title="Click to view itemized weekend & holiday shifts"
        >
          <span>+{fmtCurrencySmart(amount)}</span>
        </button>
      );
    },
  },
  {
    key: "final",
    label: "Final pay",
    width: "w-[8%]",
    render: (_, row) => {
      const val = row.salary_missing ? 0 : row.final_salary;
      return (
        <span
          className={`font-bold text-[13px] ${
            !row.salary_missing && val > 0 ? "text-emerald-700" : "text-ink"
          }`}
        >
          {fmtCurrencySmart(val)}
        </span>
      );
    },
  },
  {
    key: "actions",
    label: "Actions",
    width: "w-[14%]",
    render: (_, row) =>
      row.leaves.length > 0 ? (
        <button
          type="button"
          onClick={() => setReviewModal(row.employee_id)}
          className="inline-flex h-[30px] items-center gap-1.5 rounded-control-sm border border-line bg-white px-2.5 text-[12.5px] font-semibold text-ink hover:bg-surface-head transition-colors whitespace-nowrap"
        >
          {locked ? "View leaves" : "Review leaves"}
          <span className="inline-flex items-center justify-center h-[18px] min-w-[18px] px-1 rounded-md bg-brand-soft text-brand-dark text-[11px] font-bold">
            {row.leaves.length}
          </span>
        </button>
      ) : null,
  },
];

function WeeklyCompBreakdownModal({ employee, month, onClose }) {
  const { data: monthSummary, isLoading } = useQuery({
    queryKey: ["weekly-compensation", month, employee?.employeeId],
    queryFn: () =>
      weeklyCompensationApi.getRecords({
        month,
        employee_id: employee?.employeeId,
      }),
    enabled: Boolean(employee?.employeeId && month),
    staleTime: 60000,
  });

  const records = useMemo(() => {
    if (Array.isArray(monthSummary)) return monthSummary;
    if (Array.isArray(monthSummary?.records)) return monthSummary.records;
    return [];
  }, [monthSummary]);

  const formatSeconds = (totalSeconds) => {
    if (totalSeconds === null || totalSeconds === undefined) return "—";
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  };

  const formatDate = (dStr) => {
    try {
      const d = new Date(dStr);
      return d.toLocaleDateString("en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        weekday: "short",
      });
    } catch {
      return dStr;
    }
  };

  return (
    <Modal isOpen={Boolean(employee)} onClose={onClose} size="lg">
      <Modal.Header onClose={onClose}>
        <div className="flex items-center gap-2">
          <CalendarCheck2 className="w-5 h-5 text-brand" />
          <h2 className="text-base font-semibold text-ink">
            Weekly Compensation Shifts
          </h2>
        </div>
        <p className="text-xs text-muted mt-1">
          {employee?.employeeName} &bull; {month} &bull; Total:{" "}
          <strong className="text-brand">
            ₹{employee?.amount?.toLocaleString("en-IN")}
          </strong>
        </p>
      </Modal.Header>

      <Modal.Body className="!p-0">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-muted">
            Loading shift breakdown...
          </div>
        ) : records.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            No approved weekend shifts found for this employee in {month}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-line-soft bg-surface-head text-[11px] font-semibold text-ink">
                  <th className="py-2.5 px-4">Shift Date</th>
                  <th className="py-2.5 px-4">Portal Time</th>
                  <th className="py-2.5 px-4">Encord Time</th>
                  <th className="py-2.5 px-4">Final Time</th>
                  <th className="py-2.5 px-4">Rate</th>
                  <th className="py-2.5 px-4 text-right">Payout</th>
                  <th className="py-2.5 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {records.map((r) => (
                  <tr key={r.id} className="hover:bg-page">
                    <td className="py-2.5 px-4 font-medium text-ink whitespace-nowrap">
                      {formatDate(r.work_date)}
                    </td>
                    <td className="py-2.5 px-4 text-muted whitespace-nowrap">
                      {formatSeconds(r.portal_duration_seconds)}
                    </td>
                    <td className="py-2.5 px-4 text-muted whitespace-nowrap">
                      {r.encord_duration_seconds > 0
                        ? formatSeconds(r.encord_duration_seconds)
                        : "—"}
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-ink whitespace-nowrap">
                      {(r.final_duration_seconds / 3600).toFixed(1)}h
                    </td>
                    <td className="py-2.5 px-4 text-muted whitespace-nowrap">
                      ₹{parseFloat(r.hourly_rate).toFixed(0)}/hr
                    </td>
                    <td className="py-2.5 px-4 font-bold text-ink text-right whitespace-nowrap">
                      ₹{parseFloat(r.effective_payout).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2.5 px-4 text-center whitespace-nowrap">
                      <Badge
                        tone={
                          r.status === "payroll_locked"
                            ? "violet"
                            : r.status === "approved"
                              ? "green"
                              : "amber"
                        }
                        size="sm"
                      >
                        {r.status === "payroll_locked"
                          ? "Locked"
                          : r.status === "approved"
                            ? "Approved"
                            : "Pending"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

const PayrollPage = () => {
  const queryClient = useQueryClient();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const {
    month,
    generated,
    autoGenerate,
    adjustments,
    bonuses,
    additionalPayments,
    setMonth,
    setGenerated,
    setAutoGenerate,
    setAdjustments,
    setBonuses,
    setAdditionalPayments,
    payrollSearch: search,
    setPayrollSearch: setSearch,
    payrollTypeFilter: typeFilter,
    setPayrollTypeFilter: setTypeFilter,
    payrollPage: page,
    setPayrollPage: setPage,
  } = usePayrollStore();

  const typeRef = useRef(null);
  const monthRef = useRef(null);
  const [typeOpen, setTypeOpen] = useState(false);
  const [monthOpen, setMonthOpen] = useState(false);
  const typeAlignClass = useDynamicPopover(typeRef, typeOpen, 192);
  const monthAlignClass = useDynamicPopover(monthRef, monthOpen, 240);

  const selectedYear = useMemo(() => {
    const y = parseInt((month || currentMonthStr()).split("-")[0], 10);
    return Number.isNaN(y) ? new Date().getFullYear() : y;
  }, [month]);
  const [pickerYear, setPickerYear] = useState(selectedYear);

  useEffect(() => {
    setPickerYear(selectedYear);
  }, [selectedYear]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (typeRef.current && !typeRef.current.contains(e.target)) {
        setTypeOpen(false);
      }
      if (monthRef.current && !monthRef.current.contains(e.target)) {
        setMonthOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!month) {
      setMonth(currentMonthStr());
    }
  }, [month, setMonth]);

  const [reviewModal, setReviewModal] = useState(null);
  const [weeklyCompModal, setWeeklyCompModal] = useState(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [discardConfirmText, setDiscardConfirmText] = useState("");

  // Payroll passcode gate (fallback if rendered standalone)
  const [unlocked, setUnlocked] = useState(
    !!sessionStorage.getItem("payroll_passcode"),
  );
  const [passcodeInput, setPasscodeInput] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");

  const handleUnlock = async (e) => {
    e.preventDefault();
    setUnlocking(true);
    setUnlockError("");
    sessionStorage.setItem("payroll_passcode", passcodeInput);
    try {
      await payrollApi.getPreview(currentMonthStr());
      setUnlocked(true);
      setPasscodeInput("");
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem("payroll_passcode");
        setUnlockError("Incorrect payroll passcode.");
      } else {
        setUnlocked(true);
        setPasscodeInput("");
      }
    } finally {
      setUnlocking(false);
    }
  };

  const {
    data: preview,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["payroll-preview", month],
    queryFn: () => payrollApi.getPreview(month),
    enabled: generated && !!month,
    staleTime: 0,
  });

  const saveMutation = useMutation({
    mutationFn: (body) => payrollApi.save(body),
    onSuccess: (data) => {
      toast.success(
        data.status === "finalized" ? "Payroll finalized!" : "Draft saved",
      );
      queryClient.invalidateQueries(["payroll-preview", month]);
      refetch();
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to save payroll"),
  });

  const reopenMutation = useMutation({
    mutationFn: () => payrollApi.reopen(month, user.id),
    onSuccess: () => {
      toast.success("Payroll unlocked — adjustments kept. Edit and re-finalize.");
      queryClient.invalidateQueries(["payroll-preview", month]);
      refetch();
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to unlock payroll"),
  });

  const discardMutation = useMutation({
    mutationFn: () => payrollApi.discardRun(month),
    onSuccess: () => {
      toast.success("Payroll run discarded — recomputed from scratch.");
      setAdjustments({});
      setBonuses({});
      setAdditionalPayments({});
      setConfirmDiscard(false);
      queryClient.invalidateQueries(["payroll-preview", month]);
      refetch();
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to discard payroll run"),
  });

  const isFinalized = generated && preview?.run_status === "finalized";
  const wasReopened =
    generated && !isFinalized && !!preview?.reopened_at && !!preview?.run_id;

  const handleGenerate = () => {
    refetch().then(({ data }) => {
      if (!data) return;
      setGenerated(true);
      setAdjustments({});
    });
  };

  useEffect(() => {
    if (autoGenerate && month) {
      setAutoGenerate(false);
      handleGenerate();
    }
  }, [autoGenerate, month, setAutoGenerate]);

  const setLeaveDates = (leaveId, unpaidDates) => {
    if (isFinalized) return;
    setAdjustments((prev) => ({ ...prev, [leaveId]: unpaidDates }));
  };

  const toggleLeaveDay = (leaf, date) => {
    if (isFinalized) return;
    const current = leaf.dates.filter((d) => d.unpaid).map((d) => d.date);
    const set = new Set(current);
    if (set.has(date)) set.delete(date);
    else set.add(date);
    setLeaveDates(leaf.leave_id, Array.from(set));
  };

  const rows = useMemo(() => {
    if (!preview?.employees) return [];
    return preview.employees.map((emp) => {
      const rawPerDay = emp.base_salary
        ? emp.base_salary / (preview.working_days || 22)
        : 0;
      const perDay = Math.round(rawPerDay * 100) / 100;

      let totalDeductedDays = 0;
      let totalPaidDays = 0;
      const leaves = emp.leaves.map((l) => {
        const backendDates = l.dates || [];
        const override = adjustments[l.leave_id];
        const unpaidSet = new Set(
          override ?? backendDates.filter((d) => d.unpaid).map((d) => d.date),
        );
        const dates = backendDates.map((d) => ({
          ...d,
          unpaid: unpaidSet.has(d.date),
        }));

        const weight = l.is_half_day ? 0.5 : 1.0;
        const unpaidDays = dates.filter((d) => d.unpaid).length * weight;
        const paidDays = Math.max(l.days_in_month - unpaidDays, 0);
        const deductionAmount = Math.round(unpaidDays * perDay * 100) / 100;

        totalDeductedDays += unpaidDays;
        totalPaidDays += paidDays;
        const classification =
          unpaidDays <= 0
            ? "paid"
            : unpaidDays >= l.days_in_month
              ? "unpaid"
              : "partial";
        return {
          ...l,
          dates,
          unpaidDays,
          paidDays,
          classification,
          deduct: unpaidDays > 0,
          deductionAmount,
        };
      });

      const totalDeduction = Math.round(totalDeductedDays * perDay * 100) / 100;

      const isBonusEligible = emp.bonus_eligible !== false;
      const bonusLimit = isBonusEligible ? emp.bonus_limit || 0 : 0;
      const rawBonus = isBonusEligible
        ? bonuses[emp.employee_id] ?? emp.bonus ?? 0
        : 0;
      const bonus = isBonusEligible
        ? Math.round(
            Math.max(0, Math.min(Number(rawBonus) || 0, bonusLimit)) * 100,
          ) / 100
        : 0;

      const rawAdditional =
        additionalPayments[emp.employee_id] ?? emp.additional_payment ?? 0;
      const additional =
        Math.round(Math.max(0, Number(rawAdditional) || 0) * 100) / 100;

      const finalSalary =
        Math.round(
          (Math.max((emp.base_salary || 0) - totalDeduction, 0) +
            bonus +
            additional) *
            100,
        ) / 100;

      return {
        ...emp,
        leaves,
        per_day_rate: perDay,
        total_paid_days: totalPaidDays,
        total_deducted_days: totalDeductedDays,
        total_deduction: totalDeduction,
        bonus_limit: emp.bonus_limit || 0,
        bonus_eligible: isBonusEligible,
        bonus_ineligible_reason: emp.bonus_ineligible_reason,
        bonus,
        additional_payment: additional,
        final_salary: finalSalary,
      };
    });
  }, [preview, adjustments, bonuses, additionalPayments]);

  const totals = useMemo(() => {
    const deductedDays = rows.reduce((s, r) => s + (r.total_deducted_days || 0), 0);
    return {
      baseSalary: rows.reduce((s, r) => s + (r.base_salary || 0), 0),
      totalDeduction: rows.reduce((s, r) => s + r.total_deduction, 0),
      totalDeductedDays: deductedDays,
      totalBonus: rows.reduce((s, r) => s + (r.bonus || 0), 0),
      totalAdditional: rows.reduce(
        (s, r) => s + (r.additional_payment || 0),
        0,
      ),
      finalSalary: rows.reduce((s, r) => s + r.final_salary, 0),
      employeesWithSalary: rows.filter((r) => r.base_salary).length,
      missingSalaryCount: rows.filter((r) => r.salary_missing || !r.base_salary)
        .length,
    };
  }, [rows]);

  const PAGE_SIZE = 12;

  const typeOptions = useMemo(
    () =>
      Array.from(new Set(rows.map((r) => r.employee_type).filter(Boolean))).sort(),
    [rows],
  );

  const filtered = useMemo(() => {
    let result = rows;
    if (typeFilter) {
      result = result.filter((r) => r.employee_type === typeFilter);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (r) =>
          (r.employee_name || "").toLowerCase().includes(q) ||
          (r.designation || "").toLowerCase().includes(q) ||
          (r.employee_type || "").toLowerCase().includes(q),
      );
    }
    return result;
  }, [rows, search, typeFilter]);

  const onSearch = (v) => {
    setSearch(v);
    setPage(1);
  };

  const columns = useMemo(
    () =>
      getColumns({
        bonuses,
        setBonuses,
        additionalPayments,
        setAdditionalPayments,
        setReviewModal,
        setWeeklyCompModal,
        locked: isFinalized,
      }),
    [bonuses, additionalPayments, isFinalized],
  );

  const buildAdjustmentsPayload = () =>
    rows.flatMap((emp) =>
      emp.leaves.map((l) => ({
        employee_id: emp.employee_id,
        leave_id: l.leave_id,
        deduct: l.deduct,
        unpaid_days: l.unpaidDays,
        unpaid_dates: (l.dates || [])
          .filter((d) => d.unpaid)
          .map((d) => d.date),
      })),
    );

  const buildBonusesPayload = () =>
    rows
      .filter((r) => (r.bonus || 0) > 0)
      .map((r) => ({ employee_id: r.employee_id, amount: r.bonus }));

  const buildAdditionalPaymentsPayload = () =>
    rows
      .filter((r) => (r.additional_payment || 0) > 0)
      .map((r) => ({
        employee_id: r.employee_id,
        amount: r.additional_payment,
      }));

  const handleSave = (status) => {
    saveMutation.mutate({
      month,
      status,
      adjustments: buildAdjustmentsPayload(),
      bonuses: buildBonusesPayload(),
      additional_payments: buildAdditionalPaymentsPayload(),
      processed_by: user.id,
    });
  };

  const handleExportCSV = () => {
    window.location.href = payrollApi.exportCsvUrl(month);
  };

  const modalRow = reviewModal
    ? rows.find((r) => r.employee_id === reviewModal)
    : null;

  if (!unlocked) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm bg-white rounded-2xl border border-line p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-brand-soft">
              <Lock className="w-5 h-5 text-brand" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-ink">
                Payroll is protected
              </h2>
              <p className="text-sm text-muted">
                Enter the payroll passcode to continue.
              </p>
            </div>
          </div>
          <input
            type="password"
            autoFocus
            value={passcodeInput}
            onChange={(e) => setPasscodeInput(e.target.value)}
            placeholder="Payroll passcode"
            className="w-full px-3 py-2 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
          {unlockError && <p className="text-sm text-red-600">{unlockError}</p>}
          <Button
            type="submit"
            disabled={unlocking || !passcodeInput}
            isLoading={unlocking}
            className="w-full justify-center"
          >
            {!unlocking && "Unlock"}
          </Button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Formula Summary Bar */}
      <div className="flex flex-col lg:flex-row items-stretch rounded-2xl border border-line bg-white overflow-hidden">
        <div className="flex-1 flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          {/* Base pay */}
          <div className="flex items-center gap-3">
            <IconTile icon={Wallet} tone="brand" size="md" />
            <div className="leading-tight">
              <div className="text-[11.5px] font-medium text-muted">
                Base pay
              </div>
              <div className="text-[20px] font-bold text-ink tracking-tight mt-0.5">
                {fmtCurrencySmart(totals.baseSalary)}
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                {totals.employeesWithSalary} of {rows.length} people
              </div>
            </div>
          </div>

          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-head text-muted font-bold text-sm">
            −
          </span>

          {/* Leave deducted */}
          <div className="flex items-center gap-3">
            <IconTile icon={Calendar} tone="red" size="md" />
            <div className="leading-tight">
              <div className="text-[11.5px] font-medium text-muted">
                Leave deducted
              </div>
              <div className="text-[20px] font-bold text-[#B01732] tracking-tight mt-0.5">
                {fmtCurrencySmart(totals.totalDeduction)}
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                {totals.totalDeductedDays}{" "}
                {totals.totalDeductedDays === 1 ? "day" : "days"}
              </div>
            </div>
          </div>

          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-head text-muted font-bold text-sm">
            +
          </span>

          {/* Bonus */}
          <div className="flex items-center gap-3">
            <IconTile icon={Gift} tone="amber" size="md" />
            <div className="leading-tight">
              <div className="text-[11.5px] font-medium text-muted">Bonus</div>
              <div className="text-[20px] font-bold text-ink tracking-tight mt-0.5">
                {fmtCurrencySmart(totals.totalBonus)}
              </div>
              <div className="text-[11px] text-muted mt-0.5">this month</div>
            </div>
          </div>

          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-head text-muted font-bold text-sm">
            +
          </span>

          {/* Additional */}
          <div className="flex items-center gap-3">
            <IconTile icon={Plus} tone="blue" size="md" />
            <div className="leading-tight">
              <div className="text-[11.5px] font-medium text-muted">
                Additional
              </div>
              <div className="text-[20px] font-bold text-ink tracking-tight mt-0.5">
                {fmtCurrencySmart(totals.totalAdditional)}
              </div>
              <div className="text-[11px] text-muted mt-0.5">added below</div>
            </div>
          </div>
        </div>

        {/* Final pay green block */}
        <div className="bg-[#0B7D62] text-white px-6 py-3.5 flex items-center gap-3.5 shrink-0 min-w-[215px]">
          <span className="text-white/80 text-xl font-bold">=</span>
          <div className="leading-tight">
            <div className="text-[12px] text-white/90 font-medium">
              Final pay, {fmtMonthNameOnly(month)}
            </div>
            <div className="text-[24px] font-bold tracking-tight mt-0.5">
              {fmtCurrencySmart(totals.finalSalary)}
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <Toolbar
        right={
          <>
            <ExportButton
              variant="icon"
              size="md"
              title="Export CSV"
              onClick={handleExportCSV}
              disabled={!generated}
            />

            {/* Employment Type Dropdown */}
            <div ref={typeRef} className="relative">
              <button
                type="button"
                onClick={() => setTypeOpen((o) => !o)}
                className="inline-flex h-[37px] items-center gap-2 rounded-control border border-line bg-white px-3 text-[13px] font-medium text-ink hover:bg-surface-head transition-colors"
              >
                <Building2 className="w-4 h-4 text-muted" strokeWidth={2} />
                <span>{typeFilter || "All types"}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted transition-transform ${
                    typeOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {typeOpen && (
                <div
                  className={`absolute ${typeAlignClass} mt-1.5 z-40 w-48 bg-white rounded-xl shadow-lg border border-line py-1`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setTypeFilter("");
                      setTypeOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] text-ink hover:bg-surface-head transition-colors"
                  >
                    All types
                    {!typeFilter && <Check className="w-4 h-4 text-brand" />}
                  </button>
                  {typeOptions.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setTypeFilter(t);
                        setTypeOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] text-ink hover:bg-surface-head transition-colors"
                    >
                      {t}
                      {typeFilter === t && (
                        <Check className="w-4 h-4 text-brand" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Month Picker Dropdown */}
            <div ref={monthRef} className="relative">
              <button
                type="button"
                onClick={() => setMonthOpen((o) => !o)}
                className="inline-flex h-[37px] items-center gap-2 rounded-control border border-line bg-white px-3 text-[13px] font-medium text-ink hover:bg-surface-head transition-colors"
              >
                <Calendar className="w-4 h-4 text-muted" strokeWidth={2} />
                <span>{fmtMonthLabel(month)}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted transition-transform ${
                    monthOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {monthOpen && (
                <div
                  className={`absolute ${monthAlignClass} mt-1.5 z-40 w-60 bg-white rounded-xl shadow-lg border border-line p-3`}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <button
                      type="button"
                      onClick={() => setPickerYear((y) => y - 1)}
                      className="p-1 rounded-lg hover:bg-surface-head text-muted hover:text-ink"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-[13px] font-bold text-ink">
                      {pickerYear}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickerYear((y) => y + 1)}
                      className="p-1 rounded-lg hover:bg-surface-head text-muted hover:text-ink"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MONTHS_SHORT.map((mName, idx) => {
                      const val = `${pickerYear}-${String(idx + 1).padStart(2, "0")}`;
                      const isSelected = month === val;
                      return (
                        <button
                          key={mName}
                          type="button"
                          onClick={() => {
                            setMonth(val);
                            setMonthOpen(false);
                          }}
                          className={`py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                            isSelected
                              ? "bg-brand text-white"
                              : "text-ink hover:bg-surface-head"
                          }`}
                        >
                          {mName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        }
      >
        <SearchBar
          value={search}
          onChange={onSearch}
          placeholder="Search by name or type..."
          width="w-64"
          size="md"
        />

        <button
          type="button"
          onClick={handleGenerate}
          disabled={isFetching}
          className="inline-flex h-[37px] items-center gap-2 rounded-control bg-brand px-4 text-[13px] font-semibold text-white hover:bg-brand-dark transition-colors disabled:opacity-60"
        >
          <Sparkles className="w-4 h-4" strokeWidth={2} />
          {isFetching ? "Generating..." : "Generate payroll"}
        </button>

        {isFinalized && (
          <div className="group relative">
            <Badge tone="green" icon={CheckCircle2} size="lg" className="cursor-help">
              Finalized
            </Badge>
            <div className="absolute left-0 top-full pt-2 hidden group-hover:block z-50 w-72">
              <div className="p-3 bg-white rounded-xl shadow-lg border border-line text-sm">
                <p className="text-ink font-medium mb-1">
                  Payroll for {month} is finalized and locked.
                  {preview?.finalized_at
                    ? ` Finalized ${fmtStamp(preview.finalized_at)}.`
                    : ""}
                </p>
                <p className="text-muted text-xs mb-3">
                  Undo to unlock it for editing — all deductions, bonuses and
                  additional payments are kept exactly as they are.
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => reopenMutation.mutate()}
                  disabled={reopenMutation.isPending}
                  isLoading={reopenMutation.isPending}
                >
                  {!reopenMutation.isPending && (
                    <>
                      <RotateCcw className="w-3.5 h-3.5 mr-1" /> Undo Finalize
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {wasReopened && (
          <div className="group relative">
            <Badge tone="amber" icon={Unlock} size="lg" className="cursor-help">
              Reopened
            </Badge>
            <div className="absolute left-0 top-full pt-2 hidden group-hover:block z-50 w-72">
              <div className="p-3 bg-white rounded-xl shadow-lg border border-line text-sm">
                <p className="text-ink font-medium mb-1">
                  Payroll for {month} was reopened
                  {preview?.reopened_at
                    ? ` ${fmtStamp(preview.reopened_at)}`
                    : ""}
                  .
                </p>
                <p className="text-muted text-xs">
                  Your previously finalized figures are loaded and editable —
                  re-finalize when you're done.
                </p>
              </div>
            </div>
          </div>
        )}
      </Toolbar>

      {/* Main Table */}
      {generated ? (
        <>
          <Table
            columns={columns}
            minWidth={1180}
            data={filtered}
            loading={isFetching}
            currentPage={page}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            emptyState={{
              title: "No employees found",
              description: search
                ? `No people match “${search}”.`
                : "No active employees found.",
            }}
          />

          {/* Bottom Warning & Action Bar */}
          <div
            className={`rounded-2xl border px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 ${
              isFinalized
                ? "border-emerald-200 bg-emerald-50/70"
                : totals.missingSalaryCount > 0
                  ? "border-amber-200 bg-amber-50/60"
                  : "border-line bg-white"
            }`}
          >
            <div className="flex items-center gap-3">
              {isFinalized ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">
                      Payroll for {fmtMonthLabel(month)} is finalized and locked
                    </p>
                    <p className="text-[12px] text-muted">
                      Undo Finalize to make changes or Discard Run to recompute
                      from scratch.
                    </p>
                  </div>
                </>
              ) : totals.missingSalaryCount > 0 ? (
                <>
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">
                      {totals.missingSalaryCount} active{" "}
                      {totals.missingSalaryCount === 1 ? "person has" : "people have"}{" "}
                      no base pay
                    </p>
                    <p className="text-[12px] text-muted">
                      They will be left at ₹0 if you finalize now
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <div>
                    <p className="text-[13.5px] font-semibold text-ink">
                      All active people have base pay configured
                    </p>
                    <p className="text-[12px] text-muted">
                      Review any leave deductions and finalize when ready.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {isFinalized ? (
                <>
                  <button
                    type="button"
                    onClick={() => reopenMutation.mutate()}
                    disabled={reopenMutation.isPending}
                    className="inline-flex h-[37px] items-center gap-2 rounded-control border border-line bg-white px-4 text-[13px] font-semibold text-ink hover:bg-surface-head transition-colors disabled:opacity-50"
                  >
                    <RotateCcw className="w-4 h-4 text-muted" />
                    Undo Finalize
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDiscardConfirmText("");
                      setConfirmDiscard(true);
                    }}
                    className="inline-flex h-[37px] items-center gap-2 rounded-control bg-[#B01732] px-4 text-[13px] font-semibold text-white hover:bg-[#8F1228] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    Discard Run
                  </button>
                </>
              ) : (
                <>
                  {preview?.run_id ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDiscardConfirmText("");
                        setConfirmDiscard(true);
                      }}
                      className="inline-flex h-[37px] items-center gap-2 rounded-control border border-line bg-white px-4 text-[13px] font-semibold text-ink hover:bg-surface-head transition-colors"
                    >
                      <Trash2 className="w-4 h-4 text-muted" />
                      Discard Run
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => handleSave("draft")}
                    disabled={saveMutation.isPending}
                    className="inline-flex h-[37px] items-center gap-2 rounded-control border border-line bg-white px-4 text-[13px] font-semibold text-ink hover:bg-surface-head transition-colors disabled:opacity-50"
                  >
                    <FileText className="w-4 h-4 text-muted" />
                    Save draft
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSave("finalized")}
                    disabled={saveMutation.isPending}
                    className="inline-flex h-[37px] items-center gap-2 rounded-control bg-[#0B7D62] px-4 text-[13px] font-semibold text-white hover:bg-[#08664F] transition-colors disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    {saveMutation.isPending
                      ? "Finalizing..."
                      : "Finalize payroll"}
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-line flex flex-col items-center justify-center py-20 text-muted">
          <IndianRupee className="w-12 h-12 mb-4 text-slate-300" />
          <p className="font-semibold text-ink">
            Select a month and click Generate payroll
          </p>
          <p className="text-sm mt-1 text-muted">
            Salary calculations for {fmtMonthLabel(month)} will appear here
          </p>
        </div>
      )}

      {/* Leave Review Modal */}
      {reviewModal && modalRow && (
        <Modal isOpen onClose={() => setReviewModal(null)} size="lg">
          <Modal.Header onClose={() => setReviewModal(null)}>
            <h3 className="font-bold text-lg text-ink">
              {isFinalized ? "Leave Adjustments (locked)" : "Leave Adjustments"}
            </h3>
            <p className="text-sm text-muted mt-0.5">
              {modalRow.employee_name} · {month}
              {isFinalized && " · finalized — undo to edit"}
            </p>
          </Modal.Header>

          <Modal.Body className="!p-0">
            {modalRow.leave_balances && (
              <div className="px-6 py-3 bg-surface border-b border-line-soft flex flex-wrap gap-2">
                {Object.entries(modalRow.leave_balances).map(([type, b]) => (
                  <span
                    key={type}
                    className="text-xs px-2.5 py-1 rounded-lg bg-white border border-line text-muted"
                  >
                    {LEAVE_LABELS[type] || type}:{" "}
                    <span
                      className={`font-semibold ${b.remaining > 0 ? "text-emerald-700" : "text-red-600"}`}
                    >
                      {b.remaining}
                    </span>
                    <span className="text-muted">
                      {" "}
                      left of {b.quota} ({b.period === "month" ? "mo" : "yr"})
                    </span>
                  </span>
                ))}
              </div>
            )}

            <div className="divide-y divide-line-soft">
              {modalRow.leaves.map((l) => {
                const badge =
                  l.classification === "paid"
                    ? { txt: "Paid", tone: "green" }
                    : l.classification === "unpaid"
                      ? { txt: "Unpaid", tone: "red" }
                      : { txt: "Partly unpaid", tone: "amber" };
                const dateList = l.dates || [];
                const allDates = dateList.map((d) => d.date);
                const autoUnpaid = dateList
                  .filter((d) => d.auto_unpaid)
                  .map((d) => d.date);
                const curUnpaid = dateList
                  .filter((d) => d.unpaid)
                  .map((d) => d.date);
                const isAuto =
                  curUnpaid.length === autoUnpaid.length &&
                  curUnpaid.every((x) => autoUnpaid.includes(x));
                return (
                  <div key={l.leave_id} className="px-6 py-4 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-ink">
                            {LEAVE_LABELS[l.leave_type] || l.leave_type}
                          </span>
                          <span className="text-xs bg-surface-head text-muted px-2 py-0.5 rounded-full">
                            {l.days_in_month}d
                          </span>
                          <Badge tone={badge.tone} size="sm">
                            {badge.txt}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted mt-0.5">
                          {l.start_date} → {l.end_date}
                          {l.reason && ` · ${l.reason}`}
                        </p>
                        <p className="text-xs font-medium mt-0.5 text-ink-soft">
                          {l.paidDays > 0 && (
                            <span className="text-emerald-700">
                              {l.paidDays}d paid
                            </span>
                          )}
                          {l.paidDays > 0 && l.unpaidDays > 0 && " · "}
                          {l.unpaidDays > 0 && (
                            <span className="text-red-600">
                              {l.unpaidDays}d unpaid −
                              {fmtCurrencySmart(l.deductionAmount)}
                            </span>
                          )}
                          {l.unpaidDays <= 0 &&
                            l.paidDays === l.days_in_month && (
                              <span className="text-emerald-700">
                                {" "}
                                — no deduction
                              </span>
                            )}
                        </p>
                      </div>
                      {!isFinalized && (
                        <div className="flex gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setLeaveDates(l.leave_id, autoUnpaid)}
                            title={`Auto (balance-based): ${autoUnpaid.length}d unpaid`}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                              isAuto
                                ? "bg-brand-soft text-brand-dark"
                                : "bg-surface-head text-muted hover:bg-brand-soft hover:text-brand-dark"
                            }`}
                          >
                            Auto
                          </button>
                          <button
                            type="button"
                            onClick={() => setLeaveDates(l.leave_id, allDates)}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                              !isAuto && l.unpaidDays >= l.days_in_month
                                ? "bg-red-100 text-red-700"
                                : "bg-surface-head text-muted hover:bg-red-50 hover:text-red-600"
                            }`}
                          >
                            All unpaid
                          </button>
                          <button
                            type="button"
                            onClick={() => setLeaveDates(l.leave_id, [])}
                            className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                              !isAuto && l.unpaidDays <= 0
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-surface-head text-muted hover:bg-emerald-50 hover:text-emerald-700"
                            }`}
                          >
                            All paid
                          </button>
                        </div>
                      )}
                    </div>
                    {dateList.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {dateList.map((d) => (
                          <button
                            key={d.date}
                            type="button"
                            onClick={() => toggleLeaveDay(l, d.date)}
                            disabled={isFinalized}
                            title={
                              isFinalized
                                ? d.unpaid
                                  ? "Unpaid (locked)"
                                  : "Paid (locked)"
                                : d.unpaid
                                  ? "Unpaid — click to mark paid"
                                  : "Paid — click to mark unpaid"
                            }
                            className={`px-2 py-1 rounded-lg text-xs font-medium border transition-colors ${
                              d.unpaid
                                ? "bg-red-50 border-red-200 text-red-700"
                                : "bg-emerald-50 border-emerald-200 text-emerald-700"
                            } ${
                              isFinalized
                                ? "cursor-default opacity-80"
                                : d.unpaid
                                  ? "hover:bg-red-100"
                                  : "hover:bg-emerald-100"
                            } ${d.unpaid !== d.auto_unpaid ? "ring-1 ring-brand" : ""}`}
                          >
                            {fmtDay(d.date)} · {d.unpaid ? "Unpaid" : "Paid"}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Modal.Body>

          <Modal.Footer align="between">
            <div className="space-y-0.5 text-sm">
              <p className="text-muted">
                Deducted:{" "}
                <span className="font-semibold text-red-600">
                  −{fmtCurrencySmart(modalRow.total_deduction)}
                </span>
              </p>
              <p className="text-muted">
                Final salary:{" "}
                <span className="font-bold text-emerald-700">
                  {fmtCurrencySmart(modalRow.final_salary)}
                </span>
              </p>
            </div>
            <Button onClick={() => setReviewModal(null)}>Done</Button>
          </Modal.Footer>
        </Modal>
      )}

      {/* Discard confirmation */}
      {confirmDiscard && (
        <Modal isOpen onClose={() => setConfirmDiscard(false)} size="md">
          <Modal.Header onClose={() => setConfirmDiscard(false)}>
            <h3 className="font-bold text-lg text-ink">
              Discard payroll run?
            </h3>
            <p className="text-sm text-muted mt-0.5">{month}</p>
          </Modal.Header>

          <Modal.Body className="space-y-3">
            <div className="flex gap-3 p-3 rounded-xl bg-red-50 border border-red-100">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              <p className="text-sm text-red-800">
                This deletes the saved run for {month} — every leave override,
                bonus and additional payment on it. The month will recompute from
                the automatic leave classification. This can't be undone.
              </p>
            </div>
            <p className="text-sm text-muted">
              Want to keep the figures and just unlock the month?{" "}
              <span className="font-medium text-ink">
                Use Undo Finalize instead.
              </span>
            </p>
            <div>
              <label className="text-xs font-medium text-muted">
                Type <span className="font-mono text-ink">{month}</span> to
                confirm
              </label>
              <input
                autoFocus
                value={discardConfirmText}
                onChange={(e) => setDiscardConfirmText(e.target.value)}
                placeholder={month}
                className="mt-1 w-full px-3 py-2 border border-line rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-200"
              />
            </div>
          </Modal.Body>

          <Modal.Footer align="between">
            <Button
              variant="secondary"
              onClick={() => setConfirmDiscard(false)}
              disabled={discardMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => discardMutation.mutate()}
              disabled={
                discardConfirmText.trim() !== month || discardMutation.isPending
              }
              isLoading={discardMutation.isPending}
            >
              {!discardMutation.isPending && (
                <>
                  <Trash2 className="w-4 h-4" />
                  Discard Run
                </>
              )}
            </Button>
          </Modal.Footer>
        </Modal>
      )}

      {/* Weekly Compensation Shifts Breakdown Modal */}
      {weeklyCompModal && (
        <WeeklyCompBreakdownModal
          employee={weeklyCompModal}
          month={month}
          onClose={() => setWeeklyCompModal(null)}
        />
      )}
    </div>
  );
};

export default PayrollPage;
