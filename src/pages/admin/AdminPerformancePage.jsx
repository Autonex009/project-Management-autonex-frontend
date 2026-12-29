import React, { useMemo, useState, useEffect, useRef } from "react";
import usePageStateStore from "../../store/usePageStateStore";
import { usePageScroll } from "../../hooks/usePageScroll";
import { useQuery } from "@tanstack/react-query";
import {
  employeeApi,
  subProjectApi,
  parentProjectApi,
  perfEvalApi,
} from "../../services/api";
import {
  ClipboardList,
  Search,
  Gift,
  UserCog,
  Star,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  ArrowUpRight,
  Users,
  CheckCircle2,
  Filter,
  Lock,
} from "lucide-react";
import ExportButton from "../../components/ui/ExportButton";
import { downloadExcelFile } from "../../utils/excelDownload";
const getISTDate = () => {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  return {
    year: parseInt(parts.year, 10),
    month: parseInt(parts.month, 10),
    day: parseInt(parts.day, 10),
  };
};
import StarRating, { formatPeriod, currentPeriod, shiftPeriod } from "../../components/perf/StarRating";
import { normalizeParamValues } from "../../components/perf/perfParams";
import EvaluationDetail from "../../components/perf/EvaluationDetail";
import EvalReviewCard from "../../components/perf/EvalReviewCard";
import Table from "../../components/ui/Table";
import MultiSelect from "../../components/ui/MultiSelect";
import UserAvatar from "../../components/ui/UserAvatar";
import { formatDisplayName } from "../../utils/displayName";

const isPm = (emp) =>
  (emp?.designation || "").toLowerCase().includes("program manager") ||
  (emp?.designation || "").toLowerCase().includes("project manager");

const isHr = (emp) =>
  (emp?.designation || "").toLowerCase().includes("hr") ||
  (emp?.designation || "").toLowerCase().includes("human resource");

const isTeamLead = (emp) =>
  (emp?.designation || "").toLowerCase().includes("lead");

const PAGE_SIZE = 10;

// Role filter buttons -> predicate over an employee record.
const ROLE_FILTERS = [
  { key: "all", label: "All" },
  { key: "Full-time", label: "Full-time" },
  { key: "Intern", label: "Interns" },
  { key: "pm", label: "PMs" },
  { key: "hr", label: "HRs" },
  { key: "team_lead", label: "TL" },
  { key: "Contract", label: "Contract" },
];

const matchesRole = (emp, key) => {
  if (key === "all") return true;
  if (key === "pm") return isPm(emp);
  if (key === "hr") return isHr(emp);
  if (key === "team_lead") return isTeamLead(emp);
  const t = (emp?.employee_type || "").toLowerCase();
  if (key === "Full-time") return t === "full-time";
  if (key === "Intern") return t === "intern";
  if (key === "Contract") return t === "contract" || t === "contractor";
  return true;
};

const ReviewsStatCard = ({ totalReviews, totalEmployees, reviewed = 0, pending = 0, multiCount = 0, multiNames = [] }) => {
  const pct = totalEmployees > 0 ? Math.round((totalReviews / totalEmployees) * 100) : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white flex flex-col justify-between overflow-hidden">
      <div className="px-5 pt-4 pb-3.5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <ClipboardList className="h-4 w-4" />
            </span>
            <span className="text-[13px] font-semibold text-slate-800">
              Reviews
            </span>
          </div>
          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[28px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
                {totalReviews}
              </span>
              <span className="text-[13px] text-slate-500">reviews</span>
            </div>
            {multiCount > 0 ? (
              <div className="group/multi relative inline-block mt-1.5 cursor-pointer">
                <span className="text-[12px] text-slate-500 hover:text-slate-700 transition-colors">
                  {multiCount} people on 2+ projects
                </span>
                {multiNames.length > 0 && (
                  <div className="absolute left-0 top-full pt-2 z-50 hidden group-hover/multi:block">
                    <div className="min-w-[200px] whitespace-normal rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 shadow-xl">
                      <div className="font-semibold text-slate-900 mb-1 border-b border-slate-100 pb-1">
                        Employees in multiple projects:
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-slate-600 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                        {multiNames.map((name) => (
                          <li key={name}>{name}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="mt-1.5 text-[12px] text-slate-500">
                Across active projects
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 min-w-[144px] shrink-0">
            <div className="flex items-center justify-between gap-4 rounded-lg bg-emerald-50/70 px-2.5 py-1 text-[12px]">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Reviewed
              </span>
              <span className="font-semibold text-slate-800 tabular-nums">{reviewed}</span>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg bg-amber-50/70 px-2.5 py-1 text-[12px]">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Pending review
              </span>
              <span className="font-semibold text-slate-800 tabular-nums">{pending}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 px-5 py-2.5 text-[12px] text-slate-500">
        <span className="font-semibold text-indigo-600 tabular-nums">{pct}%</span> of {totalEmployees} employees
      </div>
    </div>
  );
};

const AvgRatingStatCard = ({ avgRating, prevAvgRating, prevPeriodName, totalReviews, showDelta }) => {
  const filledStars = avgRating != null ? Math.round(avgRating) : 0;
  const delta = showDelta && avgRating != null && prevAvgRating != null ? avgRating - prevAvgRating : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white flex flex-col justify-between overflow-hidden">
      <div className="px-5 pt-4 pb-3.5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-white">
              <Star className="h-4 w-4" />
            </span>
            <span className="text-[13px] font-semibold text-slate-800">
              Average rating
            </span>
          </div>
          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[28px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
                {avgRating != null ? avgRating.toFixed(2) : "--"}
              </span>
              <span className="text-[13px] text-slate-500">out of 5</span>
            </div>
            <p className="mt-1.5 text-[12px] text-slate-500">
              across all reviews
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-4 w-4 ${
                  star <= filledStars
                    ? "text-amber-400 fill-amber-400"
                    : "text-slate-200 fill-slate-200"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 px-5 py-2.5 text-[12px] text-slate-500">
        {delta != null ? (
          delta === 0 ? (
            <>Same as {prevPeriodName}</>
          ) : (
            <>{Math.abs(delta).toFixed(2)} {delta < 0 ? "lower" : "higher"} than {prevPeriodName}</>
          )
        ) : (
          <>From {totalReviews} reviews</>
        )}
      </div>
    </div>
  );
};

const BonusStatCard = ({ bonusCount, uniquePeople, totalReviews, multiBonusCount = 0, multiBonusNames = [] }) => {
  const pct = totalReviews > 0 ? ((bonusCount / totalReviews) * 100).toFixed(1) : "0.0";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white flex flex-col justify-between overflow-hidden">
      <div className="px-5 pt-4 pb-3.5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-600 text-white">
              <Gift className="h-4 w-4" />
            </span>
            <span className="text-[13px] font-semibold text-slate-800">
              Bonus suggested
            </span>
          </div>
          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[28px] font-bold leading-none tracking-tight text-slate-900 tabular-nums">
                {bonusCount}
              </span>
              <span className="text-[13px] text-slate-500">reviews</span>
            </div>
            <p className="mt-1.5 text-[12px] text-slate-500">
              flagged by PMs
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="rounded-xl border border-violet-200/80 bg-violet-50/70 px-3 py-1.5 min-w-[68px]">
              <Users className="h-3.5 w-3.5 text-violet-600 mb-0.5" />
              <div className="text-[15px] font-bold leading-tight text-violet-700 tabular-nums">
                {uniquePeople}
              </div>
              <div className="text-[11px] text-violet-600">People</div>
            </div>
            <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 px-3 py-1.5 min-w-[68px]">
              <ClipboardList className="h-3.5 w-3.5 text-blue-600 mb-0.5" />
              <div className="text-[15px] font-bold leading-tight text-blue-700 tabular-nums">
                {pct}%
              </div>
              <div className="text-[11px] text-blue-600 whitespace-nowrap">Of reviews</div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-100 px-5 py-2.5 text-[12px] text-slate-500">
        {multiBonusCount > 0 ? (
          <div className="group/bmulti relative inline-block cursor-pointer">
            <span className="hover:text-slate-700 transition-colors">
              {multiBonusCount} people flagged on 2+ projects
            </span>
            {multiBonusNames.length > 0 && (
              <div className="absolute left-0 top-full pt-2 z-50 hidden group-hover/bmulti:block">
                <div className="min-w-[200px] whitespace-normal rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 shadow-xl">
                  <div className="font-semibold text-slate-900 mb-1 border-b border-slate-100 pb-1">
                    Bonus in multiple projects:
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                    {multiBonusNames.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        ) : (
          <span>Each on one project</span>
        )}
      </div>
    </div>
  );
};

const AdminPerformancePage = () => {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const { data: employees = [], isLoading: empLoading } = useQuery({
    queryKey: ["employees"],
    queryFn: () => employeeApi.getAll(),
  });
  const { data: projects = [], isLoading: projectsLoading } = useQuery({
    queryKey: ["sub-projects"],
    queryFn: () => subProjectApi.getAll(),
  });
  const { data: mainProjects = [], isLoading: mainProjectsLoading } = useQuery({
    queryKey: ["parent-projects"],
    queryFn: () => parentProjectApi.getAll(),
    staleTime: 5 * 60 * 1000,
  });
  // ── Persist tab / search / filters / pages / scroll ─────────
  const PAGE_KEY = "admin-performance";
  const setPageState = usePageStateStore((s) => s.setPageState);
  const getPageState = usePageStateStore((s) => s.getPageState);

  const [topTab, setTopTab] = useState("active");
  const [tab, setTab] = useState("employees"); // 'employees' | 'pm' | 'hr'
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const toArray = (val) => {
    if (!val || val === "all") return [];
    if (Array.isArray(val)) return val.filter((x) => x !== "all");
    if (typeof val === "string") return val.split(",").map((s) => s.trim()).filter((s) => s && s !== "all");
    return [];
  };

  const formatFilterVal = (arr) => {
    if (!arr || !Array.isArray(arr) || arr.length === 0) return undefined;
    return arr.join(",");
  };

  const [roleFilter, setRoleFilter] = useState([]);
  const [projectFilter, setProjectFilter] = useState([]);
  const [statusFilter, setStatusFilter] = useState([]);
  const [pmFilter, setPmFilter] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [perfPage, setPerfPage] = useState(1);
  const [bonusPage, setBonusPage] = useState(1);
  const [bonusOpen, setBonusOpen] = useState(false);
  const [expandedEval, setExpandedEval] = useState(null); // not persisted (row expand is transient)

  const activePeriod = currentPeriod();
  const maxHistoryMonth = shiftPeriod(activePeriod, -1);
  const [historyMonth, setHistoryMonth] = useState(maxHistoryMonth);

  const [ready, setReady] = useState(false);

  // Restore after zustand rehydration
  useEffect(() => {
    const restore = () => {
      const s = getPageState(PAGE_KEY);
      if (s.tab === "employees" || s.tab === "pm" || s.tab === "hr" || s.tab === "history") {
        setTab(s.tab);
      }
      if (s.search != null) {
        setSearch(s.search);
        setDebouncedSearch(s.search);
      }
      if (s.roleFilter != null) setRoleFilter(toArray(s.roleFilter));
      if (s.projectFilter != null) setProjectFilter(toArray(s.projectFilter));
      if (s.statusFilter != null) setStatusFilter(toArray(s.statusFilter));
      if (s.pmFilter != null) setPmFilter(toArray(s.pmFilter));
      if (s.perfPage != null) setPerfPage(s.perfPage);
      if (s.bonusPage != null) setBonusPage(s.bonusPage);
      if (s.bonusOpen != null) setBonusOpen(!!s.bonusOpen);
      setReady(true);
    };

    if (usePageStateStore.persist.hasHydrated()) {
      restore();
      return;
    }
    return usePageStateStore.persist.onFinishHydration(restore);
  }, [getPageState]);

  // Write only after restore (never overwrite saved page with 1 on mount)
  useEffect(() => {
    if (!ready) return;
    setPageState(PAGE_KEY, {
      tab,
      search,
      roleFilter,
      projectFilter,
      statusFilter,
      pmFilter,
      perfPage,
      bonusPage,
      bonusOpen,
    });
  }, [
    ready,
    tab,
    search,
    roleFilter,
    projectFilter,
    statusFilter,
    pmFilter,
    perfPage,
    bonusPage,
    bonusOpen,
    setPageState,
  ]);

  usePageScroll(PAGE_KEY);

  // Reset main table page when filters/tab change — skip first run after restore
  const skipPageReset = useRef(true);
  useEffect(() => {
    if (!ready) return;
    if (skipPageReset.current) {
      skipPageReset.current = false;
      return;
    }
    setPerfPage(1);
  }, [debouncedSearch, roleFilter, projectFilter, statusFilter, pmFilter, tab, ready]);

  // --- SERVER-SIDE RENDERING (SSR) AND PAGINATION ---
  const currentPeriodQuery = topTab === "history" ? historyMonth : activePeriod;

  // KPIs
  const { data: kpiData = {} } = useQuery({
    queryKey: ["perf-evals-kpi", currentPeriodQuery, projectFilter, roleFilter, search, tab],
    queryFn: () => {
      const params = {
        period: currentPeriodQuery
      };
      if (search.trim()) params.search = search.trim();
      const rf = formatFilterVal(roleFilter);
      if (rf) params.role_filter = rf;
      const pf = formatFilterVal(projectFilter);
      if (pf) params.project_id = pf;
      return perfEvalApi.getAdminKpi(params);
    },
    staleTime: 1000 * 60 * 5,
    enabled: ready,
  });

  const prevPeriod = shiftPeriod(activePeriod, -1);
  const prevPeriodMonthName = useMemo(() => {
    const [y, m] = prevPeriod.split("-").map(Number);
    if (!y || !m) return "";
    return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long" });
  }, [prevPeriod]);

  const { data: prevKpiData = {} } = useQuery({
    queryKey: ["perf-evals-kpi", prevPeriod, projectFilter, roleFilter, search, tab],
    queryFn: () => {
      const params = { period: prevPeriod };
      if (search.trim()) params.search = search.trim();
      const rf = formatFilterVal(roleFilter);
      if (rf) params.role_filter = rf;
      const pf = formatFilterVal(projectFilter);
      if (pf) params.project_id = pf;
      return perfEvalApi.getAdminKpi(params);
    },
    staleTime: 1000 * 60 * 5,
    enabled: ready && topTab === "active",
  });

  const { data: evaluationsData = {}, isLoading: evalLoading, isFetching: evalFetching } = useQuery({
    queryKey: ["perf-evals", "paginated", perfPage, PAGE_SIZE, tab, currentPeriodQuery, debouncedSearch, roleFilter, projectFilter, statusFilter, pmFilter],
    queryFn: () => {
      const isPmTab = tab === "pm";
      const isHrTab = tab === "hr";

      const params = {
        page: perfPage,
        limit: PAGE_SIZE,
        period: currentPeriodQuery,
      };

      // Correct type per tab
      if (isPmTab) {
        params.type = "pm";
        params.role_filter = "pm";
      } else if (isHrTab) {
        params.type = "hr";          // ← was incorrectly "pm"
        params.role_filter = "hr";
      } else {
        params.type = "employee";
        const rf = formatFilterVal(roleFilter);
        if (rf) {
          params.role_filter = rf;
        }
      }

      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      const pf = formatFilterVal(projectFilter);
      if (pf) params.project_id = pf;
      const sf = formatFilterVal(statusFilter);
      if (sf) params.status = sf;
      const pmf = formatFilterVal(pmFilter);
      if (pmf) params.pm_id = pmf;

      return perfEvalApi.getAll(params);
    },
    placeholderData: (prev) => prev,
    staleTime: 1000 * 60 * 5,
    enabled: ready,
  });

  const evaluations = evaluationsData?.items || [];
  const evaluationsTotal = evaluationsData?.total || 0;
  const [isExporting, setIsExporting] = useState(false);

  const handleExportExcel = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const params = { period: currentPeriodQuery };
      if (tab === "pm") {
        params.type = "pm";
        params.role_filter = "pm";
      } else if (tab === "hr") {
        params.type = "hr";
        params.role_filter = "hr";
      } else {
        params.type = "employee";
        const rf = formatFilterVal(roleFilter);
        if (rf) params.role_filter = rf;
      }
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      const pf = formatFilterVal(projectFilter);
      if (pf) params.project_id = pf;
      const sf = formatFilterVal(statusFilter);
      if (sf) params.status = sf;
      const pmf = formatFilterVal(pmFilter);
      if (pmf) params.pm_id = pmf;

      const suffix = tab === "pm" || tab === "hr" ? `_${tab}` : "";
      await downloadExcelFile(
        () => perfEvalApi.exportExcel(params),
        `performance_${currentPeriodQuery}${suffix}.xlsx`,
      );
    } finally {
      setIsExporting(false);
    }
  };

  // We still need the pending count for the PM tab badge
  const { data: pmSelfData } = useQuery({
    queryKey: ["perf-evals", "pm-pending", currentPeriodQuery, search, roleFilter, projectFilter],
    queryFn: () => {
      const params = {
        period: currentPeriodQuery,
        type: "pm",
        limit: 500,
      };
      if (search.trim()) params.search = search.trim();
      const pf = formatFilterVal(projectFilter);
      if (pf) params.project_id = pf;
      const rf = formatFilterVal(roleFilter);
      if (rf) params.role = rf;
      return perfEvalApi.getAll(params);
    },
    staleTime: 1000 * 60 * 5,
    enabled: tab !== "pm" && ready,
  });
  const pmPendingCount = tab === "pm"
    ? evaluations.filter(e => e.status === "submitted").length
    : (pmSelfData?.items || []).filter(e => e.status === "submitted").length;

  const { data: bonusData = {} } = useQuery({
    queryKey: ["perf-evals", "bonus", currentPeriodQuery, projectFilter, roleFilter, search],
    queryFn: () => {
      const params = { period: currentPeriodQuery, type: "bonus", limit: 100 };
      if (search.trim()) params.search = search.trim();
      const rf = formatFilterVal(roleFilter);
      if (rf) params.role_filter = rf;
      const pf = formatFilterVal(projectFilter);
      if (pf) params.project_id = pf;
      return perfEvalApi.getAll(params);
    },
    staleTime: 1000 * 60 * 5,
    enabled: ready,
  });
  const bonusEvals = bonusData?.items || [];

  const isLoading = empLoading || evalFetching || projectsLoading || mainProjectsLoading;

  const empById = useMemo(
    () => new Map(employees.map((e) => [e.id, e])),
    [employees],
  );
  const empName = (id) => formatDisplayName(empById.get(id)?.name) || `Employee #${id}`;
  const projName = (id) => {
    if (id === 0) return "Overall (PM)";
    return projects.find((p) => p.id === id)?.name || `Project #${id}`;
  };

  // Group bonus evaluations by employee so one row shows all projects
  const groupedBonusEvals = useMemo(() => {
    const byEmployee = new Map();

    for (const ev of bonusEvals) {
      const key = ev.employee_id;
      if (!byEmployee.has(key)) {
        byEmployee.set(key, {
          employee_id: ev.employee_id,
          // parallel arrays so Project / Note / Rating stay aligned
          projects: [
            {
              project_id: ev.project_id,
              project_name: projName(ev.project_id),
              note: ev.bonus_note || null,
              rating: ev.overall_rating,
            },
          ],
        });
      } else {
        const group = byEmployee.get(key);
        group.projects.push({
          project_id: ev.project_id,
          project_name: projName(ev.project_id),
          note: ev.bonus_note || null,
          rating: ev.overall_rating,
        });
      }
    }

    return Array.from(byEmployee.values());
  }, [bonusEvals, projects]);

  const subProjectById = useMemo(
    () => new Map(projects.map((sp) => [String(sp.id), sp])),
    [projects],
  );
  const mainProjectById = useMemo(
    () => new Map(mainProjects.map((mp) => [String(mp.id), mp])),
    [mainProjects],
  );

  const matchesRoleList = (emp, selectedRoles) => {
    if (!selectedRoles || selectedRoles.length === 0 || selectedRoles.includes("all")) return true;
    return selectedRoles.some((key) => matchesRole(emp, key));
  };

  const filteredEmployeesCount = useMemo(() => {
    return employees.filter(emp => {
      if (search.trim() && !emp.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
      if (!matchesRoleList(emp, roleFilter)) return false;
      // projectFilter isn't perfectly computable on the raw employee list locally,
      // so the denominator reflects the total employees matching the role/search.
      return true;
    }).length;
  }, [employees, search, roleFilter]);

  const managersOfProject = (projectId) => {
    const sp = subProjectById.get(String(projectId));
    if (!sp) return [];

    // 1. Project Manager (from sp.pm_names or assigned_employee_ids / pm_ids)
    if (Array.isArray(sp.pm_names) && sp.pm_names.length > 0) {
      const validNames = sp.pm_names.filter((n) => n && n !== "Unknown");
      if (validNames.length > 0) return validNames;
    }
    const pmIds = Array.isArray(sp.assigned_employee_ids) && sp.assigned_employee_ids.length > 0
      ? sp.assigned_employee_ids
      : (sp.pm_ids || (sp.pm_id ? [sp.pm_id] : []));
    const resolvedPmNames = pmIds.map((id) => empById.get(Number(id))?.name).filter(Boolean);
    if (resolvedPmNames.length > 0) return resolvedPmNames;

    // 2. Team Lead fallback if no Project Manager is assigned
    if (Array.isArray(sp.team_lead_names) && sp.team_lead_names.length > 0) {
      const validLeads = sp.team_lead_names.filter((n) => n && n !== "Unknown");
      if (validLeads.length > 0) return validLeads;
    }
    const leadIds = sp.team_lead_ids || [];
    const resolvedLeadNames = leadIds.map((id) => empById.get(Number(id))?.name).filter(Boolean);
    if (resolvedLeadNames.length > 0) return resolvedLeadNames;

    // No fallback to parent organization / main project
    return [];
  };

  const istInfo = useMemo(() => {
    const { day } = getISTDate();
    const isOpen = day >= 20 && day <= 24;
    const isPastDeadline = day > 24;
    const isBeforeOpen = day < 20;
    return { isOpen, isPastDeadline, isBeforeOpen, day };
  }, []);

  const pmOptions = useMemo(() => {
    const pms = employees.filter((e) => isPm(e));
    return pms.map((p) => ({ value: String(p.id), label: p.name }));
  }, [employees]);

  const filtered = tab === "employees" ? evaluations : [];
  const pmSelfEvals = (tab === "pm" || tab === "hr") ? evaluations : [];
  const filteredHistory = tab === "history" ? evaluations : [];


  const formatSubmittedDate = (v) =>
    v
      ? new Date(v).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "—";

  // Shared row shape for the active-cycle table — the only difference call-to-call is
  // which rows/page they're handed (for the reporting-manager popover's positioning).
  const makeReviewColumns = (rowsAll, page) => [
    {
      key: "employee",
      label: "Employee",
      width: "w-[18%]",
      render: (_, ev) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            src={empById.get(ev.employee_id)?.avatar_url}
            name={empName(ev.employee_id)}
            size="w-8 h-8 text-[12px]"
          />
          <span className="truncate font-medium text-slate-800">
            {empName(ev.employee_id)}
          </span>
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      width: "w-[22%]",
      render: (_, ev) => (
        <span className="block truncate text-slate-600">
          {projName(ev.project_id)}
        </span>
      ),
    },
    {
      key: "period",
      label: "Period",
      width: "w-[11%]",
      render: (_, ev) => (
        <span className="whitespace-nowrap text-slate-600">
          {formatPeriod(ev.period)}
        </span>
      ),
    },
    {
      key: "pm",
      label: "Program manager",
      width: "w-[17%]",
      render: (_, ev) => {
        const managers = managersOfProject(ev.project_id);
        if (managers.length === 0)
          return <span className="text-slate-400">—</span>;

        const visibleRows = rowsAll.slice(
          (page - 1) * PAGE_SIZE,
          page * PAGE_SIZE,
        );
        const pageIndex = visibleRows.indexOf(ev);
        const isNearTop =
          visibleRows.length <= 2 ? pageIndex === 0 : pageIndex <= 1;
        const positionClass = isNearTop
          ? "top-full mt-1.5"
          : "bottom-full mb-1.5";
        const extra = managers.length - 1;

        return (
          <div className="group/pm relative flex cursor-default items-center gap-1.5 whitespace-nowrap">
            <span
              className="truncate text-slate-600"
              title={managers.join(", ")}
            >
              {managers[0]}
            </span>
            {extra > 0 && (
              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[11px] font-medium text-slate-600">
                +{extra}
              </span>
            )}
            {managers.length > 1 && (
              <div
                className={`pointer-events-none absolute left-0 ${positionClass} z-40 hidden min-w-[180px] max-w-[260px] flex-col gap-1.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl group-hover/pm:flex`}
              >
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Reporting Managers ({managers.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {managers.map((name, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "submitted",
      label: "Submitted",
      width: "w-[11%]",
      render: (_, ev) => (
        <span className="whitespace-nowrap text-slate-600 tabular-nums">
          {formatSubmittedDate(ev.submitted_at || ev.created_at)}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      width: "w-[12%]",
      render: (_, ev) => (
        <span className="inline-flex items-center gap-1.5">
          {ev.status === "reviewed" ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[12px] font-medium text-emerald-700">
              <CheckCircle2 className="h-3 w-3" /> Reviewed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[12px] font-medium text-amber-700">
              <Lock className="h-3 w-3" /> Submitted
            </span>
          )}
          {ev.bonus_suggested && (
            <Gift
              className="h-3.5 w-3.5 text-amber-500"
              title="Suggested for bonus"
            />
          )}
        </span>
      ),
    },
    {
      key: "rating",
      label: "Rating",
      align: "right",
      width: "w-[9%]",
      render: (_, ev) => {
        const rating = ev.overall_rating ?? ev.employee_overall_rating;
        const reviewed = ev.status === "reviewed";
        const params = normalizeParamValues(ev.parameter_values);
        return (
          <div className="group/rt relative inline-flex cursor-help items-center justify-end gap-1.5">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 shrink-0" />
            <span className="text-[13px] font-semibold tabular-nums text-slate-800">
              {rating != null ? Number(rating).toFixed(1) : "—"}
              <span className="font-normal text-slate-400 ml-0.5">/ 5</span>
            </span>
            <div className="pointer-events-none absolute right-0 top-full z-40 mt-2 hidden w-64 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xl group-hover/rt:block">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {reviewed ? "PM rating breakdown" : "Self rating breakdown"}
              </p>
              <div className="space-y-1.5">
                {params.length === 0 && (
                  <p className="text-xs text-slate-400">No parameter ratings</p>
                )}
                {params.map((p) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex min-w-0 items-center gap-1.5 truncate">
                      {p.category && (
                        <span className="shrink-0 rounded bg-indigo-50 px-1 py-0.5 text-[9px] font-semibold text-indigo-700">
                          {p.category}
                        </span>
                      )}
                      <span className="truncate text-xs text-slate-600">{p.name}</span>
                    </div>
                    <StarRating
                      value={Math.round((reviewed ? p.pm_rating : p.employee_rating) || 0)}
                      readOnly
                      showLabel={false}
                      size="text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      },
    },
  ];

  const currentColumns = makeReviewColumns(filtered, perfPage);

  // History is browsed one month at a time (see the MonthStepper below), so a
  // per-row "Period" column would just repeat the same value on every line —
  // dropped here, along with the Program Manager popover (no longer worth the
  // positioning complexity once there's no multi-page window to reason about).
  const historyColumns = [
    {
      key: "employee",
      label: "Employee",
      width: "w-[20%]",
      render: (_, ev) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            src={empById.get(ev.employee_id)?.avatar_url}
            name={empName(ev.employee_id)}
            size="w-8 h-8 text-[13px]"
          />
          <span className="truncate font-medium text-slate-800">
            {empName(ev.employee_id)}
          </span>
        </div>
      ),
    },
    {
      key: "project",
      label: "Project",
      width: "w-[22%]",
      render: (_, ev) => (
        <span className="block truncate text-slate-600">
          {projName(ev.project_id)}
        </span>
      ),
    },
    {
      key: "pm",
      label: "Program Manager",
      width: "w-[18%]",
      render: (_, ev) => {
        const managers = managersOfProject(ev.project_id);
        if (managers.length === 0)
          return <span className="text-slate-400">—</span>;

        const visibleRows = filteredHistory.slice(
          (perfPage - 1) * PAGE_SIZE,
          perfPage * PAGE_SIZE,
        );
        const pageIndex = visibleRows.indexOf(ev);
        const isNearTop =
          visibleRows.length <= 2 ? pageIndex === 0 : pageIndex <= 1;
        const positionClass = isNearTop
          ? "top-full mt-1.5"
          : "bottom-full mb-1.5";
        const extra = managers.length - 1;

        return (
          <div className="group/pm relative flex cursor-default items-center gap-1 whitespace-nowrap">
            <span
              className="truncate text-slate-600"
              title={managers.join(", ")}
            >
              {managers[0]}
            </span>
            {extra > 0 && (
              <span className="inline-flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-slate-100 px-1 text-[10px] font-semibold text-slate-500">
                +{extra}
              </span>
            )}
            {managers.length > 1 && (
              <div
                className={`pointer-events-none absolute left-0 ${positionClass} z-40 hidden min-w-[180px] max-w-[260px] flex-col gap-1.5 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl group-hover/pm:flex`}
              >
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Reporting Managers ({managers.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {managers.map((name, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      },
    },
    {
      key: "submitted",
      label: "Submitted",
      width: "w-[14%]",
      render: (_, ev) => (
        <span className="whitespace-nowrap text-slate-500 tabular-nums">
          {fmtDate(ev.submitted_at || ev.created_at)}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      width: "w-[14%]",
      render: (_, ev) => (
        <span className="inline-flex items-center gap-1.5">
          <StatusPill status={ev.status} />
          {ev.bonus_suggested && (
            <Gift
              className="h-3.5 w-3.5 text-amber-500"
              title="Suggested for bonus"
            />
          )}
        </span>
      ),
    },
    {
      key: "rating",
      label: "Rating",
      align: "right",
      width: "w-[12%]",
      render: (_, ev) => <RatingCell evaluation={ev} />,
    },
  ];

  const bonusColumns = [
    {
      key: "employee",
      label: "Employee",
      width: "w-[22%]",
      render: (_, row) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <UserAvatar
            src={empById.get(row.employee_id)?.avatar_url}
            name={empName(row.employee_id)}
            size="w-8 h-8 text-[13px]"
          />
          <span className="truncate font-medium text-slate-800">
            {empName(row.employee_id)}
          </span>
        </div>
      ),
    },
    {
      key: "details",
      label: "Projects & Feedback",
      width: "w-[78%]",
      render: (_, row) => {
        const projects = row.projects || [];
        if (projects.length === 0) return <span className="text-slate-400">—</span>;

        return (
          <div className="flex flex-col gap-3 py-1">
            {projects.map((p, idx) => (
              <div
                key={p.project_id ?? idx}
                className={`flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 ${idx > 0 ? "pt-3 border-t border-slate-100" : ""
                  }`}
              >
                {/* Project name */}
                <div className="sm:w-[28%] min-w-0 shrink-0">
                  <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[12px] font-medium text-slate-700 truncate max-w-full">
                    {p.project_name}
                  </span>
                </div>

                {/* Note */}
                <div className="sm:flex-1 min-w-0">
                  {p.note ? (
                    <p className="text-[13px] leading-snug text-slate-600 whitespace-normal">
                      {p.note}
                    </p>
                  ) : (
                    <span className="text-[13px] text-slate-400">—</span>
                  )}
                </div>

                {/* Rating */}
                <div className="sm:w-[120px] shrink-0 flex items-center justify-start sm:justify-end gap-1.5">
                  <StarRating
                    value={Math.round(p.rating || 0)}
                    readOnly
                    showLabel={false}
                    size="text-sm"
                  />
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                    {p.rating != null ? Number(p.rating).toFixed(1) : "—"} / 5
                  </span>
                </div>
              </div>
            ))}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      {/* TOP-LEVEL NAVIGATION: Current Cycle / Past Cycles + Month Stepper */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => { setTopTab("active"); setTab("employees"); }}
            className={`-mb-px border-b-2 pb-2.5 px-1 text-[13.5px] font-semibold transition-colors cursor-pointer ${
              topTab === "active"
                ? "border-indigo-600 text-indigo-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Current Cycle
          </button>
          <button
            type="button"
            onClick={() => { setTopTab("history"); setTab("employees"); }}
            className={`-mb-px border-b-2 pb-2.5 px-1 text-[13.5px] font-semibold transition-colors cursor-pointer ${
              topTab === "history"
                ? "border-indigo-600 text-indigo-700"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            Past Cycles
          </button>
        </div>

        {topTab === "history" && (
          <div className="flex items-center gap-1.5 pb-2 sm:pb-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setHistoryMonth(shiftPeriod(historyMonth, -1))}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-control-sm border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-700 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-800">
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <span>{formatPeriod(historyMonth)}</span>
            </div>
            <button
              type="button"
              onClick={() => setHistoryMonth(shiftPeriod(historyMonth, 1))}
              disabled={historyMonth >= maxHistoryMonth}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-control-sm border border-slate-200 bg-white text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <ReviewsStatCard
          totalReviews={kpiData.total ?? 0}
          totalEmployees={filteredEmployeesCount}
          reviewed={kpiData.reviewed ?? 0}
          pending={kpiData.pending ?? 0}
          multiCount={kpiData.multiEvalCount ?? 0}
          multiNames={kpiData.multiEvalNames ?? []}
        />
        <AvgRatingStatCard
          avgRating={kpiData.avgRating}
          prevAvgRating={prevKpiData.avgRating}
          prevPeriodName={prevPeriodMonthName}
          totalReviews={kpiData.total ?? 0}
          showDelta={topTab === "active"}
        />
        <BonusStatCard
          bonusCount={kpiData.bonusCount ?? 0}
          uniquePeople={groupedBonusEvals.length}
          totalReviews={kpiData.total ?? 0}
          multiBonusCount={kpiData.multiBonusCount ?? 0}
          multiBonusNames={kpiData.multiBonusNames ?? []}
        />
      </div>

      {/* Controls Toolbar (single row) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          {(tab === "employees" || tab === "history") && (
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employees..."
                className="h-9 w-full rounded-control border border-slate-200 bg-white pl-9 pr-3 text-[13px] text-slate-700 placeholder:text-slate-400 outline-none transition focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          )}

          <div className="seg inline-flex items-center bg-slate-50/80">
            <button
              type="button"
              onClick={() => setTab("employees")}
              className={`rounded-md px-3 py-1.5 text-[13px] transition-all cursor-pointer ${
                tab === "employees"
                  ? "bg-white font-semibold text-indigo-700 shadow-sm"
                  : "font-medium text-slate-600 hover:text-slate-900"
              }`}
            >
              Employees
            </button>
            <button
              type="button"
              onClick={() => setTab("pm")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] transition-all cursor-pointer ${
                tab === "pm"
                  ? "bg-white font-semibold text-indigo-700 shadow-sm"
                  : "font-medium text-slate-600 hover:text-slate-900"
              }`}
            >
              PM Approvals
              {pmPendingCount > 0 && (
                <span className="min-w-[18px] rounded-[9px] border border-[#EBC06A] bg-[#FFEFCF] px-[5.6px] text-center text-[10.4px] font-bold leading-[1.45] text-[#6B4100] tabular-nums">
                  {pmPendingCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("hr")}
              className={`rounded-md px-3 py-1.5 text-[13px] transition-all cursor-pointer ${
                tab === "hr"
                  ? "bg-white font-semibold text-indigo-700 shadow-sm"
                  : "font-medium text-slate-600 hover:text-slate-900"
              }`}
            >
              HR Approvals
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportButton
            variant="icon"
            size="sm"
            onClick={handleExportExcel}
            isExporting={isExporting}
            disabled={evalLoading || evaluationsTotal === 0}
            title="Download filtered evaluations as Excel (.xlsx)"
            className="!h-9 !w-9 !rounded-control"
          />

          {(tab === "employees" || tab === "history") && (
            <>
              <div className="seg inline-flex items-center gap-0.5 overflow-x-auto bg-slate-50/80">
                {ROLE_FILTERS.map((r) => {
                  const active = r.key === "all"
                    ? (roleFilter.length === 0 || roleFilter.includes("all"))
                    : roleFilter.includes(r.key);
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => {
                        if (r.key === "all") {
                          setRoleFilter([]);
                        } else {
                          setRoleFilter((prev) => {
                            const current = Array.isArray(prev) ? prev : [];
                            return current.includes(r.key)
                              ? current.filter((k) => k !== r.key)
                              : [...current, r.key];
                          });
                        }
                      }}
                      className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-[12.5px] transition-all cursor-pointer ${
                        active
                          ? "bg-white font-semibold text-indigo-700 shadow-sm"
                          : "font-medium text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative z-10">
                <button
                  type="button"
                  onClick={() => setShowFilters((prev) => !prev)}
                  className={`flex h-9 items-center gap-1.5 rounded-control border px-3 text-[13px] font-medium transition-colors cursor-pointer ${
                    showFilters || projectFilter.length > 0 || statusFilter.length > 0 || pmFilter.length > 0
                      ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                  }`}
                >
                  <Filter className="h-3.5 w-3.5" />
                  Filters
                  {(projectFilter.length > 0 || statusFilter.length > 0 || pmFilter.length > 0) && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                      {(projectFilter.length > 0 ? 1 : 0) + (statusFilter.length > 0 ? 1 : 0) + (pmFilter.length > 0 ? 1 : 0)}
                    </span>
                  )}
                  <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${showFilters ? "rotate-180" : ""}`} />
                </button>

                {showFilters && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowFilters(false)} />
                    <div className="absolute right-0 top-full mt-2 z-50 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-2">
                        <h3 className="font-semibold text-slate-800">Filters</h3>
                        <button
                          type="button"
                          onClick={() => {
                            setProjectFilter([]);
                            setStatusFilter([]);
                            setPmFilter([]);
                          }}
                          className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                        >
                          Reset
                        </button>
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-slate-500">Project</label>
                          <MultiSelect
                            className="w-full"
                            value={projectFilter}
                            onChange={(val) => setProjectFilter(val)}
                            options={projects.map((p) => ({ value: String(p.id), label: p.name }))}
                            placeholder="Select projects"
                            searchable
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-slate-500">Status</label>
                          <MultiSelect
                            className="w-full"
                            value={statusFilter}
                            onChange={(val) => setStatusFilter(val)}
                            options={[
                              { value: "submitted", label: "Pending Review" },
                              { value: "reviewed", label: "Reviewed" },
                            ]}
                            placeholder="Select statuses"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-medium text-slate-500">Program Manager</label>
                          <MultiSelect
                            className="w-full"
                            value={pmFilter}
                            onChange={(val) => setPmFilter(val)}
                            options={pmOptions}
                            placeholder="Select PMs"
                            searchable
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {tab === "pm" || tab === "hr" ? (
        isLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400 shadow-sm">
            Loading…
          </div>
        ) : pmSelfEvals.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-sm">
            <UserCog className="mx-auto h-10 w-10 text-slate-400" />
            <h2 className="mt-4 text-lg font-semibold text-slate-800">
              No {tab === "pm" ? "PM" : "HR"} self-evaluations yet
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              When a {tab === "pm" ? "PM" : "HR"} submits their monthly self-evaluation, it appears here
              for approval.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pmSelfEvals.map((ev) => (
              <EvalReviewCard
                key={ev.id}
                evaluation={ev}
                personName={empName(ev.employee_id)}
                reviewerId={user.id}
              />
            ))}
          </div>
        )
      ) : (
        <>
          {/* Suggested for bonus — collapsible */}
          {!isLoading && bonusEvals.length > 0 && (
            <section className="rounded-2xl border border-amber-200/90 bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setBonusOpen((o) => !o)}
                className="flex w-full items-center justify-between px-4 py-3 text-left bg-gradient-to-r from-amber-50/90 via-amber-50/40 to-white hover:from-amber-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white">
                    <Gift className="h-4 w-4" />
                  </span>
                  <h2 className="text-[14px] font-semibold text-slate-900">
                    Suggested for bonus
                  </h2>
                  <span className="rounded-full border border-amber-200/80 bg-amber-100/80 px-2 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums">
                    {groupedBonusEvals.length}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[13px] font-medium text-amber-800">
                  {bonusOpen ? "Hide" : "Show"}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${bonusOpen ? "rotate-180" : ""}`}
                  />
                </span>
              </button>

              {bonusOpen && (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-y border-slate-200/80 bg-slate-50/80 text-[12px] font-medium text-slate-500">
                        <th className="py-2.5 pl-5 pr-3 w-[22%]">Employee</th>
                        <th className="py-2.5 px-3 w-[26%]">Project</th>
                        <th className="py-2.5 px-3 w-[36%]">Feedback</th>
                        <th className="py-2.5 pl-3 pr-5 text-right w-[16%]">Rating</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {bonusEvals.map((ev) => {
                        const ratingVal = ev.overall_rating ?? ev.employee_overall_rating;
                        const filledStars = ratingVal != null ? Math.round(ratingVal) : 0;
                        return (
                          <tr key={ev.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-3 pl-5 pr-3">
                              <div className="flex min-w-0 items-center gap-2.5">
                                <UserAvatar
                                  src={empById.get(ev.employee_id)?.avatar_url}
                                  name={empName(ev.employee_id)}
                                  size="w-8 h-8 text-[12px]"
                                />
                                <span className="truncate text-[13px] font-medium text-slate-800">
                                  {empName(ev.employee_id)}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className="inline-flex max-w-full items-center truncate rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[12px] font-medium text-slate-700">
                                {projName(ev.project_id)}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              {ev.bonus_note ? (
                                <p className="text-[13px] leading-snug text-slate-600">
                                  {ev.bonus_note}
                                </p>
                              ) : (
                                <span className="text-[13px] text-slate-400">No feedback</span>
                              )}
                            </td>
                            <td className="py-3 pl-3 pr-5 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                <div className="flex items-center gap-0.5">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <Star
                                      key={star}
                                      className={`h-3.5 w-3.5 ${
                                        star <= filledStars
                                          ? "text-amber-400 fill-amber-400"
                                          : "text-slate-200 fill-slate-200"
                                      }`}
                                    />
                                  ))}
                                </div>
                                <span className="text-[13px] font-semibold tabular-nums text-slate-800">
                                  {ratingVal != null ? Number(ratingVal).toFixed(1) : "—"}
                                  <span className="font-normal text-slate-400 ml-0.5">/ 5</span>
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {isLoading ? (
            <Table
              variant="untitled"
              columns={currentColumns}
              data={[]}
              loading
              skeletonRows={10}
            />
          ) : istInfo.isBeforeOpen && evaluationsTotal === 0 && topTab === "active" ? (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-sm">
              <Lock className="mx-auto h-10 w-10 text-slate-400" />
              <h2 className="mt-4 text-lg font-semibold text-slate-800">
                Self-Evaluation Window Not Open
              </h2>
              <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto">
                The current cycle submission window opens on the 20th of the month.
              </p>
            </div>
          ) : evaluationsTotal === 0 && !search.trim() && roleFilter.length === 0 && projectFilter.length === 0 && statusFilter.length === 0 && pmFilter.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-sm">
              <ClipboardList className="mx-auto h-10 w-10 text-slate-400" />
              <h2 className="mt-4 text-lg font-semibold text-slate-800">
                No evaluations yet
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Once employees submit their monthly reviews, they appear here.
              </p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-sm">
              <Search className="mx-auto h-10 w-10 text-slate-400" />
              <h2 className="mt-4 text-lg font-semibold text-slate-800">
                No results match your filters
              </h2>
            </div>
          ) : (
            <Table
              variant="untitled"
              allowOverflow
              columns={currentColumns}
              data={filtered}
              totalItems={evaluationsTotal}
              currentPage={perfPage}
              pageSize={PAGE_SIZE}
              onPageChange={setPerfPage}
              onRowClick={(row) =>
                setExpandedEval((cur) => (cur === row.id ? null : row.id))
              }
              expandedRowId={expandedEval}
              getRowId={(row) => row.id}
              renderExpandedRow={(row) => (
                <div className="border-t border-slate-100 bg-slate-50/40 p-4">
                  {row.status === "submitted" ? (
                    <EvalReviewCard
                      evaluation={row}
                      personName={empById.get(row.employee_id)?.name || `Employee #${row.employee_id}`}
                      reviewerId={user.id}
                    />
                  ) : (
                    <EvaluationDetail evaluation={row} />
                  )}
                </div>
              )}
              emptyState={{
                title: "No reviews",
                description: "Nothing to show here.",
              }}
            />
          )}
        </>
      )}
    </div>
  );
};

export default AdminPerformancePage;
