import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  Home,
  CheckCircle2,
  CircleDashed,
  ShieldCheck,
  AlertTriangle,
  Smile,
  Meh,
  Frown,
  Zap,
  RotateCcw,
  BarChart3,
} from "lucide-react";
import ExportButton from "../../components/ui/ExportButton";
import { downloadExcelFile } from "../../utils/excelDownload";
import { checkinApi, subProjectApi } from "../../services/api";
import Table from "../../components/ui/Table";
import Button from "../../components/ui/Button";
import UserAvatar from "../../components/ui/UserAvatar";
import CheckinFilterDropdown from "../../components/checkin/CheckinFilterDropdown";
import CompanySentimentsModal from "../../components/checkin/CompanySentimentsModal";
import StatCard from "../../components/dashboard/StatCard";
import SearchBar from "../../components/ui/SearchBar";
import HistoryMatrix from "../../components/checkin/HistoryMatrix";
import MetricDots from "../../components/ui/MetricDots";
import { formatDisplayName } from "../../utils/displayName";

const fmtTime = (v) =>
  v
    ? new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    : "—";

const WorkModePill = ({ mode }) =>
  mode ? (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${mode === "WFH" ? "bg-sky-50 text-sky-700" : "bg-indigo-50 text-indigo-700"}`}
    >
      {mode === "WFH" ? <Home className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
      {mode}
    </span>
  ) : (
    <span className="text-xs text-slate-400">—</span>
  );

const SentimentPill = ({ mood }) => {
  if (!mood) return <span className="text-xs text-slate-400">—</span>;
  const config = {
    great: { label: "Great", icon: Zap, bg: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    okay: { label: "Okay", icon: Smile, bg: "bg-sky-50 text-sky-700 border-sky-200" },
    low: { label: "Low", icon: Meh, bg: "bg-amber-50 text-amber-700 border-amber-200" },
    stressed: { label: "Stressed", icon: Frown, bg: "bg-rose-50 text-rose-700 border-rose-200" },
  };
  const item = config[mood.toLowerCase()] || { label: mood, icon: Meh, bg: "bg-slate-50 text-slate-700 border-slate-200" };
  const Icon = item.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-xs font-medium ${item.bg}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{item.label}</span>
    </span>
  );
};

const AdminCheckInsPage = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [projectIds, setProjectIds] = useState([]);
  const [statusFilters, setStatusFilters] = useState([]);
  const [pmConfirmationFilters, setPmConfirmationFilters] = useState([]);
  const [timeFilters, setTimeFilters] = useState([]);
  const [customTimeFrom, setCustomTimeFrom] = useState("");
  const [customTimeTo, setCustomTimeTo] = useState("");
  const [workModeFilters, setWorkModeFilters] = useState([]);
  const [officeFloorFilters, setOfficeFloorFilters] = useState([]);
  const [sentimentFilters, setSentimentFilters] = useState([]);
  const [activeTab, setActiveTab] = useState("today");
  const [isSentimentModalOpen, setIsSentimentModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const limit = 10;

  const { data, isLoading, isError } = useQuery({
    queryKey: [
      "checkins-admin-today",
      page,
      search,
      projectIds,
      statusFilters,
      pmConfirmationFilters,
      timeFilters,
      customTimeFrom,        // ← NEW
      customTimeTo,          // ← NEW
      workModeFilters,
      officeFloorFilters,
      sentimentFilters,
    ],
    queryFn: () =>
      checkinApi.getAdminPaginated({
        page,
        limit,
        search,
        project_id: projectIds.join(",") || undefined,
        status: statusFilters.join(","),
        pm_confirmation: pmConfirmationFilters.join(","),
        time_filter: timeFilters.join(","),
        time_from: timeFilters.includes("custom") ? customTimeFrom || undefined : undefined,
        time_to: timeFilters.includes("custom") ? customTimeTo || undefined : undefined,
        work_mode: workModeFilters.join(","),
        office_floor: officeFloorFilters.join(","),
        sentiment: sentimentFilters.join(","),
      }),
    staleTime: 60 * 1000,
  });

  const { data: projectsData } = useQuery({
    queryKey: ["all-sub-projects"],
    queryFn: () => subProjectApi.getAll(),
    staleTime: 5 * 60 * 1000,
  });
  const projectsList = Array.isArray(projectsData) ? projectsData : (projectsData?.items || []);

  const items = data?.items || [];
  const totalCount = data?.total || 0;

  const handleExportExcel = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const params = {
        search: search || undefined,
        project_id: projectIds.join(",") || undefined,
        status: statusFilters.join(",") || undefined,
        pm_confirmation: pmConfirmationFilters.join(",") || undefined,
        time_filter: timeFilters.join(",") || undefined,
        time_from: timeFilters.includes("custom") ? customTimeFrom || undefined : undefined,
        time_to: timeFilters.includes("custom") ? customTimeTo || undefined : undefined,
        work_mode: workModeFilters.join(",") || undefined,
        office_floor: officeFloorFilters.join(",") || undefined,
        sentiment: sentimentFilters.join(",") || undefined,
      };
      const todayStr = new Date().toISOString().slice(0, 10);
      await downloadExcelFile(
        () => checkinApi.exportAdminExcel(params),
        `checkins_${todayStr}.xlsx`,
      );
    } finally {
      setIsExporting(false);
    }
  };
  const applySentimentFilter = (val) => {
    setSentimentFilters((prev) => (prev.includes(val) ? [] : [val]));
    setPage(1);
  };
  const applyWorkModeFilter = (val) => {
    setWorkModeFilters((prev) => (prev.includes(val) ? [] : [val]));
    setPage(1);
  };
  const applyFloorFilter = (val) => {
    setOfficeFloorFilters((prev) => (prev.includes(val) ? [] : [val]));
    setPage(1);
  };
  const applyStatusFilter = (val) => {
    setStatusFilters((prev) => (prev.includes(val) ? [] : [val]));
    setPage(1);
  };
  const applyPmConfirmationFilter = (val) => {
    setPmConfirmationFilters((prev) => (prev.includes(val) ? [] : [val]));
    setPage(1);
  };
  const applyTimeFilter = (val) => {
    setTimeFilters((prev) => (prev.includes(val) ? [] : [val]));
    setPage(1);
  };

  const hasActiveFilters =
    projectIds.length > 0 ||
    statusFilters.length > 0 ||
    pmConfirmationFilters.length > 0 ||
    timeFilters.length > 0 ||
    workModeFilters.length > 0 ||
    officeFloorFilters.length > 0 ||
    sentimentFilters.length > 0 ||
    search.trim() !== "" ||
    (timeFilters.includes("custom") && (customTimeFrom || customTimeTo));

  const clearAllFilters = () => {
    setProjectIds([]);
    setStatusFilters([]);
    setPmConfirmationFilters([]);
    setTimeFilters([]);
    setCustomTimeFrom("");
    setCustomTimeTo("");
    setWorkModeFilters([]);
    setOfficeFloorFilters([]);
    setSentimentFilters([]);
    setSearch("");
    setPage(1);
  };

  const columns = [
    {
      key: "employee",
      label: "Employee",
      width: "w-[24%]",
      render: (_, row) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar src={row.avatar_url} name={row.name} size="w-8 h-8 text-[13px]" />
          <div className="min-w-0 flex items-center gap-2">
            <div>
              <p className="truncate font-medium text-slate-800 leading-tight">
                {formatDisplayName(row.name)}
              </p>
              {row.designation && (
                <p className="truncate text-xs text-slate-400 leading-tight mt-0.5">{row.designation}</p>
              )}
            </div>
            {!row.is_officially_allocated && row.checked_in && (
              <span title="Not officially allocated to this project" className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                <AlertTriangle className="w-3 h-3" /> Unallocated
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "projects",
      label: "Projects",
      width: "w-[20%]",
      render: (_, row) => (
        <span className="block truncate text-slate-600">
          {row.project_names.join(", ") || "—"}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      width: "w-[12%]",
      render: (_, row) => {
        if (row.is_on_leave) {
          return (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
              <CircleDashed className="h-3 w-3" /> On Leave
            </span>
          );
        }
        return row.checked_in ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3 w-3" /> Checked in
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
            <CircleDashed className="h-3 w-3" /> Not yet
          </span>
        );
      },
    },
    {
      key: "mode",
      label: "Mode",
      width: "w-[8%]",
      render: (_, row) => <WorkModePill mode={row.work_mode} />,
    },
    {
      key: "sentiment",
      label: "Sentiment",
      width: "w-[12%]",
      render: (_, row) => <SentimentPill mood={row.mood} />,
    },
    {
      key: "floor",
      label: "Floor",
      width: "w-[8%]",
      render: (_, row) => (
        <span className="text-slate-600 font-medium">{row.office_floor || "—"}</span>
      ),
    },
    {
      key: "time",
      label: "Checked in",
      width: "w-[10%]",
      render: (_, row) => (
        <span className="text-slate-500">{fmtTime(row.checked_in_at)}</span>
      ),
    },
    {
      key: "confirmed",
      label: "Confirmed by PM",
      align: "right",
      width: "w-[12%]",
      render: (_, row) =>
        row.pm_confirmed_at ? (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600">
            <ShieldCheck className="h-3.5 w-3.5" /> {fmtTime(row.pm_confirmed_at)}
          </span>
        ) : (
          <span className="text-xs text-slate-300">—</span>
        ),
    },
  ];

  const approvedLeaveCount = data?.kpi_approved_leaves_count ?? 0;
  const pendingLeaveCount = data?.kpi_pending_leaves_count ?? 0;
  const totalOnLeave = approvedLeaveCount + pendingLeaveCount;

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex border-b border-slate-200 -mt-0.5">
        <button
          className={`px-4 py-1.5 font-medium text-sm border-b-2 ${activeTab === 'today' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
          onClick={() => setActiveTab('today')}
        >
          Today's Roster
        </button>
        <button
          className={`px-4 py-1.5 font-medium text-sm border-b-2 ${activeTab === 'history' ? 'border-indigo-500 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
          onClick={() => setActiveTab('history')}
        >
          Historical Matrix
        </button>
      </div>

      {activeTab === 'today' ? (
        <>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <CheckinFilterDropdown
                projectIds={projectIds}
                setProjectIds={(v) => { setProjectIds(v); setPage(1); }}
                projectsList={projectsList}
                statusFilters={statusFilters}
                setStatusFilters={(v) => { setStatusFilters(v); setPage(1); }}
                pmConfirmationFilters={pmConfirmationFilters}
                setPmConfirmationFilters={(v) => { setPmConfirmationFilters(v); setPage(1); }}
                timeFilters={timeFilters}
                setTimeFilters={(v) => { setTimeFilters(v); setPage(1); }}
                customTimeFrom={customTimeFrom}          
                setCustomTimeFrom={setCustomTimeFrom}    
                customTimeTo={customTimeTo}             
                setCustomTimeTo={setCustomTimeTo}       
                workModeFilters={workModeFilters}
                setWorkModeFilters={(v) => { setWorkModeFilters(v); setPage(1); }}
                officeFloorFilters={officeFloorFilters}
                setOfficeFloorFilters={(v) => { setOfficeFloorFilters(v); setPage(1); }}
                sentimentFilters={sentimentFilters}
                setSentimentFilters={(v) => { setSentimentFilters(v); setPage(1); }}
                onClearAll={clearAllFilters}
              />

              <ExportButton
                size="md"
                onClick={handleExportExcel}
                isExporting={isExporting}
                disabled={isLoading || totalCount === 0}
                title="Download filtered check-ins as Excel (.xlsx)"
                className="h-[38px]"
              />

              {hasActiveFilters && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={clearAllFilters}
                  className="text-xs text-rose-600 hover:text-rose-700 border-rose-200 hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer h-[38px] px-2.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Clear Filters
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <SearchBar
                value={search}
                onChange={(v) => { setSearch(v); setPage(1); }}
                placeholder="Search by employee name..."
                className="w-full sm:w-64"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsSentimentModalOpen(true)}
                className="text-xs text-indigo-700 bg-indigo-50/70 hover:bg-indigo-100 border-indigo-200 flex items-center gap-1.5 cursor-pointer h-[38px] px-3 font-semibold shrink-0"
              >
                <BarChart3 className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>View Sentiments Analysis</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <StatCard
              title="Active Employees"
              value={data?.kpi_total ?? 0}
              icon={Building2}
              tone="indigo"
              hint={
                <MetricDots
                  items={[
                    {
                      label: "On Leave",
                      value: totalOnLeave,
                      dot: "bg-amber-500",
                      tone: "text-amber-600",
                    },
                    {
                      label: "Approved",
                      value: approvedLeaveCount,
                      dot: "bg-emerald-500",
                      tone: "text-emerald-600",
                    },
                    {
                      label: "Pending",
                      value: pendingLeaveCount,
                      dot: "bg-amber-400",
                      tone: "text-amber-600",
                    },
                  ]}
                />
              }
              breakdown={[
                {
                  title: "Leave Summary",
                  rows: [
                    { label: "Approved Leaves", value: approvedLeaveCount },
                    { label: "Pending Leaves", value: pendingLeaveCount },
                  ]
                },
                ...((data?.kpi_approved_leaves_names || []).length > 0 ? [{
                  title: `Approved (${data.kpi_approved_leaves_names.length})`,
                  rows: data.kpi_approved_leaves_names.map(name => ({ label: formatDisplayName(name) }))
                }] : []),
                ...((data?.kpi_pending_leaves_names || []).length > 0 ? [{
                  title: `Pending Approval (${data.kpi_pending_leaves_names.length})`,
                  rows: data.kpi_pending_leaves_names.map(name => ({ label: formatDisplayName(name) }))
                }] : [])
              ]}
            />

            <StatCard
              title="Checked In Today"
              value={data?.kpi_checked_in ?? 0}
              icon={CheckCircle2}
              tone="emerald"
              hint={
                <MetricDots
                  items={[
                    {
                      label: "Pending PM",
                      value: Math.max(0, (data?.kpi_checked_in ?? 0) - (data?.kpi_confirmed ?? 0)),
                      dot: "bg-amber-500",
                      tone: "text-amber-600",
                      onClick: () => applyPmConfirmationFilter("pending"),
                    },
                    {
                      label: "Late",
                      value: data?.kpi_late ?? 0,
                      dot: "bg-rose-500",
                      tone: "text-rose-600",
                      onClick: () => applyTimeFilter("after_11"),
                    },
                  ]}
                />
              }
              breakdown={[
                {
                  title: "Work Mode",
                  rows: [
                    { label: "WFO", value: data?.kpi_wfo ?? 0, onClick: () => applyWorkModeFilter("WFO") },
                    { label: "WFH", value: data?.kpi_wfh ?? 0, onClick: () => applyWorkModeFilter("WFH") },
                  ]
                },
                {
                  title: "PM Confirmation",
                  rows: [
                    { label: "Confirmed by PM", value: data?.kpi_confirmed ?? 0, onClick: () => applyPmConfirmationFilter("confirmed") },
                    { label: "Pending Confirmation", value: Math.max(0, (data?.kpi_checked_in ?? 0) - (data?.kpi_confirmed ?? 0)), onClick: () => applyPmConfirmationFilter("pending") },
                  ]
                },
                {
                  title: "Timing",
                  rows: [
                    { label: "Late (After 11 AM)", value: data?.kpi_late ?? 0, onClick: () => applyTimeFilter("after_11") },
                  ]
                }
              ]}
            />

            <StatCard
              title="Office & Lunch"
              value={data?.kpi_wfo ?? 0}
              icon={Building2}
              tone="amber"
              hint={
                <MetricDots
                  items={[
                    {
                      label: "F7",
                      value: data?.kpi_floor_7 ?? 0,
                      dot: "bg-indigo-400",
                      tone: "text-indigo-700",
                      onClick: () => applyFloorFilter("7"),
                    },
                    {
                      label: "F9",
                      value: data?.kpi_floor_9 ?? 0,
                      dot: "bg-indigo-500",
                      tone: "text-indigo-700",
                      onClick: () => applyFloorFilter("9"),
                    },
                    {
                      label: "F15",
                      value: data?.kpi_floor_15 ?? 0,
                      dot: "bg-indigo-500",
                      tone: "text-indigo-700",
                      onClick: () => applyFloorFilter("15"),
                    },
                    {
                      label: "F17",
                      value: data?.kpi_floor_17 ?? 0,
                      dot: "bg-indigo-600",
                      tone: "text-indigo-700",
                      onClick: () => applyFloorFilter("17"),
                    },
                  ]}
                />
              }
              breakdown={[
                {
                  title: "Floors",
                  rows: [
                    { label: "Floor 7", value: data?.kpi_floor_7 ?? 0, onClick: () => applyFloorFilter("7") },
                    { label: "Floor 9", value: data?.kpi_floor_9 ?? 0, onClick: () => applyFloorFilter("9") },
                    { label: "Floor 15", value: data?.kpi_floor_15 ?? 0, onClick: () => applyFloorFilter("15") },
                    { label: "Floor 17", value: data?.kpi_floor_17 ?? 0, onClick: () => applyFloorFilter("17") },
                  ]
                },
                {
                  title: "Lunch Prefs",
                  rows: [
                    { label: "Canteen", value: data?.kpi_canteen ?? 0, onClick: () => applyWorkModeFilter("WFO") },
                    { label: "None", value: data?.kpi_lunch_none ?? 0, onClick: () => applyWorkModeFilter("WFO") },
                  ]
                }
              ]}
            />

            <StatCard
              title="Company Sentiments"
              value={(data?.kpi_mood_great ?? 0) + (data?.kpi_mood_okay ?? 0) + (data?.kpi_mood_low ?? 0) + (data?.kpi_mood_stressed ?? 0)}
              icon={Smile}
              tone="rose"
              hint={
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] w-full">
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      applySentimentFilter("great");
                    }}
                    className={`inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-md font-semibold border border-emerald-100/80 cursor-pointer transition-all hover:scale-105 active:scale-95 select-none ${sentimentFilters.includes("great") ? "ring-2 ring-emerald-500 bg-emerald-100 font-bold" : ""}`}
                    title="Filter by Great sentiment"
                  >
                    <Zap className="w-3 h-3 text-emerald-600" /> <span className="tabular-nums">{data?.kpi_mood_great ?? 0}</span>
                  </span>
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      applySentimentFilter("okay");
                    }}
                    className={`inline-flex items-center gap-1 bg-sky-50 hover:bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded-md font-semibold border border-sky-100/80 cursor-pointer transition-all hover:scale-105 active:scale-95 select-none ${sentimentFilters.includes("okay") ? "ring-2 ring-sky-500 bg-sky-100 font-bold" : ""}`}
                    title="Filter by Okay sentiment"
                  >
                    <Smile className="w-3 h-3 text-sky-600" /> <span className="tabular-nums">{data?.kpi_mood_okay ?? 0}</span>
                  </span>
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      applySentimentFilter("low");
                    }}
                    className={`inline-flex items-center gap-1 bg-amber-50 hover:bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-md font-semibold border border-amber-100/80 cursor-pointer transition-all hover:scale-105 active:scale-95 select-none ${sentimentFilters.includes("low") ? "ring-2 ring-amber-500 bg-amber-100 font-bold" : ""}`}
                    title="Filter by Low sentiment"
                  >
                    <Meh className="w-3 h-3 text-amber-600" /> <span className="tabular-nums">{data?.kpi_mood_low ?? 0}</span>
                  </span>
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      applySentimentFilter("stressed");
                    }}
                    className={`inline-flex items-center gap-1 bg-rose-50 hover:bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded-md font-semibold border border-rose-100/80 cursor-pointer transition-all hover:scale-105 active:scale-95 select-none ${sentimentFilters.includes("stressed") ? "ring-2 ring-rose-500 bg-rose-100 font-bold" : ""}`}
                    title="Filter by Stressed sentiment"
                  >
                    <Frown className="w-3 h-3 text-rose-600" /> <span className="tabular-nums">{data?.kpi_mood_stressed ?? 0}</span>
                  </span>
                </div>
              }
              breakdown={[
                { label: "Great", value: data?.kpi_mood_great ?? 0, onClick: () => applySentimentFilter("great") },
                { label: "Okay", value: data?.kpi_mood_okay ?? 0, onClick: () => applySentimentFilter("okay") },
                { label: "Low energy", value: data?.kpi_mood_low ?? 0, onClick: () => applySentimentFilter("low") },
                { label: "Stressed", value: data?.kpi_mood_stressed ?? 0, onClick: () => applySentimentFilter("stressed") },
              ]}
            />
          </div>

          {isError ? (
            <div className="rounded-3xl border border-dashed border-red-200 bg-red-50/40 p-12 text-center shadow-sm">
              <h2 className="text-lg font-semibold text-red-700">Couldn't load company check-ins</h2>
              <p className="mt-2 text-sm text-red-500">Something went wrong. Try refreshing the page.</p>
            </div>
          ) : (
            <Table
              variant="untitled"
              columns={columns}
              data={items}
              loading={isLoading}
              skeletonRows={10}
              pageSize={limit}
              currentPage={page}
              totalItems={totalCount}
              onPageChange={setPage}
              cellPadding="px-4 py-2"
              rowHeight="h-[50px]"
              emptyState={{
                title: "No employees found",
                description: "No one matches your search criteria.",
              }}
            />
          )}

          {/* Company Sentiments Analytics Modal */}
          <CompanySentimentsModal
            isOpen={isSentimentModalOpen}
            onClose={() => setIsSentimentModalOpen(false)}
          />
        </>
      ) : (
        <HistoryMatrix role="admin" />
      )}
    </div>
  );
};

export default AdminCheckInsPage;
