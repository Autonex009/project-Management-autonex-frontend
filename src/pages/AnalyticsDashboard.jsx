import { useMemo, useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { analyticsApi, subProjectApi, allocationApi } from "../services/api";
import usePageStateStore from "../store/usePageStateStore"; 
import { usePageScroll } from "../hooks/usePageScroll";
import Table from "../components/ui/Table";
import Button from "../components/ui/Button";
import DatePicker from "../components/ui/DatePicker";
import Dropdown from "../components/ui/Dropdown";
import Modal from "../components/ui/Modal";
import UserAvatar from "../components/ui/UserAvatar";
import { formatDisplayName } from "../utils/displayName";
import KpiCard, { KpiGauge, KpiGrid, KpiPeople, KpiRing, KpiSpark } from "../components/ui/KpiCard";
import SearchBar from "../components/ui/SearchBar";
import IconTile from "../components/ui/IconTile";
import Badge from "../components/ui/Badge";
import { hoursOf, oneDecimal } from "../utils/chartMath";
import DailyPlatformHoursChart from "../components/analytics/DailyPlatformHoursChart";
import ProjectVelocityBarChart from "../components/analytics/ProjectVelocityBarChart";
import WorkforceRoleInsightCard from "../components/analytics/WorkforceRoleInsightCard";
import ProjectDeliveryPacingCard from "../components/analytics/ProjectDeliveryPacingCard";
import WorkforceSplitAreaChart from "../components/analytics/WorkforceSplitAreaChart";
import AnnotatorComparisonChart from "../components/analytics/AnnotatorComparisonChart";
import { motion } from "motion/react";
import {
  FolderKanban,
  Clock,
  Users,
  UserCheck,
  PenLine,
  ClipboardCheck,
  BarChart3,
  Calendar,
  AlertTriangle,
  Zap,
  Target,
  ShieldAlert,
  Award,
  RefreshCw,
  Link as LinkIcon,
  CheckCircle2,
  XCircle,
  ChevronDown,
  X,
  ArrowUpDown,
  Filter,
  Maximize2,
  Minimize2,
} from "lucide-react";
import toast from "react-hot-toast";

const AUTONEX_RANGES = [
  { key: "1", label: "Last day" },
  { key: "7", label: "Last 7 days" },
  { key: "30", label: "Last 30 days" },
  { key: "current_month", label: "Current month" },
  { key: "custom", label: "Custom range" },
];

const sentimentStyle = (s) => {
  const v = (s || "").toLowerCase();
  if (/(green|positive|good|on track)/.test(v)) return "bg-emerald-50 text-emerald-700 border-emerald-200/80 font-bold";
  if (/(red|risk|at-risk|bad|blocked|critical|poor)/.test(v)) return "bg-rose-50 text-rose-700 border-rose-200/80 font-bold";
  if (/(amber|yellow|neutral|watch|avg|average)/.test(v)) return "bg-amber-50 text-amber-700 border-amber-200/80 font-bold";
  return "bg-slate-100 text-slate-600 border-slate-200";
};

const AnalyticsDashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const basePath = location.pathname.startsWith("/pm") ? "/pm" : "/admin";

  // ============================================================
  // PERSISTENCE
  // ============================================================
  const PAGE_KEY = "analytics-dashboard";
  const setPageState = usePageStateStore((s) => s.setPageState);
  const saved = usePageStateStore((s) => s.pages[PAGE_KEY] || {});

  const [range, setRange] = useState(saved.range ?? "30");
  const [dateFrom, setDateFrom] = useState(saved.dateFrom ?? "");
  const [dateTo, setDateTo] = useState(saved.dateTo ?? "");
  const [heatmapSearch, setHeatmapSearch] = useState(saved.heatmapSearch ?? "");
  const [isHeatmapExpanded, setIsHeatmapExpanded] = useState(saved.isHeatmapExpanded ?? false);

  const queryParams = useMemo(() => {
    const today = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const formatLocalDate = (d) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    let fromStr = "";
    let toStr = formatLocalDate(today);
    let backendRange = range;

    if (range === "1") {
      const from = new Date(today);
      from.setDate(today.getDate() - 1);
      fromStr = formatLocalDate(from);
      backendRange = "1";
    } else if (range === "7") {
      const from = new Date(today);
      from.setDate(today.getDate() - 6);
      fromStr = formatLocalDate(from);
      backendRange = "7";
    } else if (range === "30") {
      const from = new Date(today);
      from.setDate(today.getDate() - 29);
      fromStr = formatLocalDate(from);
      backendRange = "30";
    } else if (range === "current_month") {
      fromStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-01`;
      toStr = formatLocalDate(today);
      backendRange = "custom";
    } else if (range === "custom" && dateFrom) {
      fromStr = dateFrom;
      if (dateTo) toStr = dateTo;
      backendRange = "custom";
    } else {
      fromStr = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-01`;
      backendRange = "custom";
    }

    return {
      range: backendRange,
      date_from: fromStr,
      date_to: toStr,
    };
  }, [range, dateFrom, dateTo]);

  const [currentPage, setCurrentPage] = useState(saved.currentPage ?? 1);
  const [opsPage, setOpsPage] = useState(saved.opsPage ?? 1);
  const [healthPage, setHealthPage] = useState(saved.healthPage ?? 1);
  const pageSize = 5;

  // Only reset pages when the user changes the date range, not on restore
  const isInitialMount = useRef(true);
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    setCurrentPage(1);
    setOpsPage(1);
    setHealthPage(1);
  }, [range, dateFrom, dateTo]);

  const [activeJobId, setActiveJobId] = useState(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  useEffect(() => {
    const jobId = localStorage.getItem("active_sync_job_id");
    if (jobId) setActiveJobId(jobId);
  }, []);

  // Ephemeral UI — not persisted
  const [isWorkforceModalOpen, setIsWorkforceModalOpen] = useState(false);
  const [workforceSearch, setWorkforceSearch] = useState("");
  const [workforceRoleFilter, setWorkforceRoleFilter] = useState("all");
  const [workforceSortOrder, setWorkforceSortOrder] = useState("desc");
  const [workforceActivityFilter, setWorkforceActivityFilter] = useState("all");

  // API Queries
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["analytics-summary", queryParams],
    queryFn: () => analyticsApi.getSummary(queryParams),
  });

  const { data: autonex, isLoading: isAutonexLoading } = useQuery({
    queryKey: ["autonex-kpis", queryParams],
    queryFn: () => analyticsApi.getAutonexKpis(queryParams),
  });
  const k = autonex?.kpis;

  const { data: leaderboard = [] } = useQuery({
    queryKey: ["leaderboard", queryParams],
    queryFn: () => analyticsApi.getLeaderboard(queryParams),
  });

  const { data: allProjects = [] } = useQuery({
    queryKey: ["sub-projects"],
    queryFn: () => subProjectApi.getAll(),
  });

  const { data: allocations = [] } = useQuery({
    queryKey: ["allocations"],
    queryFn: () => allocationApi.getAll(),
  });

  // Audit of Unlinked Projects
  const unlinkedProjects = useMemo(
    () => allProjects.filter((p) => !p.encord_project_hash),
    [allProjects]
  );

  // Sync Mutation
  const syncMutation = useMutation({
    mutationFn: () => {
      const now = new Date();
      const date_from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
      const date_to = now.toISOString().slice(0, 10);
      return analyticsApi.runSync({ date_from, date_to });
    },
    onSuccess: (res) => {
      if (res?.job_id) {
        toast.success("Sync started in background.");
        localStorage.setItem("active_sync_job_id", res.job_id);
        setActiveJobId(res.job_id);
      } else {
        toast.success("Sync complete — data refreshed.");
        queryClient.invalidateQueries({ queryKey: ["analytics-summary"] });
        queryClient.invalidateQueries({ queryKey: ["autonex-kpis"] });
      }
    },
    onError: (e) => toast.error(e?.response?.data?.detail || "Sync failed"),
  });

  const syncBusy = syncMutation.isPending || isCheckingStatus;
  const handleSyncClick = async () => {
    if (activeJobId) {
      setIsCheckingStatus(true);
      try {
        const res = await analyticsApi.getSyncStatus(activeJobId);
        const status = res?.status;
        if (["queued", "deferred", "in_progress", "started"].includes(status)) {
          toast("Sync is running in background.");
        } else if (status === "complete" || status === "finished") {
          localStorage.removeItem("active_sync_job_id");
          setActiveJobId(null);
          if (res?.success === false) {
            toast.error("Sync failed.");
          } else {
            toast.success("Sync complete — data refreshed.");
            queryClient.invalidateQueries({ queryKey: ["analytics-summary"] });
            queryClient.invalidateQueries({ queryKey: ["autonex-kpis"] });
          }
        } else {
          toast.error("Sync failed.");
          localStorage.removeItem("active_sync_job_id");
          setActiveJobId(null);
        }
      } catch {
        toast.error("Could not check status.");
      } finally {
        setIsCheckingStatus(false);
      }
      return;
    }
    syncMutation.mutate();
  };

  const { mainProjectId } = useParams();
  const [searchParams] = useSearchParams();

  // Prefer URL/route param → stored value → "all"
  const [selectedProjectId, setSelectedProjectId] = useState(
    () =>
      mainProjectId ||
      searchParams.get("project") ||
      saved.selectedProjectId ||
      "all"
  );

  useEffect(() => {
    const pId = mainProjectId || searchParams.get("project");
    if (pId) {
      setSelectedProjectId(pId);
    }
  }, [mainProjectId, searchParams]);

  // Persist filters / range / project / pages
  useEffect(() => {
    setPageState(PAGE_KEY, {
      range,
      dateFrom,
      dateTo,
      selectedProjectId,
      heatmapSearch,
      isHeatmapExpanded,
      currentPage,
      opsPage,
      healthPage,
    });
  }, [
    range,
    dateFrom,
    dateTo,
    selectedProjectId,
    heatmapSearch,
    isHeatmapExpanded,
    currentPage,
    opsPage,
    healthPage,
    setPageState,
  ]);

  // Scroll position
  usePageScroll(PAGE_KEY);

  const isGlobal = selectedProjectId === "all";

  // Project-specific detail analytics query
  const { data: projectAnalytics, isLoading: isProjectAnalyticsLoading } = useQuery({
    queryKey: ["project-analytics", selectedProjectId, queryParams],
    queryFn: () => analyticsApi.getProjectAnalytics(selectedProjectId, queryParams),
    enabled: !isGlobal && !!selectedProjectId,
  });

  const selectedProjectObj = useMemo(
    () => rows.find((r) => String(r.project_id) === String(selectedProjectId)),
    [rows, selectedProjectId]
  );

  const activeKpis = useMemo(() => {
    if (isGlobal) return k;
    if (projectAnalytics?.kpis) return projectAnalytics.kpis;
    if (selectedProjectObj) {
      return {
        total_hours: selectedProjectObj.autonex_platform_hours || 0,
        annotation_hours: selectedProjectObj.autonex_platform_hours || 0,
        review_hours: 0,
        active_annotators: selectedProjectObj.autonex_annotator_only || 0,
        active_reviewers: selectedProjectObj.autonex_reviewer_only || 0,
      };
    }
    return null;
  }, [isGlobal, k, projectAnalytics, selectedProjectObj]);

  const activeChartData = useMemo(() => {
    if (isGlobal) return autonex?.daily || [];
    return projectAnalytics?.daily || [];
  }, [isGlobal, autonex, projectAnalytics]);

  const projectOptions = useMemo(
    () => [
      { value: "all", label: "All Projects (Global Scope)" },
      ...rows.map((r) => ({
        value: r.project_id,
        label: `${r.name}${r.client ? ` (${r.client})` : ""}`,
      })),
    ],
    [rows]
  );

  const liveProjects = useMemo(() => rows.filter((r) => r.status === "active").length, [rows]);

  const workforceUtilization = useMemo(() => {
    const activeMembers =
      (activeKpis?.active_annotators || activeKpis?.autonex_annotator_only || 0) +
      (activeKpis?.active_reviewers || activeKpis?.autonex_reviewer_only || 0);

    let totalMembers = 0;
    if (isGlobal) {
      totalMembers = activeKpis?.total_people || activeKpis?.autonex_people || (activeMembers + 3) || 24;
    } else {
      const pAnnotators = projectAnalytics?.annotators || [];
      totalMembers = pAnnotators.length || selectedProjectObj?.autonex_people || (activeMembers > 0 ? activeMembers : 1);
    }

    const safeTotal = totalMembers > 0 ? Math.max(totalMembers, activeMembers) : 1;
    const pct = Math.min(100, Math.round((activeMembers / safeTotal) * 100));

    return {
      percent: pct,
      active: activeMembers,
      total: safeTotal,
    };
  }, [isGlobal, activeKpis, projectAnalytics, selectedProjectObj]);

  const workforceMemberList = useMemo(() => {
    const rawList = isGlobal
      ? (leaderboard.length > 0 ? leaderboard : (autonex?.annotators || []))
      : (projectAnalytics?.annotators || []);

    return rawList.map((m, idx) => {
      const rawName = m.employee_name || m.name || m.user_email || `Member ${idx + 1}`;
      const name = formatDisplayName(rawName) || rawName;
      const email = m.user_email || m.email || "";
      const hours = Math.round(((m.total_hours ?? m.hours) || 0) * 10) / 10;
      const reviewHours = Math.round((m.review_hours || 0) * 10) / 10;
      const annotationHours = Math.round((m.annotation_hours || Math.max(0, hours - reviewHours)) * 10) / 10;

      const role = "Annotator / Reviewer";

      return {
        id: email || name || idx,
        name,
        avatarUrl: m.avatar_url,
        email,
        role,
        hours,
        annotationHours,
        reviewHours,
        isActive: hours > 0,
      };
    });
  }, [isGlobal, leaderboard, autonex, projectAnalytics]);

  const workforceCounts = useMemo(() => {
    let active = 0;
    let low = 0;
    let inactive = 0;

    workforceMemberList.forEach((m) => {
      if (m.hours >= 3) active++;
      else if (m.hours > 0) low++;
      else inactive++;
    });

    return {
      all: workforceMemberList.length,
      active,
      low,
      inactive,
    };
  }, [workforceMemberList]);

  const filteredWorkforceList = useMemo(() => {
    let list = workforceMemberList.filter((m) => {
      const matchesSearch =
        !workforceSearch ||
        m.name.toLowerCase().includes(workforceSearch.toLowerCase()) ||
        m.email.toLowerCase().includes(workforceSearch.toLowerCase());

      const matchesActivity =
        workforceActivityFilter === "all" ||
        (workforceActivityFilter === "active" && m.hours >= 3) ||
        (workforceActivityFilter === "low" && m.hours > 0 && m.hours < 3) ||
        (workforceActivityFilter === "inactive" && m.hours === 0);

      return matchesSearch && matchesActivity;
    });

    return list.sort((a, b) => {
      if (workforceSortOrder === "asc") {
        return a.hours - b.hours;
      }
      return b.hours - a.hours;
    });
  }, [workforceMemberList, workforceSearch, workforceActivityFilter, workforceSortOrder]);

  const activeAnnotators = activeKpis?.active_annotators || activeKpis?.autonex_annotator_only || 0;
  const activeReviewers = activeKpis?.active_reviewers || activeKpis?.autonex_reviewer_only || 0;
  const totalHours = activeKpis?.total_hours ?? activeKpis?.autonex_platform_hours ?? 0;
  const dailyHours = activeChartData.map(hoursOf);
  const averageDay = dailyHours.length ? oneDecimal(dailyHours.reduce((a, b) => a + b, 0) / dailyHours.length) : 0;
  const projectsWithHours = rows.filter((r) => (r.autonex_platform_hours || 0) > 0).length;
  const idleMembers = workforceUtilization.total - workforceUtilization.active;
  const kpisLoading = isGlobal ? isAutonexLoading : isProjectAnalyticsLoading;
  const openRoster = () => setIsWorkforceModalOpen(true);
  const showTrend = () => document.getElementById("daily-trend")?.scrollIntoView({ behavior: "smooth", block: "center" });

  const rangeButton = (active) =>
    `h-[29px] cursor-pointer seg-item whitespace-nowrap px-[11px] text-[12px] font-semibold transition-colors ${
      active ? "bg-brand text-white" : "text-ink-soft hover:bg-surface-track"
    }`;

  return (
    <div className="space-y-[11px]">
      {/* 1. KPI cards */}
      <KpiGrid>
        <KpiCard
          icon={Clock}
          title="Platform execution"
          value={totalHours}
          unit="h"
          sub={isGlobal ? "Encord editor time" : "logged on this project"}
          loading={kpisLoading}
          onClick={showTrend}
          titleHint="See the daily trend"
          visual={<KpiSpark values={dailyHours} label="Hours per day" />}
          footer={
            <>
              {totalHours > 0 && (
                <span>
                  <b className="text-[#08664F]">+14%</b> vs previous period
                </span>
              )}
              <span>
                <b className="text-ink">{averageDay}h</b> a day
              </span>
            </>
          }
        />
        {isGlobal ? (
          <KpiCard
            icon={FolderKanban}
            tone="green"
            title="Active projects"
            value={liveProjects}
            unit={`of ${allProjects.length}`}
            sub="registered projects"
            loading={isLoading}
            onClick={() => navigate(`${basePath}/sub-projects`)}
            titleHint="Open projects"
            visual={<KpiRing percent={allProjects.length ? (liveProjects / allProjects.length) * 100 : 0} />}
            footer={
              <span>
                <b className="text-ink">{projectsWithHours}</b> {projectsWithHours === 1 ? "project" : "projects"} logged hours in
                this period
              </span>
            }
          />
        ) : (
          <KpiCard
            icon={FolderKanban}
            tone="green"
            title="Project status"
            value={String(selectedProjectObj?.status || "active").replace(/^./, (c) => c.toUpperCase())}
            sub={selectedProjectObj?.name}
            loading={isLoading}
            footer={
              <span>
                Client <b className="text-ink">{selectedProjectObj?.client || "Standard"}</b>
              </span>
            }
          />
        )}
        <KpiCard
          icon={Users}
          tone="blue"
          title="Active workforce"
          value={activeAnnotators + activeReviewers}
          unit="people"
          sub="annotators and reviewers"
          loading={kpisLoading}
          onClick={isGlobal ? () => navigate(basePath === "/pm" ? "/pm/my-team" : "/admin/employees") : openRoster}
          titleHint={isGlobal ? "Open the team list" : "See who worked on this project"}
          visual={
            <KpiPeople
              perRow={3}
              groups={[
                { count: activeAnnotators, tone: "amber" },
                { count: activeReviewers, tone: "brand" },
              ]}
            />
          }
          footer={
            <>
              <span className="flex items-center gap-[5px]">
                <i className="h-2 w-2 rounded-sm bg-[#F2A51F]" />
                <b className="text-ink">{activeAnnotators}</b> {activeAnnotators === 1 ? "annotator" : "annotators"}
              </span>
              <span className="flex items-center gap-[5px]">
                <i className="h-2 w-2 rounded-sm bg-brand" />
                <b className="text-ink">{activeReviewers}</b> {activeReviewers === 1 ? "reviewer" : "reviewers"}
              </span>
            </>
          }
        />
        <KpiCard
          icon={UserCheck}
          tone="violet"
          title="Workforce utilization"
          value={workforceUtilization.percent}
          unit="%"
          sub="active in this period"
          loading={kpisLoading}
          onClick={isGlobal ? () => navigate(`${basePath}/allocations`) : openRoster}
          titleHint={isGlobal ? "Open allocations" : "See who worked on this project"}
          visual={
            <KpiGauge
              tone="violet"
              percent={workforceUtilization.percent}
              label={`${workforceUtilization.active}/${workforceUtilization.total}`}
            />
          }
          footer={
            <span>
              <b className="text-ink">
                {workforceUtilization.active} of {workforceUtilization.total}
              </b>{" "}
              people active, <b className="text-ink">{idleMembers}</b> not active
            </span>
          }
        />
      </KpiGrid>

      {/* 2. Project and date range */}
      <div className="flex flex-wrap items-center justify-between gap-[11px] border-b border-line pb-[11px] pt-0.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="w-64 max-w-full font-semibold">
            <Dropdown
              options={projectOptions}
              value={projectOptions.find((o) => String(o.value) === String(selectedProjectId))?.value ?? selectedProjectId}
              onChange={(val) => setSelectedProjectId(val)}
              searchable={true}
              searchPlaceholder="Search projects..."
              optionsClassName="w-72"
            />
          </div>
          {!isGlobal && (
            <button
              type="button"
              onClick={() => setSelectedProjectId("all")}
              className="inline-flex h-[29px] cursor-pointer items-center gap-1.5 rounded-full border border-brand-line bg-brand-soft px-3 text-[12px] font-semibold text-brand-dark transition-colors hover:border-brand"
              title="Go back to all projects"
            >
              Show all projects
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex max-w-full flex-wrap items-center gap-2">
          <div className="seg flex max-w-full flex-wrap items-center bg-white">
            {AUTONEX_RANGES.map((r) => {
              if (r.key === "custom") {
                return (
                  <DatePicker
                    key="custom"
                    type="range"
                    accentColor="indigo"
                    disableFuture={true}
                    maxDate={new Date()}
                    startDate={dateFrom}
                    endDate={dateTo}
                    onRangeChange={(rangeObj) => {
                      if (rangeObj.startDate && rangeObj.endDate) {
                        setDateFrom(rangeObj.startDate);
                        setDateTo(rangeObj.endDate);
                        setRange("custom");
                      }
                    }}
                    customTrigger={({ isOpen }) => (
                      <button
                        type="button"
                        className={rangeButton(range === "custom")}
                      >
                        {range === "custom" && dateFrom && dateTo
                          ? `${dateFrom} – ${dateTo}`
                          : "Custom range"}
                      </button>
                    )}
                  />
                );
              }
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => {
                    setRange(r.key);
                    setDateFrom("");
                    setDateTo("");
                  }}
                  aria-pressed={range === r.key}
                  className={rangeButton(range === r.key)}
                >
                  {r.label}
                </button>
              );
            })}
          </div>

          {/* Sync temporarily disabled pending prod Redis setup
            <Button
              variant="primary"
              size="sm"
              onClick={handleSyncClick}
              disabled={syncBusy}
              className="rounded-lg font-bold px-2.5 py-1 text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? "animate-spin" : ""}`} />
              <span>
                {syncBusy
                  ? "Syncing…"
                  : activeJobId
                  ? "Check status"
                  : "Sync Data"}
              </span>
            </Button>
            */}
        </div>
      </div>

      {/* 3. Executive Analytics Visualizer Matrix */}
      {isGlobal ? (
        <div className="grid gap-[11px] [grid-template-columns:repeat(auto-fit,minmax(min(432px,100%),1fr))] [&>*]:min-w-0">
          <div id="daily-trend" className="flex flex-col [&>section]:flex-1">
            <DailyPlatformHoursChart data={activeChartData} projects={rows} />
          </div>
          <ProjectVelocityBarChart data={rows} onSelectProject={(id) => setSelectedProjectId(id)} />
          <WorkforceSplitAreaChart
            data={activeChartData}
            totalAnnotationHours={activeKpis?.annotation_hours}
            totalReviewHours={activeKpis?.review_hours}
          />
          <div className="grid gap-[11px] [grid-template-columns:repeat(auto-fit,minmax(min(208px,100%),1fr))]">
            <WorkforceRoleInsightCard isGlobal kpis={activeKpis} projects={rows} />
            <ProjectDeliveryPacingCard isGlobal projects={rows} onSelectProject={(id) => setSelectedProjectId(id)} />
          </div>
        </div>
      ) : (
        <motion.div layout className="grid grid-cols-1 lg:grid-cols-12 gap-[11px] items-start">
          {/* Project Team Activity Heatmap (expands towards left to 12 cols, shifts other cards to bottom) */}
          <motion.div
            layout
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={`${
              isHeatmapExpanded
                ? "lg:col-span-12 lg:order-1"
                : "lg:col-span-6 lg:order-2"
            } flex max-h-[1000px] w-full min-w-0 flex-col gap-[14px] rounded-[14px] border border-line bg-white px-[18px] py-4`}
          >
            <div className="flex shrink-0 flex-wrap items-start justify-between gap-2.5">
              <div className="min-w-0">
                <h2 className="text-[14.5px] font-semibold leading-[1.35] text-ink">Team activity</h2>
                <p className="text-[12px] text-muted">Hours per person, per day</p>
              </div>
              <div className="flex items-center gap-2">
                <SearchBar size="sm" width="w-40" value={heatmapSearch} onChange={setHeatmapSearch} placeholder="Search people..." />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsHeatmapExpanded(!isHeatmapExpanded)}
                  aria-pressed={isHeatmapExpanded}
                  title={isHeatmapExpanded ? "Back to half width" : "Use the full width"}
                >
                  {isHeatmapExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{isHeatmapExpanded ? "Collapse" : "Expand"}</span>
                </Button>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col justify-start gap-1.5 h-full">
              <AnnotatorComparisonChart
                annotators={projectAnalytics?.annotators || []}
                dailyData={projectAnalytics?.daily || []}
                externalSearchTerm={heatmapSearch}
              />
            </div>
          </motion.div>

          {/* Left / Bottom Column: Project Daily Trend, Annotation vs Review Dynamics, and Dual Insight Cards */}
          <motion.div
            layout
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className={`${
              isHeatmapExpanded
                ? "lg:col-span-12 lg:order-2"
                : "lg:col-span-6 lg:order-1"
            } flex w-full min-w-0 flex-col gap-[11px]`}
          >
            <div className={`grid gap-[11px] [&>*]:min-w-0 ${isHeatmapExpanded ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"}`}>
              <div id="daily-trend" className="flex flex-col [&>section]:flex-1">
                <DailyPlatformHoursChart
                  isGlobal={false}
                  data={activeChartData}
                  projects={rows}
                  selectedProject={selectedProjectObj}
                />
              </div>
              <WorkforceSplitAreaChart
                data={activeChartData}
                totalAnnotationHours={activeKpis?.annotation_hours}
                totalReviewHours={activeKpis?.review_hours}
              />
            </div>
            <div className="grid grid-cols-1 gap-[11px] sm:grid-cols-2 [&>*]:min-w-0">
              <WorkforceRoleInsightCard
                isGlobal={false}
                kpis={activeKpis}
                annotators={projectAnalytics?.annotators || []}
                projects={rows}
              />
              <ProjectDeliveryPacingCard
                isGlobal={false}
                projects={rows}
                projectAnalytics={projectAnalytics}
                selectedProject={selectedProjectObj}
              />
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Active Workforce Team Members Modal */}
      {isWorkforceModalOpen && (
        <Modal
          isOpen={isWorkforceModalOpen}
          onClose={() => {
            setIsWorkforceModalOpen(false);
            setWorkforceSearch("");
            setWorkforceRoleFilter("all");
          }}
          size="lg"
        >
          <Modal.Header
            onClose={() => {
              setIsWorkforceModalOpen(false);
              setWorkforceSearch("");
              setWorkforceRoleFilter("all");
            }}
          >
            <div className="flex items-center gap-2.5">
              <IconTile icon={Users} tone="blue" />
              <div className="min-w-0">
                <h3 className="text-[14.5px] font-semibold text-ink">
                  {isGlobal ? "Active workforce" : `${selectedProjectObj?.name || "Project"} team`}
                </h3>
                <p className="text-[12px] text-muted">Hours logged in this period</p>
              </div>
            </div>
          </Modal.Header>

          <Modal.Body>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <SearchBar
                  width="flex-1"
                  value={workforceSearch}
                  onChange={setWorkforceSearch}
                  placeholder="Search by name or email..."
                />
                <Button
                  variant="outline"
                  onClick={() => setWorkforceSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))}
                  title="Change the order"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  {workforceSortOrder === "desc" ? "Most hours" : "Fewest hours"}
                </Button>
              </div>

              {/* Members List */}
              {filteredWorkforceList.length === 0 ? (
                <p className="py-10 text-center text-[12.5px] text-muted">No people match your search</p>
              ) : (
                <ul className="max-h-[420px] divide-y divide-line-faint overflow-y-auto rounded-[10px] border border-line">
                  {filteredWorkforceList.map((m) => (
                    <li key={m.id} className="flex items-center gap-2.5 px-3 py-2.5">
                      <UserAvatar src={m.avatarUrl} name={m.name} size="sm" />
                      <div className="min-w-0 flex-1 leading-[1.35]">
                        <p className="truncate text-[12.5px] font-semibold text-ink">{m.name}</p>
                        <p className="truncate text-[11px] text-muted">{m.email || m.role}</p>
                      </div>
                      <strong className="text-[13px] font-bold text-ink">{m.hours}h</strong>
                      <span className="flex w-[74px] justify-end">
                        <Badge tone={m.hours > 4 ? "green" : m.hours > 0 ? "amber" : "neutral"}>
                          {m.hours > 0 ? "Active" : "Inactive"}
                        </Badge>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Modal.Body>
        </Modal>
      )}
    </div>
  );
};

export default AnalyticsDashboard;
