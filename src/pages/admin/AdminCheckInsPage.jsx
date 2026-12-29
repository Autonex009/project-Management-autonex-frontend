import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  Home,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Smile,
  Meh,
  Frown,
  Zap,
  RotateCcw,
  BarChart3,
  Users,
} from "lucide-react";
import ExportButton from "../../components/ui/ExportButton";
import { downloadExcelFile } from "../../utils/excelDownload";
import { checkinApi, subProjectApi } from "../../services/api";
import Table from "../../components/ui/Table";
import Button from "../../components/ui/Button";
import UserAvatar from "../../components/ui/UserAvatar";
import Badge from "../../components/ui/Badge";
import Tabs from "../../components/ui/Tabs";
import Toolbar from "../../components/ui/Toolbar";
import KpiCard, { KpiGrid, KpiRows, KpiTiles, KpiBars, KpiFaces } from "../../components/ui/KpiCard";
import CheckinFilterDropdown from "../../components/checkin/CheckinFilterDropdown";
import CompanySentimentsModal from "../../components/checkin/CompanySentimentsModal";
import SearchBar from "../../components/ui/SearchBar";
import HistoryMatrix from "../../components/checkin/HistoryMatrix";
import { formatDisplayName } from "../../utils/displayName";

const fmtTime = (v) =>
  v
    ? new Date(v)
        .toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
        .toLowerCase()
    : null;

const WorkModeCell = ({ mode }) => {
  if (!mode) return <span className="text-[13px] text-faint">None</span>;
  const isWfh = mode === "WFH";
  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-medium ${isWfh ? "text-brand-dark" : "text-ink"}`}>
      {isWfh ? (
        <Home className="h-3.5 w-3.5 text-brand shrink-0" strokeWidth={2} />
      ) : (
        <Building2 className="h-3.5 w-3.5 text-navy shrink-0" strokeWidth={2} />
      )}
      <span>{mode}</span>
    </span>
  );
};

const SentimentPill = ({ mood }) => {
  if (!mood) return <span className="text-[13px] text-faint">None</span>;
  const config = {
    great: { label: "Great", icon: Zap, tone: "green" },
    okay: { label: "Okay", icon: Smile, tone: "blue" },
    low: { label: "Low", icon: Meh, tone: "amber" },
    stressed: { label: "Stressed", icon: Frown, tone: "red" },
  };
  const item = config[mood.toLowerCase()] || { label: mood, icon: Meh, tone: "neutral" };
  return (
    <Badge tone={item.tone} icon={item.icon} size="md">
      {item.label}
    </Badge>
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
      width: "w-[22%]",
      render: (_, row) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar src={row.avatar_url} name={row.name} size="w-8 h-8 text-[12px]" />
          <div className="min-w-0 flex items-center gap-2">
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink leading-tight text-[13.5px]">
                {formatDisplayName(row.name)}
              </p>
              {row.designation && (
                <p className="truncate text-[12px] text-muted leading-tight mt-0.5">{row.designation}</p>
              )}
            </div>
            {!row.is_officially_allocated && row.checked_in && (
              <span title="Not officially allocated to this project" className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 shrink-0">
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
      width: "w-[21%]",
      render: (_, row) =>
        row.project_names?.length ? (
          <span className="block truncate text-[13px] text-ink">
            {row.project_names.join(", ")}
          </span>
        ) : (
          <span className="text-[13px] text-faint">None</span>
        ),
    },
    {
      key: "status",
      label: "Status",
      width: "w-[12%]",
      render: (_, row) => {
        if (row.is_on_leave) {
          return (
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#C46A00]">
              <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span>On leave</span>
            </span>
          );
        }
        return row.checked_in ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0B7D62]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>Checked in</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#C46A00]">
            <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
            <span>Not yet</span>
          </span>
        );
      },
    },
    {
      key: "mode",
      label: "Mode",
      width: "w-[8%]",
      render: (_, row) => <WorkModeCell mode={row.work_mode} />,
    },
    {
      key: "sentiment",
      label: "Sentiment",
      width: "w-[11%]",
      render: (_, row) => <SentimentPill mood={row.mood} />,
    },
    {
      key: "floor",
      label: "Floor",
      width: "w-[7%]",
      render: (_, row) =>
        row.office_floor ? (
          <span className="text-[13px] font-medium text-ink tabular-nums">{row.office_floor}</span>
        ) : (
          <span className="text-[13px] text-faint">None</span>
        ),
    },
    {
      key: "time",
      label: "Checked in",
      width: "w-[9%]",
      render: (_, row) => {
        const formatted = fmtTime(row.checked_in_at);
        return formatted ? (
          <span className="text-[13px] font-semibold text-ink tabular-nums">{formatted}</span>
        ) : (
          <span className="text-[13px] text-faint">None</span>
        );
      },
    },
    {
      key: "confirmed",
      label: "Confirmed by PM",
      width: "w-[10%]",
      render: (_, row) => {
        const confirmed = fmtTime(row.pm_confirmed_at);
        if (confirmed) {
          return (
            <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-brand tabular-nums">
              <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
              <span>{confirmed}</span>
            </span>
          );
        }
        return (
          <span className="text-[13px] text-faint">
            {row.checked_in ? "Pending" : "None"}
          </span>
        );
      },
    },
  ];

  const totalRoster = data?.kpi_total ?? 0;
  const approvedLeaveCount = data?.kpi_approved_leaves_count ?? 0;
  const pendingLeaveCount = data?.kpi_pending_leaves_count ?? 0;
  const totalOnLeave = approvedLeaveCount + pendingLeaveCount;
  const expectedCount = Math.max(0, totalRoster - totalOnLeave);
  const checkedInCount = data?.kpi_checked_in ?? 0;
  const pmPendingCount = Math.max(0, checkedInCount - (data?.kpi_confirmed ?? 0));
  const notYetCount = Math.max(0, expectedCount - checkedInCount);
  const checkedInPct = expectedCount > 0 ? Math.round((checkedInCount / expectedCount) * 100) : 0;

  const floorItems = [
    { label: "F17", value: data?.kpi_floor_17 ?? 0 },
    { label: "F15", value: data?.kpi_floor_15 ?? 0 },
    { label: "F9", value: data?.kpi_floor_9 ?? 0 },
    { label: "F7", value: data?.kpi_floor_7 ?? 0 },
  ];
  const busiestFloor = floorItems.reduce((best, cur) => (cur.value > (best?.value ?? 0) ? cur : best), null);

  const moodGreat = data?.kpi_mood_great ?? 0;
  const moodOkay = data?.kpi_mood_okay ?? 0;
  const moodLow = data?.kpi_mood_low ?? 0;
  const moodStressed = data?.kpi_mood_stressed ?? 0;
  const totalMood = moodGreat + moodOkay + moodLow + moodStressed;
  const positiveMoodPct = totalMood > 0 ? Math.round(((moodGreat + moodOkay) / totalMood) * 100) : 0;

  return (
    <div className="space-y-4">
      <Tabs
        items={[
          { key: "today", label: "Today's roster" },
          { key: "history", label: "Historical matrix" },
        ]}
        value={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === "today" ? (
        <>
          <KpiGrid>
            <KpiCard
              icon={Users}
              tone="brand"
              title="Active employees"
              value={totalRoster}
              unit="people"
              sub="on the roster"
              loading={isLoading && !data}
              onClick={clearAllFilters}
              visual={
                <KpiRows
                  rows={[
                    { label: "On leave", value: totalOnLeave, tone: "amber" },
                    { label: "Approved", value: approvedLeaveCount, tone: "green" },
                    { label: "Pending", value: pendingLeaveCount, tone: "neutral" },
                  ]}
                />
              }
              footer={
                <>
                  <b className="font-semibold text-ink">{expectedCount}</b> expected today
                </>
              }
            />

            <KpiCard
              icon={CheckCircle2}
              tone="green"
              title="Checked in today"
              value={checkedInCount}
              unit={`of ${expectedCount}`}
              sub="people expected"
              loading={isLoading && !data}
              onClick={() => applyStatusFilter("checked_in")}
              visual={
                <KpiTiles
                  tiles={[
                    {
                      icon: ShieldCheck,
                      value: pmPendingCount,
                      label: "PM pending",
                      tone: "amber",
                      onClick: () => applyPmConfirmationFilter("pending"),
                    },
                    {
                      icon: Clock,
                      value: data?.kpi_late ?? 0,
                      label: "Late",
                      tone: "red",
                      onClick: () => applyTimeFilter("after_11"),
                    },
                  ]}
                />
              }
              footer={
                <>
                  <b className="font-semibold text-emerald-700">{checkedInPct}%</b> checked in,{" "}
                  <b className="font-semibold text-ink">{notYetCount}</b> not yet
                </>
              }
            />

            <KpiCard
              icon={Building2}
              tone="amber"
              title="Office and lunch"
              value={data?.kpi_wfo ?? 0}
              unit="people"
              sub="in the office"
              loading={isLoading && !data}
              onClick={() => applyWorkModeFilter("WFO")}
              visual={<KpiBars tone="amber" items={floorItems} />}
              footer={
                busiestFloor && busiestFloor.value > 0 ? (
                  <>
                    <b className="font-semibold text-ink">{busiestFloor.label}</b> is the busiest floor
                  </>
                ) : (
                  "No floor check-ins yet"
                )
              }
            />

            <KpiCard
              icon={Smile}
              tone="red"
              title="Company sentiment"
              value={totalMood}
              sub="responses"
              loading={isLoading && !data}
              onClick={() => setIsSentimentModalOpen(true)}
              visual={
                <KpiFaces
                  items={[
                    { icon: Zap, value: moodGreat, label: "Great", tone: "green", onClick: () => applySentimentFilter("great") },
                    { icon: Smile, value: moodOkay, label: "Okay", tone: "blue", onClick: () => applySentimentFilter("okay") },
                    { icon: Meh, value: moodLow, label: "Low", tone: "amber", onClick: () => applySentimentFilter("low") },
                    { icon: Frown, value: moodStressed, label: "Stressed", tone: "red", onClick: () => applySentimentFilter("stressed") },
                  ]}
                />
              }
              footer={
                <>
                  <b className="font-semibold text-emerald-700">{positiveMoodPct}%</b> feel great or okay
                </>
              }
            />
          </KpiGrid>

          <Toolbar
            right={
              <>
                {hasActiveFilters && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={clearAllFilters}
                    className="h-[37px] rounded-control text-xs text-rose-600 hover:text-rose-700 border-rose-200 hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer px-2.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Clear
                  </Button>
                )}
                <ExportButton
                  variant="icon"
                  size="md"
                  onClick={handleExportExcel}
                  isExporting={isExporting}
                  disabled={isLoading || totalCount === 0}
                  title="Download filtered check-ins as Excel (.xlsx)"
                />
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
                  align="right"
                />
              </>
            }
          >
            <SearchBar
              value={search}
              onChange={(v) => { setSearch(v); setPage(1); }}
              placeholder="Search employees..."
              width="w-full sm:w-[250px]"
            />
            <button
              type="button"
              onClick={() => setIsSentimentModalOpen(true)}
              className="inline-flex h-[37px] items-center gap-2 rounded-control bg-brand px-3.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-brand-dark cursor-pointer whitespace-nowrap"
            >
              <BarChart3 className="h-4 w-4 shrink-0" strokeWidth={2} />
              <span>Sentiment Analysis</span>
            </button>
          </Toolbar>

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
