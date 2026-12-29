import React, { useState, useEffect, useMemo, useRef } from "react";
import { format, parseISO } from "date-fns";
import {
  Eye,
  CheckCircle2,
  Pencil,
  Calendar,
  Clock,
  Check,
  AlertCircle,
  ChevronDown,
} from "lucide-react";
import { payrollApi } from "../services/api";
import KpiCard, { KpiGrid, KpiTiles } from "../components/ui/KpiCard";
import Toolbar from "../components/ui/Toolbar";
import SearchBar from "../components/ui/SearchBar";
import ExportButton from "../components/ui/ExportButton";
import Badge from "../components/ui/Badge";
import IconTile from "../components/ui/IconTile";
import { Table } from "../components/ui/Table";
import Pagination from "../components/ui/Pagination";
import { useDynamicPopover } from "../hooks/useDynamicPopover";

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

const fmtMonthFull = (ym) => {
  if (!ym || !ym.includes("-")) return ym || "";
  const [y, m] = ym.split("-");
  const idx = parseInt(m, 10) - 1;
  return `${MONTHS_FULL[idx] || m} ${y}`;
};

const fmtMonthName = (ym) => {
  if (!ym || !ym.includes("-")) return ym || "";
  const [, m] = ym.split("-");
  const idx = parseInt(m, 10) - 1;
  return MONTHS_FULL[idx] || m;
};

const fmtMonthShort = (ym) => {
  if (!ym || !ym.includes("-")) return ym || "";
  const [, m] = ym.split("-");
  const idx = parseInt(m, 10) - 1;
  return MONTHS_SHORT[idx] || m;
};

const fmtYear = (ym) => {
  if (!ym || !ym.includes("-")) return "";
  return ym.split("-")[0];
};

const safeFormatDate = (iso, pattern) => {
  if (!iso) return null;
  try {
    return format(parseISO(iso), pattern);
  } catch {
    return null;
  }
};

const STATUS_OPTIONS = [
  { value: "", label: "All statuses" },
  { value: "finalized", label: "Finalized" },
  { value: "draft", label: "Draft" },
];

const PayrollHistoryTab = ({ onViewDetails }) => {
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [statusOpen, setStatusOpen] = useState(false);
  const statusRef = useRef(null);
  const statusAlignClass = useDynamicPopover(statusRef, statusOpen, 176);

  useEffect(() => {
    const handler = (e) => {
      if (statusRef.current && !statusRef.current.contains(e.target)) {
        setStatusOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const fetchRuns = async () => {
      try {
        setLoading(true);
        const data = await payrollApi.getRuns();
        setRuns(data.runs || []);
      } catch (err) {
        console.error("Failed to fetch payroll history:", err);
        setError("Could not load payroll history.");
      } finally {
        setLoading(false);
      }
    };

    fetchRuns();
  }, []);

  const handleDownload = (month) => {
    window.location.href = payrollApi.exportCsvUrl(month);
  };

  const handleExportAll = () => {
    const headers = ["Month", "Status", "Working days", "Finalized on"];
    const lines = [
      headers.join(","),
      ...filtered.map((r) =>
        [
          `"${fmtMonthFull(r.month)}"`,
          r.status === "finalized" ? "Finalized" : "Draft",
          `${r.working_days} days`,
          `"${r.finalized_at ? safeFormatDate(r.finalized_at, "d MMM yyyy") || r.finalized_at : "Not yet"}"`,
        ].join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "payroll-history.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = useMemo(() => {
    const sortedAsc = [...runs].sort((a, b) =>
      (a.month || "").localeCompare(b.month || ""),
    );
    const finalizedRuns = sortedAsc.filter((r) => r.status === "finalized");
    const draftRuns = sortedAsc.filter((r) => r.status !== "finalized");
    const draftsWithDate = draftRuns.filter((r) => Boolean(r.finalized_at));
    const draftsNoDate = draftRuns.filter((r) => !r.finalized_at);

    const lastFinalized = finalizedRuns.length
      ? finalizedRuns[finalizedRuns.length - 1]
      : null;
    const firstFinalized = finalizedRuns.length ? finalizedRuns[0] : null;

    let finalizedRangeText = "No finalized months yet";
    if (finalizedRuns.length === 1) {
      finalizedRangeText = `${fmtMonthName(firstFinalized.month)} is done`;
    } else if (finalizedRuns.length > 1) {
      finalizedRangeText = `${fmtMonthName(firstFinalized.month)} to ${fmtMonthName(lastFinalized.month)} are done`;
    }

    let draftRangeText = "No draft months";
    if (draftRuns.length === 1) {
      draftRangeText = fmtMonthName(draftRuns[0].month);
    } else if (draftRuns.length > 1) {
      draftRangeText = `${fmtMonthName(draftRuns[0].month)} to ${fmtMonthName(draftRuns[draftRuns.length - 1].month)}`;
    }

    const nextDraft = draftRuns[0] || null;

    return {
      totalCount: runs.length,
      finalizedCount: finalizedRuns.length,
      draftCount: draftRuns.length,
      draftsWithDate: draftsWithDate.length,
      draftsNoDate: draftsNoDate.length,
      timelineRuns: sortedAsc.slice(-7),
      finalizedRangeText,
      draftRangeText,
      lastFinalized,
      lastFinalizedMonthName: lastFinalized
        ? fmtMonthName(lastFinalized.month)
        : "—",
      lastFinalizedYear: lastFinalized ? fmtYear(lastFinalized.month) : "",
      lastFinalizedWorkingDays: lastFinalized
        ? lastFinalized.working_days
        : 0,
      lastFinalizedShortDate: lastFinalized?.finalized_at
        ? safeFormatDate(lastFinalized.finalized_at, "d MMM") || "—"
        : "—",
      nextDraftName: nextDraft ? fmtMonthName(nextDraft.month) : null,
    };
  }, [runs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return runs.filter((r) => {
      if (statusFilter === "finalized" && r.status !== "finalized") return false;
      if (statusFilter === "draft" && r.status === "finalized") return false;
      if (q) {
        const label = fmtMonthFull(r.month).toLowerCase();
        const raw = (r.month || "").toLowerCase();
        if (!label.includes(q) && !raw.includes(q)) return false;
      }
      return true;
    });
  }, [runs, search, statusFilter]);

  const PAGE_SIZE = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  const columns = [
    {
      key: "month",
      label: "Month",
      width: "w-[24%]",
      render: (_, run) => (
        <div className="flex items-center gap-3">
          <IconTile icon={Calendar} tone="brand" soft size="sm" />
          <span className="font-semibold text-[13px] text-ink">
            {fmtMonthFull(run.month)}
          </span>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      width: "w-[18%]",
      render: (_, run) =>
        run.status === "finalized" ? (
          <Badge tone="green" icon={Check} size="md">
            Finalized
          </Badge>
        ) : (
          <Badge tone="amber" icon={Pencil} size="md">
            Draft
          </Badge>
        ),
    },
    {
      key: "working_days",
      label: "Working days",
      width: "w-[18%]",
      render: (_, run) => (
        <span className="text-[13px] text-ink-soft">
          {run.working_days} days
        </span>
      ),
    },
    {
      key: "finalized_at",
      label: "Finalized on",
      width: "w-[24%]",
      render: (_, run) => {
        if (!run.finalized_at) {
          return <span className="text-[13px] text-muted">Not yet</span>;
        }
        const dateText =
          safeFormatDate(run.finalized_at, "d MMM yyyy") || run.finalized_at;
        const isDraftWithDate = run.status !== "finalized";
        return (
          <div>
            <div className="text-[13px] font-medium text-ink">{dateText}</div>
            {isDraftWithDate && (
              <div className="flex items-center gap-1 text-[11.5px] text-amber-700 font-medium mt-0.5">
                <AlertCircle className="w-3 h-3 shrink-0" />
                Status still says draft
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "actions",
      label: "Actions",
      width: "w-[16%]",
      render: (_, run) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(run.month)}
            title="View Details"
            className="inline-flex h-[30px] items-center gap-1.5 rounded-control-sm border border-line bg-white px-3 text-[12.5px] font-semibold text-ink hover:bg-surface-head transition-colors"
          >
            <Eye className="w-3.5 h-3.5 text-brand" />
            View
          </button>
          <ExportButton
            variant="icon"
            size="sm"
            title="Download CSV"
            onClick={() => handleDownload(run.month)}
            className="!h-[30px] !w-[30px] !rounded-control-sm"
          />
        </div>
      ),
    },
  ];

  if (error) {
    return (
      <div className="p-4 text-red-600 bg-red-50 rounded-2xl border border-red-200 text-sm">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <KpiGrid>
        <KpiCard
          icon={CheckCircle2}
          tone="green"
          title="Finalized"
          loading={loading}
          value={stats.finalizedCount}
          unit={`of ${stats.totalCount}`}
          sub="months"
          onClick={() => setStatusFilter("")}
          visual={
            stats.timelineRuns.length > 0 ? (
              <div className="flex items-end gap-1.5 shrink-0">
                {stats.timelineRuns.map((r) => {
                  const isFin = r.status === "finalized";
                  return (
                    <div
                      key={r.id || r.month}
                      className="flex flex-col items-center gap-1"
                    >
                      <span
                        className={`grid h-[22px] w-[22px] place-items-center rounded-[6px] ${
                          isFin
                            ? "bg-[#0B7D62] text-white"
                            : "bg-amber-100 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {isFin ? (
                          <Check className="w-3 h-3" strokeWidth={3} />
                        ) : (
                          <Pencil className="w-2.5 h-2.5" strokeWidth={2.5} />
                        )}
                      </span>
                      <span className="text-[10.5px] text-muted leading-none">
                        {fmtMonthShort(r.month)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : null
          }
          footer={stats.finalizedRangeText}
        />

        <KpiCard
          icon={Pencil}
          tone="amber"
          title="Still a draft"
          loading={loading}
          value={stats.draftCount}
          unit="months"
          sub={stats.draftRangeText}
          onClick={() =>
            setStatusFilter(statusFilter === "draft" ? "" : "draft")
          }
          visual={
            <KpiTiles
              tiles={[
                {
                  icon: Calendar,
                  value: stats.draftsWithDate,
                  label: "Has a date",
                  tone: "amber",
                },
                {
                  icon: Clock,
                  value: stats.draftsNoDate,
                  label: "No date",
                  tone: "neutral",
                },
              ]}
            />
          }
          footer={
            <>
              <b className="text-amber-700">{stats.draftsWithDate}</b> drafts
              already have a finalized date
            </>
          }
        />

        <KpiCard
          icon={Calendar}
          tone="brand"
          title="Last finalized"
          loading={loading}
          value={stats.lastFinalizedMonthName}
          unit={stats.lastFinalizedYear}
          sub={
            stats.lastFinalized
              ? `${stats.lastFinalizedWorkingDays} working days`
              : "No finalized runs"
          }
          onClick={() =>
            stats.lastFinalized && onViewDetails(stats.lastFinalized.month)
          }
          visual={
            stats.lastFinalized ? (
              <div className="rounded-[10px] border border-brand-line bg-brand-soft px-3 py-1.5 text-center shrink-0">
                <Check
                  className="w-3.5 h-3.5 text-brand mx-auto mb-0.5"
                  strokeWidth={2.5}
                />
                <div className="text-[15px] font-bold text-brand-dark leading-tight">
                  {stats.lastFinalizedShortDate}
                </div>
                <div className="text-[10.5px] text-muted mt-0.5">
                  Finalized on
                </div>
              </div>
            ) : null
          }
          footer={
            stats.nextDraftName
              ? `Next in line is ${stats.nextDraftName}`
              : "All caught up"
          }
        />
      </KpiGrid>

      {/* Toolbar */}
      <Toolbar
        right={
          <>
            <ExportButton
              variant="icon"
              size="md"
              title="Export history CSV"
              onClick={handleExportAll}
            />

            {/* Status Filter Dropdown */}
            <div ref={statusRef} className="relative">
              <button
                type="button"
                onClick={() => setStatusOpen((o) => !o)}
                className="inline-flex h-[37px] items-center gap-2 rounded-control border border-line bg-white px-3 text-[13px] font-medium text-ink hover:bg-surface-head transition-colors"
              >
                <Check className="w-4 h-4 text-muted" strokeWidth={2} />
                <span>
                  {STATUS_OPTIONS.find((o) => o.value === statusFilter)?.label ||
                    "All statuses"}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted transition-transform ${
                    statusOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {statusOpen && (
                <div
                  className={`absolute ${statusAlignClass} mt-1.5 z-40 w-44 bg-white rounded-xl shadow-lg border border-line py-1`}
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setStatusFilter(opt.value);
                        setPage(1);
                        setStatusOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] text-ink hover:bg-surface-head transition-colors"
                    >
                      {opt.label}
                      {statusFilter === opt.value && (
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
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search months..."
          width="w-72"
          size="md"
        />
      </Toolbar>

      {/* Table */}
      <Table
        columns={columns}
        data={filtered}
        currentPage={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        loading={loading}
        emptyState={{
          title: "No payroll history found",
          description: search
            ? "Try adjusting your search query."
            : "No payroll runs have been created yet.",
        }}
        footer={
          totalPages <= 1 && filtered.length > 0 ? (
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={filtered.length}
              onChange={setPage}
            />
          ) : null
        }
      />
    </div>
  );
};

export default PayrollHistoryTab;
