import { useMemo, useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Pencil,
  Plus,
  Save,
  X,
  ArrowUpDown,
  ChevronDown,
  Check,
  Users,
  IndianRupee,
  Wallet,
  Gift,
  CheckCircle2,
  AlertCircle,
  Building2,
} from "lucide-react";
import { payrollApi } from "../services/api";
import { usePayrollStore } from "../store/usePayrollStore";
import { Table } from "../components/ui/Table";
import KpiCard, { KpiGrid, KpiRows, KpiTiles } from "../components/ui/KpiCard";
import Toolbar from "../components/ui/Toolbar";
import SearchBar from "../components/ui/SearchBar";
import ExportButton from "../components/ui/ExportButton";
import Badge from "../components/ui/Badge";
import UserAvatar from "../components/ui/UserAvatar";
import { formatDisplayName } from "../utils/displayName";
import { useDynamicPopover } from "../hooks/useDynamicPopover";

const SORT_OPTIONS = [
  { value: "name-asc", label: "Name A to Z" },
  { value: "name-desc", label: "Name Z to A" },
  { value: "base-high", label: "Base pay: High to Low" },
  { value: "base-low", label: "Base pay: Low to High" },
];

const toNum = (s) => Number(String(s ?? "").replace(/[^0-9.]/g, "")) || 0;
const isActive = (status) => (status || "").trim().toLowerCase() !== "inactive";
const rowKey = (row) =>
  row.id != null ? `s-${row.id}` : `e-${row.employee_id}`;
const fmtCurrencyWhole = (n) =>
  `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;

const PayTab = () => {
  const queryClient = useQueryClient();

  const {
    payTabEdits: edits,
    setPayTabEdits: setEdits,
    payTabSearch: search,
    setPayTabSearch: setSearch,
    payTabSortBy: sortBy,
    setPayTabSortBy: setSortBy,
    payTabTypeFilter: typeFilter,
    setPayTabTypeFilter: setTypeFilter,
    payTabStatusFilter: statusFilter,
    setPayTabStatusFilter: setStatusFilter,
    payTabPage: page,
    setPayTabPage: setPage,
  } = usePayrollStore();

  const [savingKey, setSavingKey] = useState(null);
  const [payFilter, setPayFilter] = useState(""); // "" | "added" | "missing"

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["salary-records"],
    queryFn: () => payrollApi.getSalaryRecords(),
    staleTime: 0,
  });

  const salaries = data?.salaries || [];

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["salary-records"] });
    queryClient.invalidateQueries({ queryKey: ["payroll-preview"] });
    refetch();
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, baseMonthly, bonusMonthly }) =>
      payrollApi.updateSalaryRecord(id, { baseMonthly, bonusMonthly }),
    onSuccess: (_res, vars) => {
      setEdits((p) => {
        const n = { ...p };
        delete n[vars.key];
        return n;
      });
      setSavingKey(null);
      invalidate();
    },
    onError: (err) => {
      setSavingKey(null);
      toast.error(err.response?.data?.detail || "Failed to save salary");
    },
  });

  const createMutation = useMutation({
    mutationFn: ({ employeeId, baseMonthly, bonusMonthly }) =>
      payrollApi.createSalaryRecord(employeeId, { baseMonthly, bonusMonthly }),
    onSuccess: (_res, vars) => {
      setEdits((p) => {
        const n = { ...p };
        delete n[vars.key];
        return n;
      });
      setSavingKey(null);
      invalidate();
    },
    onError: (err) => {
      setSavingKey(null);
      toast.error(err.response?.data?.detail || "Failed to save salary");
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) =>
      payrollApi.setSalaryRecordStatus(id, status),
    onSuccess: (_res, vars) => {
      queryClient.setQueryData(["salary-records"], (old) => {
        if (!old?.salaries) return old;
        return {
          ...old,
          salaries: old.salaries.map((s) =>
            s.id === vars.id ? { ...s, status: vars.status } : s,
          ),
        };
      });
      toast.success(
        vars.status === "Active"
          ? "Marked active"
          : "Marked inactive — excluded from Monthly pay",
      );
      invalidate();
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to update status"),
  });

  const totals = useMemo(() => {
    const activeRows = salaries.filter((r) => isActive(r.status));
    const addedRows = activeRows.filter(
      (r) => r.id != null && toNum(r.base_pay_monthly) > 0,
    );
    const totalBase = addedRows.reduce(
      (sum, r) => sum + toNum(r.base_pay_monthly),
      0,
    );
    const totalBonus = addedRows.reduce(
      (sum, r) => sum + toNum(r.opt_bonus_monthly),
      0,
    );
    const activeCount = activeRows.length;
    const totalCount = salaries.length;
    return {
      total: totalCount,
      active: activeCount,
      inactive: totalCount - activeCount,
      activePct: totalCount > 0 ? Math.round((activeCount / totalCount) * 100) : 0,
      added: addedRows.length,
      missing: activeCount - addedRows.length,
      totalBase,
      totalBonus,
    };
  }, [salaries]);

  const PAGE_SIZE = 12;
  const [sortOpen, setSortOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const sortRef = useRef(null);
  const typeRef = useRef(null);
  const sortAlignClass = useDynamicPopover(sortRef, sortOpen, 208);
  const typeAlignClass = useDynamicPopover(typeRef, typeOpen, 192);

  useEffect(() => {
    const handler = (e) => {
      if (sortRef.current && !sortRef.current.contains(e.target)) setSortOpen(false);
      if (typeRef.current && !typeRef.current.contains(e.target)) setTypeOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const typeOptions = useMemo(() => {
    const types = new Set(salaries.map((r) => r.employment_type).filter(Boolean));
    return [...types].sort();
  }, [salaries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let result = salaries;

    if (q) {
      result = result.filter(
        (r) =>
          (r.full_name || "").toLowerCase().includes(q) ||
          (r.employment_type || "").toLowerCase().includes(q),
      );
    }

    if (typeFilter) {
      result = result.filter((r) => r.employment_type === typeFilter);
    }

    if (statusFilter === "Active") {
      result = result.filter((r) => isActive(r.status));
    } else if (statusFilter === "Inactive") {
      result = result.filter((r) => !isActive(r.status));
    }

    if (payFilter === "added") {
      result = result.filter((r) => r.id != null && toNum(r.base_pay_monthly) > 0);
    } else if (payFilter === "missing") {
      result = result.filter(
        (r) => isActive(r.status) && (r.id == null || toNum(r.base_pay_monthly) <= 0),
      );
    }

    result = [...result].sort((a, b) => {
      const aActive = isActive(a.status) ? 0 : 1;
      const bActive = isActive(b.status) ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;

      switch (sortBy) {
        case "name-desc":
          return (b.full_name || "").localeCompare(a.full_name || "");
        case "base-high":
          return (toNum(b.base_pay_monthly) || 0) - (toNum(a.base_pay_monthly) || 0);
        case "base-low":
          return (toNum(a.base_pay_monthly) || 0) - (toNum(b.base_pay_monthly) || 0);
        case "name-asc":
        default:
          return (a.full_name || "").localeCompare(b.full_name || "");
      }
    });

    return result;
  }, [salaries, search, sortBy, typeFilter, statusFilter, payFilter]);

  const startEdit = (row) =>
    setEdits((p) => ({
      ...p,
      [rowKey(row)]: {
        base: toNum(row.base_pay_monthly) || "",
        bonus: row.opt_bonus_monthly != null ? toNum(row.opt_bonus_monthly) : "",
      },
    }));

  const cancelEdit = (row) =>
    setEdits((p) => {
      const n = { ...p };
      delete n[rowKey(row)];
      return n;
    });

  const saveEdit = (row) => {
    const key = rowKey(row);
    const e = edits[key];
    const base = parseFloat(e.base);
    if (!base || base <= 0) {
      toast.error("Enter a valid base pay");
      return;
    }
    const bonus = e.bonus === "" ? null : parseFloat(e.bonus);
    setSavingKey(key);
    if (row.id != null) {
      updateMutation.mutate(
        { id: row.id, key, baseMonthly: base, bonusMonthly: bonus },
        { onSuccess: () => toast.success("Salary saved") },
      );
    } else {
      createMutation.mutate(
        { employeeId: row.employee_id, key, baseMonthly: base, bonusMonthly: bonus },
        { onSuccess: () => toast.success("Salary saved") },
      );
    }
  };

  const saveAllEdits = async () => {
    const keys = Object.keys(edits);
    if (keys.length === 0) return;

    const invalidKeys = keys.filter((key) => {
      const base = parseFloat(edits[key].base);
      return !base || base <= 0;
    });

    if (invalidKeys.length > 0) {
      toast.error("Please ensure all base pays are valid numbers greater than 0");
      return;
    }

    const toastId = toast.loading("Saving all edits...");
    try {
      for (const key of keys) {
        const e = edits[key];
        const base = parseFloat(e.base);
        const bonus = e.bonus === "" ? null : parseFloat(e.bonus);
        const row = salaries.find((r) => rowKey(r) === key);
        if (!row) continue;

        if (row.id != null) {
          await payrollApi.updateSalaryRecord(row.id, {
            baseMonthly: base,
            bonusMonthly: bonus,
          });
        } else {
          await payrollApi.createSalaryRecord(row.employee_id, {
            baseMonthly: base,
            bonusMonthly: bonus,
          });
        }
      }
      toast.success("All edits saved successfully", { id: toastId });
      setEdits({});
      invalidate();
    } catch {
      toast.error("Failed to save some edits", { id: toastId });
    }
  };

  const toggleStatus = (row) => {
    if (row.id == null) return;
    statusMutation.mutate({
      id: row.id,
      status: isActive(row.status) ? "Inactive" : "Active",
    });
  };

  const handleExportCsv = () => {
    const headers = ["Employee", "Employment type", "Status", "Base pay a month", "Bonus a month"];
    const lines = [
      headers.join(","),
      ...filtered.map((r) => {
        const name = `"${String(r.full_name || "").replace(/"/g, '""')}"`;
        const type = `"${String(r.employment_type || "").replace(/"/g, '""')}"`;
        const status = isActive(r.status) ? "Active" : "Inactive";
        const base = r.id != null && toNum(r.base_pay_monthly) > 0 ? toNum(r.base_pay_monthly) : "";
        const bonus = r.opt_bonus_monthly != null ? toNum(r.opt_bonus_monthly) : "";
        return [name, type, status, base, bonus].join(",");
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "payroll-salaries.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = [
    {
      key: "employee",
      label: "Employee",
      width: "w-[26%]",
      render: (_, row) => {
        const active = isActive(row.status);
        const shortName = formatDisplayName(row.full_name) || row.full_name;
        return (
          <div className="flex items-center gap-3">
            <UserAvatar
              src={row.avatar_url}
              name={shortName}
              size="sm"
              className="w-[30px] h-[30px]"
            />
            <div className="group relative min-w-0">
              <div
                className={`font-semibold truncate text-[13px] ${
                  active ? "text-ink" : "text-muted"
                }`}
              >
                {shortName}
              </div>
              {row.full_name !== shortName && (
                <div className="absolute left-0 bottom-full mb-1.5 hidden group-hover:block z-50 pointer-events-none">
                  <div className="px-2.5 py-1.5 bg-white text-ink text-xs font-medium rounded-lg shadow-lg border border-line whitespace-nowrap">
                    {row.full_name}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "employment_type",
      label: "Employment type",
      width: "w-[18%]",
      render: (_, row) => (
        <span className="text-[13px] text-ink-soft">
          {row.employment_type || "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      width: "w-[14%]",
      render: (_, row) => {
        const active = isActive(row.status);
        if (row.id == null) {
          return (
            <Badge tone={active ? "green" : "red"} size="md">
              {active ? "Active" : "Inactive"}
            </Badge>
          );
        }
        return (
          <button
            type="button"
            onClick={() => toggleStatus(row)}
            disabled={statusMutation.isPending}
            title={active ? "Click to mark Inactive" : "Click to mark Active"}
            className="disabled:opacity-50 cursor-pointer"
          >
            <Badge tone={active ? "green" : "red"} size="md">
              {active ? "Active" : "Inactive"}
            </Badge>
          </button>
        );
      },
    },
    {
      key: "base_pay",
      label: "Base pay a month",
      width: "w-[16%]",
      render: (_, row) => {
        const key = rowKey(row);
        const editing = edits[key] !== undefined;
        const unset = row.id == null || toNum(row.base_pay_monthly) <= 0;
        if (editing) {
          return (
            <div className="flex items-center gap-1.5">
              <span className="text-muted text-[13px]">₹</span>
              <input
                type="number"
                autoFocus
                value={edits[key].base}
                onChange={(e) =>
                  setEdits((p) => ({
                    ...p,
                    [key]: { ...p[key], base: e.target.value },
                  }))
                }
                onWheel={(e) => e.target.blur()}
                placeholder="Base pay"
                className="w-28 px-2.5 py-1 border border-brand rounded-lg text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          );
        }
        if (unset) {
          return (
            <Badge tone="amber" size="md">
              Not set
            </Badge>
          );
        }
        return (
          <span
            className="font-semibold text-[13px] text-ink cursor-pointer select-none"
            onDoubleClick={() => startEdit(row)}
            title="Double click to edit"
          >
            {fmtCurrencyWhole(toNum(row.base_pay_monthly))}
          </span>
        );
      },
    },
    {
      key: "bonus",
      label: "Bonus a month",
      width: "w-[14%]",
      render: (_, row) => {
        const key = rowKey(row);
        const editing = edits[key] !== undefined;
        if (editing) {
          return (
            <div className="flex items-center gap-1.5">
              <span className="text-muted text-[13px]">₹</span>
              <input
                type="number"
                value={edits[key].bonus}
                onChange={(e) =>
                  setEdits((p) => ({
                    ...p,
                    [key]: { ...p[key], bonus: e.target.value },
                  }))
                }
                onWheel={(e) => e.target.blur()}
                placeholder="0"
                className="w-24 px-2.5 py-1 border border-brand rounded-lg text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          );
        }
        const unset = row.id == null && row.opt_bonus_monthly == null;
        if (unset || row.opt_bonus_monthly == null) {
          return (
            <span
              className="text-[13px] text-muted cursor-pointer select-none"
              onDoubleClick={() => startEdit(row)}
              title="Double click to edit"
            >
              None
            </span>
          );
        }
        return (
          <span
            className="font-medium text-[13px] text-ink cursor-pointer select-none"
            onDoubleClick={() => startEdit(row)}
            title="Double click to edit"
          >
            {fmtCurrencyWhole(toNum(row.opt_bonus_monthly))}
          </span>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      width: "w-[12%]",
      render: (_, row) => {
        const key = rowKey(row);
        const editing = edits[key] !== undefined;
        const unset = row.id == null || toNum(row.base_pay_monthly) <= 0;
        if (editing) {
          return (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => saveEdit(row)}
                disabled={savingKey === key}
                className="px-2.5 py-1 bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-200/70 transition-colors disabled:opacity-50 text-[12px] font-semibold"
                title="Save"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => cancelEdit(row)}
                className="p-1 text-muted hover:text-ink rounded-lg hover:bg-surface-head"
                title="Cancel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        }
        if (unset) {
          return (
            <button
              type="button"
              onClick={() => startEdit(row)}
              className="inline-flex h-[30px] items-center gap-1.5 rounded-control-sm border border-brand-line bg-brand-soft/60 px-3 text-[12.5px] font-semibold text-brand-dark transition-colors hover:bg-brand-soft whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
              Add pay
            </button>
          );
        }
        return (
          <button
            type="button"
            onClick={() => startEdit(row)}
            className="inline-flex h-[30px] items-center gap-1.5 rounded-control-sm border border-line bg-white px-3 text-[12.5px] font-semibold text-ink transition-colors hover:bg-surface-head whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5 text-muted" strokeWidth={2} />
            Edit
          </button>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <KpiGrid>
        <KpiCard
          icon={Users}
          tone="brand"
          title="All people"
          loading={isLoading}
          value={totals.total}
          unit="people"
          sub="in payroll"
          onClick={() => {
            setStatusFilter("");
            setPayFilter("");
          }}
          visual={
            <KpiRows
              rows={[
                {
                  label: "Active",
                  value: totals.active,
                  tone: "green",
                  active: statusFilter === "Active",
                  onClick: () =>
                    setStatusFilter(statusFilter === "Active" ? "" : "Active"),
                },
                {
                  label: "Inactive",
                  value: totals.inactive,
                  tone: "red",
                  active: statusFilter === "Inactive",
                  onClick: () =>
                    setStatusFilter(
                      statusFilter === "Inactive" ? "" : "Inactive",
                    ),
                },
              ]}
            />
          }
          footer={
            <>
              <b className="text-emerald-700">{totals.activePct}%</b> are active
            </>
          }
        />

        <KpiCard
          icon={IndianRupee}
          tone="amber"
          title="Pay added"
          loading={isLoading}
          value={totals.added}
          unit={`of ${totals.active}`}
          sub="active people"
          onClick={() => setPayFilter("")}
          visual={
            <KpiTiles
              tiles={[
                {
                  icon: CheckCircle2,
                  value: totals.added,
                  label: "Added",
                  tone: "green",
                  active: payFilter === "added",
                  onClick: () =>
                    setPayFilter(payFilter === "added" ? "" : "added"),
                },
                {
                  icon: AlertCircle,
                  value: totals.missing,
                  label: "Missing",
                  tone: "amber",
                  active: payFilter === "missing",
                  onClick: () =>
                    setPayFilter(payFilter === "missing" ? "" : "missing"),
                },
              ]}
            />
          }
          footer={
            totals.missing > 0 ? (
              <>
                <b className="text-amber-700">{totals.missing}</b> people still
                need base pay
              </>
            ) : (
              <span className="font-semibold text-emerald-700">
                All active people have base pay
              </span>
            )
          }
        />

        <KpiCard
          icon={Wallet}
          tone="green"
          title="Monthly base pay"
          loading={isLoading}
          value={fmtCurrencyWhole(totals.totalBase)}
          sub={`for ${totals.added} of ${totals.active} people`}
          onClick={() => setSortBy("base-high")}
          visual={
            <KpiTiles
              minWidth={78}
              tiles={[
                {
                  icon: Gift,
                  value: fmtCurrencyWhole(totals.totalBonus),
                  label: "Bonus",
                  tone: "violet",
                },
              ]}
            />
          }
          footer="Before leave deductions"
        />
      </KpiGrid>

      {/* Toolbar */}
      <Toolbar
        right={
          <>
            <ExportButton
              variant="icon"
              size="md"
              title="Export CSV"
              onClick={handleExportCsv}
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

            {/* Sort Dropdown */}
            <div ref={sortRef} className="relative">
              <button
                type="button"
                onClick={() => setSortOpen((o) => !o)}
                className="inline-flex h-[37px] items-center gap-2 rounded-control border border-line bg-white px-3 text-[13px] font-medium text-ink hover:bg-surface-head transition-colors"
              >
                <ArrowUpDown className="w-4 h-4 text-muted" strokeWidth={2} />
                <span>
                  {SORT_OPTIONS.find((o) => o.value === sortBy)?.label ||
                    "Name A to Z"}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted transition-transform ${
                    sortOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {sortOpen && (
                <div
                  className={`absolute ${sortAlignClass} mt-1.5 z-40 w-52 bg-white rounded-xl shadow-lg border border-line py-1`}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setSortBy(opt.value);
                        setSortOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] text-ink hover:bg-surface-head transition-colors"
                    >
                      {opt.label}
                      {sortBy === opt.value && (
                        <Check className="w-4 h-4 text-brand" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        }
      >
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by name or type..."
          width="w-72"
          size="md"
        />

        {Object.keys(edits).length > 1 && (
          <button
            type="button"
            onClick={saveAllEdits}
            className="inline-flex h-[37px] items-center gap-1.5 rounded-control border border-brand-line bg-brand-soft px-3 text-[13px] font-semibold text-brand-dark hover:bg-brand-soft/80 transition-colors"
          >
            <Save className="w-3.5 h-3.5" /> Save All
          </button>
        )}
      </Toolbar>

      {/* Table */}
      <Table
        columns={columns}
        data={filtered}
        currentPage={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        loading={isLoading}
        emptyState={
          isError
            ? {
                title: "Failed to load salary records",
                description: "Please try refreshing the page.",
              }
            : {
                title: "No records found",
                description: "Try adjusting your search or filters.",
              }
        }
      />
    </div>
  );
};

export default PayTab;
