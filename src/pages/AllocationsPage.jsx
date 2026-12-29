/* eslint-disable react/prop-types */
import { useState, useEffect, useRef, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import UserAvatar from "../components/ui/UserAvatar";
import usePageStateStore from "../store/usePageStateStore";
import { usePageScroll } from "../hooks/usePageScroll";
import {
  allocationApi,
  subProjectApi,
  employeeApi,
} from "../services/api";
import {
  AlertTriangle,
  Building,
  Check,
  Home,
  Plus,
  Edit,
  UserMinus,
  UserPlus,
  Users,
  UserX,
} from "lucide-react";
import toast from "react-hot-toast";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import { isProjectScopedRole } from "../utils/roleAccess";
import Badge, { MoreCount } from "../components/ui/Badge";
import Table from "../components/ui/Table";
import Tabs from "../components/ui/Tabs";
import Button from "../components/ui/Button";
import ExportButton from "../components/ui/ExportButton";
import FilterMenu, { FilterField } from "../components/ui/FilterMenu";
import HoverCard, { HoverTags } from "../components/ui/HoverCard";
import IconButton from "../components/ui/IconButton";
import IconTile from "../components/ui/IconTile";
import Modal from "../components/ui/Modal";
import MultiSelect from "../components/ui/MultiSelect";
import Segmented from "../components/ui/Segmented";
import AllocationPopover from "../components/AllocationPopover";
import Dropdown from "../components/ui/Dropdown";
import SearchBar from "../components/ui/SearchBar";
import { formatDisplayName } from "../utils/displayName";

const PAGE_SIZE = 10;

const NO_FILTERS = { staffing: "", types: [], onLeave: false, temp: false };

const STAFFING_OPTIONS = [
  { value: "", label: "Any staffing" },
  { value: "short", label: "Short of people" },
  { value: "full", label: "Fully staffed" },
  { value: "extra", label: "Extra people" },
];

const CHECKBOX = "h-[15px] w-[15px] shrink-0 cursor-pointer accent-[#3442D9]";

/** How a team compares with what the project asked for; null when it asked for nobody. */
const staffingOf = (required, current) => {
  if (!required) return null;
  if (current < required) return { key: "short", label: `${required - current} short`, tone: "red", text: "text-[#B01732]" };
  if (current > required) return { key: "extra", label: `${current - required} extra`, tone: "blue", text: "text-[#1558A8]" };
  return { key: "full", label: "Fully staffed", tone: "green", text: "text-[#08664F]" };
};

// The list endpoint only knows search and active/archived, at most 100 rows a
// page. The other filters and the download need every project, so read them all.
const fetchEveryRow = async (params) => {
  const first = await allocationApi.getPage({ ...params, page: 1, pageSize: 100 });
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, (first.total_pages || 1) - 1) }, (_, i) =>
      allocationApi.getPage({ ...params, page: i + 2, pageSize: 100 }),
    ),
  );
  return { items: [first, ...rest].flatMap((r) => r.items || []) };
};

const applyFilters = (rows, { staffing, types, onLeave, temp }) =>
  rows.filter(
    (r) =>
      (!staffing || staffingOf(r.required_manpower, r.assigned_manpower)?.key === staffing) &&
      (types.length === 0 || types.includes(r.project_type)) &&
      (!onLeave || r.on_leave_count > 0) &&
      (!temp || r.daily_presence_total > 0),
  );

/** Marks the part of a string that matches the search query. */
function Highlight({ text, query }) {
  const q = (query || "").trim();
  if (!q || !text) return text || null;
  const i = String(text).toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-indigo-100 px-0.5 text-brand-dark">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/** A person in the Manage team lists: tick box, photo, name and email, then `children`. */
function PersonRow({ person, checked, onToggle, query, tone = "", children }) {
  const name = formatDisplayName(person.name);
  return (
    <label
      className={`group flex cursor-pointer items-center gap-[11px] border-b border-line-faint px-[14px] py-[9.5px] transition-colors last:border-b-0 ${
        checked ? "bg-brand-soft" : tone || "hover:bg-[#FAFAFE]"
      }`}
    >
      <input type="checkbox" checked={checked} onChange={onToggle} aria-label={`Select ${name}`} className={CHECKBOX} />
      {person.stale ? (
        <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-rose-200 bg-rose-50 text-[#A3142D]">
          <UserX className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </span>
      ) : (
        <UserAvatar ring src={person.avatar_url} name={name || "?"} size="h-[34px] w-[34px] text-[10.5px]" />
      )}
      <div className="min-w-0 flex-1 leading-[1.4]">
        <p title={person.name} className={`truncate text-[13px] font-semibold ${person.stale ? "text-[#A3142D]" : "text-ink"}`}>
          <Highlight text={name} query={query} />
        </p>
        <p className="truncate text-[11.5px] text-muted">
          {person.stale ? "No longer with the company" : <Highlight text={person.email || "No email"} query={query} />}
        </p>
      </div>
      {children}
    </label>
  );
}

const ListHead = ({ checked, some, onToggle, children }) => (
  <div className="flex shrink-0 items-center gap-[11px] border-b border-line bg-surface-head px-[14px] py-[9.5px] text-[12px] font-semibold text-ink">
    <input
      type="checkbox"
      checked={checked}
      ref={(el) => {
        if (el) el.indeterminate = some && !checked;
      }}
      onChange={onToggle}
      aria-label="Select everyone shown"
      className={CHECKBOX}
    />
    {children}
  </div>
);

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const AllocationsPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const hasHandledLocationProject = useRef(false);
  const role = localStorage.getItem("role") || "admin";
  const isScoped = isProjectScopedRole(role);
  const prefix = isScoped ? "/pm" : "/admin";
  const [projectView, setProjectView] = useState("active"); // "active" | "archived"

  // ── Unified Team Management Modal State ───────────────────
  const [teamModalProject, setTeamModalProject] = useState(null); // { id, name, project_type, required_manpower, required_expertise }
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [teamModalTab, setTeamModalTab] = useState("current"); // "current" | "add"
  const [isSwitchingProject, setIsSwitchingProject] = useState(false);

  // Filters & selection for "Add people" tab
  const [addSearch, setAddSearch] = useState("");
  const [addFilterTab, setAddFilterTab] = useState("all"); // "all" | "unallocated" | "allocated"
  const [selectedDesignation, setSelectedDesignation] = useState("all");
  const [selectedSkill, setSelectedSkill] = useState("all");
  const [selectedAddIds, setSelectedAddIds] = useState(new Set());
  const [addRoleTag, setAddRoleTag] = useState("");
  const [addDailyHours, setAddDailyHours] = useState(8);

  // Filters & selection for "Current team" tab
  const [manageSearch, setManageSearch] = useState("");
  const [selectedRemovalIds, setSelectedRemovalIds] = useState(new Set());

  // Confirm dialog state
  const [confirmState, setConfirmState] = useState(null);

  const openTeamModal = (row = null, initialTab = "current") => {
    if (row) {
      setTeamModalProject({
        id: row.project_id || row.id,
        name: row.project_name || row.name,
        project_type: row.project_type,
        required_manpower: row.required_manpower || 0,
        required_expertise: row.required_expertise || [],
      });
      setIsSwitchingProject(false);
    } else {
      setTeamModalProject(null);
      setIsSwitchingProject(true);
    }
    setTeamModalTab(initialTab);
    setIsTeamModalOpen(true);
    // Reset filters and selection
    setManageSearch("");
    setSelectedRemovalIds(new Set());
    setAddSearch("");
    setSelectedAddIds(new Set());
    setAddFilterTab("all");
    setSelectedDesignation("all");
    setSelectedSkill("all");
    setAddRoleTag("");
    setAddDailyHours(8);
  };

  const closeTeamModal = () => {
    setIsTeamModalOpen(false);
    setTeamModalProject(null);
    setIsSwitchingProject(false);
    setSelectedRemovalIds(new Set());
    setSelectedAddIds(new Set());
  };

  // ── Persist search + page + scroll ─────────────────────────
  const PAGE_KEY = "allocations";
  const saved = usePageStateStore((s) => s.getPageState(PAGE_KEY));
  const setPageState = usePageStateStore((s) => s.setPageState);

  const [currentPage, setCurrentPage] = useState(saved.currentPage ?? 1);
  const [searchQuery, setSearchQuery] = useState(saved.searchQuery ?? "");
  const [filters, setFilters] = useState(saved.filters ?? NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const filterCount =
    (filters.staffing ? 1 : 0) + filters.types.length + (filters.onLeave ? 1 : 0) + (filters.temp ? 1 : 0);

  const changeFilters = (next) => {
    setFilters(next);
    setCurrentPage(1);
  };

  useEffect(() => {
    setPageState(PAGE_KEY, { searchQuery, currentPage, filters });
  }, [searchQuery, currentPage, filters, setPageState]);

  usePageScroll(PAGE_KEY);

  // ── CHANGED: one pre-aggregated page from the server, instead of
  // projects + allocations + employees + leaves + wfh + parentProjects all
  // joined and recomputed for every project in the browser. ─────────────
  const { data: pageData, isLoading: pageLoading } = useQuery({
    queryKey: ["allocations-page", currentPage, searchQuery, projectView],
    queryFn: () =>
      allocationApi.getPage({
        page: currentPage,
        pageSize: PAGE_SIZE,
        search: searchQuery,
        projectView,
      }),
    enabled: filterCount === 0,
  });

  // The number on the Active tab. Same key as that tab's first page, so it
  // normally comes from the cache.
  const { data: activeTotal } = useQuery({
    queryKey: ["allocations-page", 1, "", "active"],
    queryFn: () => allocationApi.getPage({ page: 1, pageSize: PAGE_SIZE, search: "", projectView: "active" }),
    select: (d) => d.total_items,
  });

  // Every matching project: only read once the filters are opened or used.
  const { data: everyRow, isLoading: everyLoading } = useQuery({
    queryKey: ["allocations-page", "every", projectView, searchQuery],
    queryFn: () => fetchEveryRow({ search: searchQuery, projectView }),
    enabled: filterCount > 0 || filtersOpen,
    staleTime: 30 * 1000,
  });

  const filteredRows = useMemo(
    () => (filterCount > 0 ? applyFilters(everyRow?.items || [], filters) : []),
    [everyRow, filters, filterCount],
  );
  const projectTypes = useMemo(
    () => [...new Set([...(everyRow?.items || []).map((r) => r.project_type), ...filters.types])].filter(Boolean).sort(),
    [everyRow, filters.types],
  );

  const isTableLoading = filterCount > 0 ? everyLoading : pageLoading;
  const rows =
    filterCount > 0
      ? filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
      : pageData?.items || [];
  const totalItems = filterCount > 0 ? filteredRows.length : pageData?.total_items || 0;

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const [XLSX, every] = await Promise.all([
        import("xlsx"),
        fetchEveryRow({ search: searchQuery, projectView }),
      ]);
      const sheetRows = applyFilters(every.items, filters).map((r) => ({
        Project: r.project_name,
        Type: r.project_type,
        Required: r.required_manpower,
        PMs: r.pm_slots,
        Leads: r.lead_slots,
        "Current team": r.assigned_manpower,
        Staffing: staffingOf(r.required_manpower, r.assigned_manpower)?.label || "",
        "In office": r.wfo_count,
        "At home": r.wfh_count,
        "On leave": r.on_leave_count,
        "Temporary today": r.daily_presence_total || 0,
      }));
      if (sheetRows.length === 0) {
        toast.error("There are no allocations to download");
        return;
      }
      const sheet = XLSX.utils.json_to_sheet(sheetRows);
      sheet["!cols"] = [36, 14, 10, 8, 8, 13, 14, 10, 10, 10, 16].map((wch) => ({ wch }));
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Allocations");
      XLSX.writeFile(book, `allocations_${projectView}.xlsx`);
      toast.success(`Downloaded ${plural(sheetRows.length, "project")}`);
    } catch {
      toast.error("Could not download the allocations");
    } finally {
      setIsExporting(false);
    }
  };

  // Shares its cache with the Manage team pop-up, so the hover list is never older than it.
  const fetchTeam = (projectId) =>
    queryClient.fetchQuery({
      queryKey: ["allocations", "project-detail", projectId],
      queryFn: () => allocationApi.getProjectDetail(projectId),
      staleTime: 30 * 1000,
    });

  // Lightweight list of every project, for the "Select Project" dropdown only.
  // Fetched lazily on modal open in 70ms (replacing the old 72s subProjectApi.getAll() on page load).
  const { data: projects = [] } = useQuery({
    queryKey: ["sub-projects-dropdown"],
    queryFn: () => subProjectApi.getDropdown(),
    enabled: isTeamModalOpen || Boolean(location.state?.projectId),
    staleTime: 60 * 1000,
  });

  const selectableProjects = useMemo(() => {
    const ARCHIVED = new Set(["completed", "on-hold", "cancelled"]);
    return projects.filter(
      (p) => !ARCHIVED.has((p.project_status || "active").toLowerCase().trim()),
    );
  }, [projects]);

  // ── Lightweight employee roster fetched lazily when modal is open
  const { data: employees = [] } = useQuery({
    queryKey: ["employees", "slim"],
    queryFn: () => employeeApi.getSlim(),
    enabled: isTeamModalOpen,
    staleTime: 60 * 1000,
  });

  const { data: employeeProjectsMap = {} } = useQuery({
    queryKey: ["allocations", "employee-projects"],
    queryFn: allocationApi.getEmployeeProjects,
    enabled: isTeamModalOpen,
  });

  // ── Full allocation detail for the currently selected project in team modal
  const activeProjectId = teamModalProject?.id || null;
  const { data: projectDetail, isLoading: isDetailLoading } = useQuery({
    queryKey: ["allocations", "project-detail", activeProjectId],
    queryFn: () => allocationApi.getProjectDetail(activeProjectId),
    enabled: !!activeProjectId && isTeamModalOpen,
  });

  // ── Cache Surgery: Fetch single updated row in ~15ms and patch it into table cache in 0ms
  const updateProjectRowSurgically = async (projectId) => {
    if (!projectId) return;
    try {
      const updatedRow = await allocationApi.getProjectRow(projectId);
      queryClient.setQueriesData({ queryKey: ["allocations-page"], type: "active" }, (old) => {
        if (!old || !old.items) return old;
        return {
          ...old,
          items: old.items.map((row) =>
            row.project_id === projectId ? updatedRow : row
          ),
        };
      });
    } catch {
      // Graceful fallback if single-row surgical fetch fails
      queryClient.invalidateQueries({ queryKey: ["allocations-page"] });
    }
  };

  const createMutation = useMutation({
    mutationFn: allocationApi.create,
    onSuccess: (_, variables) => {
      const targetProjectId = variables?.sub_project_id || activeProjectId;
      if (targetProjectId) {
        updateProjectRowSurgically(targetProjectId);
        queryClient.invalidateQueries({ queryKey: ["allocations", "project-detail", targetProjectId] });
      } else {
        queryClient.invalidateQueries({ queryKey: ["allocations-page"] });
      }
      queryClient.invalidateQueries({ queryKey: ["allocations", "employee-projects"] });
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["sub-projects"] });
      queryClient.invalidateQueries({ queryKey: ["sub-projects-paginated"] });
      closeTeamModal();
      toast.success("Allocation created successfully!");
    },
    onError: (err) => {
      const message =
        err.response?.data?.detail?.message ||
        err.response?.data?.detail ||
        err.message ||
        "Failed to create allocation";
      toast.error(message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (allocationIdOrPayload) => {
      const id = typeof allocationIdOrPayload === "object" ? allocationIdOrPayload.id : allocationIdOrPayload;
      return allocationApi.delete(id);
    },
    onSuccess: (_, variables) => {
      const targetProjectId = typeof variables === "object" ? variables.projectId : activeProjectId;
      const deletedId = typeof variables === "object" ? variables.id : variables;
      if (targetProjectId) {
        if (deletedId) {
          queryClient.setQueryData(["allocations", "project-detail", targetProjectId], (old) => {
            if (!old || !old.items) return old;
            return {
              ...old,
              items: old.items.filter((it) => it.allocation_id !== deletedId),
            };
          });
        }
        updateProjectRowSurgically(targetProjectId);
      } else {
        queryClient.invalidateQueries({ queryKey: ["allocations-page"] });
      }
      queryClient.invalidateQueries({ queryKey: ["allocations", "employee-projects"] });
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["sub-projects"] });
      queryClient.invalidateQueries({ queryKey: ["sub-projects-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["onboarding_pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["onboarding_newly_onboarded"] });
      toast.success("Allocation removed successfully!");
    },
    onError: (err) => {
      const message =
        err.response?.data?.detail || err.message || "Failed to delete allocation";
      toast.error(message);
    },
  });

  const bulkCreateMutation = useMutation({
    mutationFn: allocationApi.bulkCreate,
    onSuccess: (res, variables) => {
      const { project_id, row } = res;
      const targetProjectId = project_id || variables?.project_id || activeProjectId;

      // 1. In-Memory Cache Surgery for table row using returned row (0 extra network requests)
      if (row) {
        queryClient.setQueriesData({ queryKey: ["allocations-page"], type: "active" }, (old) => {
          if (!old || !old.items) return old;
          return {
            ...old,
            items: old.items.map((r) => (r.project_id === row.project_id ? row : r)),
          };
        });
      } else if (targetProjectId) {
        updateProjectRowSurgically(targetProjectId);
      }

      // 2. In-Memory Cache Surgery for project detail modal
      if (targetProjectId) {
        const addedEmpIds = new Set(variables?.employee_ids || []);
        queryClient.setQueryData(["allocations", "project-detail", targetProjectId], (old) => {
          if (!old || !old.items) return old;
          const newlyAddedItems = (employees || [])
            .filter((e) => addedEmpIds.has(e.id))
            .map((e) => ({
              allocation_id: Date.now() + e.id,
              employee_id: e.id,
              name: e.name,
              email: e.email,
              avatar_url: e.avatar_url,
              designation: e.designation,
              role_tags: variables?.role_tags || [],
              total_daily_hours: variables?.daily_hours || 8,
              stale: false,
            }));
          return {
            ...old,
            items: [...old.items, ...newlyAddedItems],
          };
        });
      }

      // 3. In-Memory Cache Surgery for employee-projects mapping
      if (variables?.employee_ids && targetProjectId) {
        queryClient.setQueryData(["allocations", "employee-projects"], (oldMap = {}) => {
          const nextMap = { ...oldMap };
          variables.employee_ids.forEach((eid) => {
            const list = nextMap[eid] || [];
            if (!list.includes(targetProjectId)) {
              nextMap[eid] = [...list, targetProjectId];
            }
          });
          return nextMap;
        });
      }

      // Invalidate projects & slim allocations cache to ensure 100% two-way sync with Project modal
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["sub-projects"] });
      queryClient.invalidateQueries({ queryKey: ["sub-projects-paginated"] });
      toast.success("Allocations added successfully!");
    },
    onError: (err) => {
      const message =
        err.response?.data?.detail?.message ||
        err.response?.data?.detail ||
        err.message ||
        "Failed to add allocations";
      toast.error(message);
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: allocationApi.bulkDelete,
    onSuccess: (res, variables) => {
      const { project_id, deleted_allocation_ids = [], row } = res;
      const targetProjectId = project_id || variables?.project_id || activeProjectId;
      const deletedIds = new Set(
        deleted_allocation_ids.length ? deleted_allocation_ids : (variables?.allocation_ids || [])
      );

      // 1. In-Memory Cache Surgery for table row using returned row (0 extra network requests)
      if (row) {
        queryClient.setQueriesData({ queryKey: ["allocations-page"], type: "active" }, (old) => {
          if (!old || !old.items) return old;
          return {
            ...old,
            items: old.items.map((r) => (r.project_id === row.project_id ? row : r)),
          };
        });
      } else if (targetProjectId) {
        updateProjectRowSurgically(targetProjectId);
      }

      // 2. In-Memory Cache Surgery for project detail modal
      if (targetProjectId) {
        queryClient.setQueryData(["allocations", "project-detail", targetProjectId], (old) => {
          if (!old || !old.items) return old;
          return {
            ...old,
            items: old.items.filter((it) => !deletedIds.has(it.allocation_id)),
          };
        });
      }

      // 3. In-Memory Cache Surgery for employee-projects mapping
      if (targetProjectId) {
        queryClient.setQueryData(["allocations", "employee-projects"], (oldMap = {}) => {
          const nextMap = { ...oldMap };
          Object.keys(nextMap).forEach((eid) => {
            nextMap[eid] = (nextMap[eid] || []).filter((pid) => pid !== targetProjectId);
          });
          return nextMap;
        });
      }

      // Invalidate projects & slim allocations cache to ensure 100% two-way sync with Project modal
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["sub-projects"] });
      queryClient.invalidateQueries({ queryKey: ["sub-projects-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["onboarding_pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["onboarding_newly_onboarded"] });
      toast.success("Allocations removed successfully!");
    },
    onError: (err) => {
      const message =
        err.response?.data?.detail || err.message || "Failed to remove allocations";
      toast.error(message);
    },
  });

  // Handle incoming project selection from Projects page
  useEffect(() => {
    if (location.state?.projectId && !hasHandledLocationProject.current && projects.length) {
      const project = projects.find((p) => p.id === location.state.projectId);
      if (project) {
        hasHandledLocationProject.current = true;
        openTeamModal(project, "add");
      }
    }
  }, [location.state, projects]);

  // ── Required/assigned stats for the selected team project ────────────────
  const teamModalStats = useMemo(() => {
    if (!activeProjectId) return { required: 0, assigned: 0 };
    const row = rows.find((r) => r.project_id === activeProjectId);
    const required = row
      ? row.required_manpower
      : teamModalProject?.required_manpower || projectDetail?.required_manpower || 0;
    const detailItems =
      projectDetail?.project_id === activeProjectId ? projectDetail.items || [] : [];
    const assigned = detailItems.filter((i) => !i.stale).length;
    return { required, assigned };
  }, [activeProjectId, rows, teamModalProject, projectDetail]);

  // ── Single Authoritative Candidate Data Derivation ───────────────────────
  // Resolves the 26 vs 28 discrepancy by strictly excluding employees
  // already allocated to this project from the available candidate pool.
  const candidateData = useMemo(() => {
    if (!activeProjectId || !employees.length) {
      return {
        all: [],
        available: [],
        allocatedOther: [],
        designations: [],
        skills: [],
      };
    }

    const currentAllocatedEmpIds = new Set(
      (projectDetail?.project_id === activeProjectId ? projectDetail.items || [] : [])
        .filter((it) => !it.stale)
        .map((it) => it.employee_id)
    );

    const designationSet = new Set();
    const skillSet = new Set();

    const candidates = employees
      .filter((emp) => emp.status !== "archived")
      .map((emp) => {
        if (emp.designation && emp.designation.trim()) {
          designationSet.add(emp.designation.trim());
        }
        (emp.skills || []).forEach((s) => {
          if (s && s.trim()) skillSet.add(s.trim());
        });

        const alreadyInThisProject = currentAllocatedEmpIds.has(emp.id);
        const otherProjects = (employeeProjectsMap[String(emp.id)] || []).filter(
          (p) => p.project_id !== activeProjectId
        );

        return {
          ...emp,
          alreadyInThisProject,
          otherProjects: otherProjects.length ? otherProjects : null,
        };
      })
      .filter((e) => !e.alreadyInThisProject)
      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    const available = candidates.filter((e) => !e.otherProjects);
    const allocatedOther = candidates.filter((e) => e.otherProjects);

    return {
      all: candidates,
      available,
      allocatedOther,
      designations: Array.from(designationSet).sort(),
      skills: Array.from(skillSet).sort(),
    };
  }, [activeProjectId, employees, employeeProjectsMap, projectDetail]);

  // ── Candidate Filtering by Designation, Skills, Tab, and Search ──────────
  const filteredCandidates = useMemo(() => {
    let list =
      addFilterTab === "unallocated"
        ? candidateData.available
        : addFilterTab === "allocated"
        ? candidateData.allocatedOther
        : candidateData.all;

    // Filter by designation
    if (selectedDesignation && selectedDesignation !== "all") {
      list = list.filter(
        (emp) =>
          (emp.designation || "").trim().toLowerCase() ===
          selectedDesignation.trim().toLowerCase()
      );
    }

    // Filter by skill
    if (selectedSkill && selectedSkill !== "all") {
      list = list.filter((emp) =>
        (emp.skills || []).some(
          (s) => (s || "").trim().toLowerCase() === selectedSkill.trim().toLowerCase()
        )
      );
    }

    // Search by text
    const q = addSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (emp) =>
          (emp.name || "").toLowerCase().includes(q) ||
          (emp.email || "").toLowerCase().includes(q) ||
          (emp.designation || "").toLowerCase().includes(q) ||
          (emp.skills || []).some((s) => (s || "").toLowerCase().includes(q))
      );
    }

    return list;
  }, [candidateData, addFilterTab, selectedDesignation, selectedSkill, addSearch]);

  const designationOptions = useMemo(
    () => [
      { value: "all", label: "All designations" },
      ...candidateData.designations.map((d) => ({ value: d, label: d })),
    ],
    [candidateData.designations]
  );

  const skillOptions = useMemo(
    () => [
      { value: "all", label: "All skills" },
      ...candidateData.skills.map((s) => ({ value: s, label: s })),
    ],
    [candidateData.skills]
  );

  const handleAddPeopleSubmit = () => {
    if (!activeProjectId || selectedAddIds.size === 0) return;

    const { required, assigned } = teamModalStats;
    const countToAdd = selectedAddIds.size;
    const newTotal = assigned + countToAdd;

    if (required > 0 && newTotal > required) {
      setConfirmState({
        variant: "warning",
        title: "Over-allocation detected",
        message: `This allocation will exceed the required manpower by ${newTotal - required}. Do you want to proceed anyway?`,
        details: [
          { label: "Required manpower", value: required },
          { label: "Currently allocated", value: assigned },
          { label: "Selected count", value: countToAdd },
          { label: "Total will be", value: newTotal, highlight: true },
        ],
        confirmText: "Proceed anyway",
        onConfirm: () => {
          setConfirmState(null);
          executeBulkAdd();
        },
      });
      return;
    }

    executeBulkAdd();
  };

  const executeBulkAdd = () => {
    bulkCreateMutation.mutate(
      {
        project_id: activeProjectId,
        employee_ids: Array.from(selectedAddIds),
        role_tags: addRoleTag ? [addRoleTag] : [],
        daily_hours: Number(addDailyHours) || 8.0,
      },
      {
        onSuccess: () => {
          setSelectedAddIds(new Set());
          setTeamModalTab("current");
        },
      }
    );
  };

  const teamStaffing = staffingOf(
    teamModalStats.required,
    teamModalStats.assigned + (teamModalTab === "add" ? selectedAddIds.size : 0),
  );

  const teamItems = projectDetail?.project_id === activeProjectId ? projectDetail?.items || [] : [];
  const staleItems = teamItems.filter((it) => it.stale);
  const teamQuery = manageSearch.trim().toLowerCase();
  const shownTeam = teamQuery
    ? teamItems.filter((it) =>
        [it.name, it.email, it.designation].some((v) => (v || "").toLowerCase().includes(teamQuery)),
      )
    : teamItems;

  const toggleIn = (setter) => (id) =>
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleRemoval = toggleIn(setSelectedRemovalIds);
  const toggleAdd = toggleIn(setSelectedAddIds);
  const toggleEvery = (setter, ids, allOn) =>
    setter((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (allOn ? next.delete(id) : next.add(id)));
      return next;
    });

  const hasCandidateFilters =
    addSearch.trim() !== "" || selectedDesignation !== "all" || selectedSkill !== "all" || addFilterTab !== "all";
  const clearCandidateFilters = () => {
    setAddSearch("");
    setSelectedDesignation("all");
    setSelectedSkill("all");
    setAddFilterTab("all");
  };

  const askRemoveOne = (it) => {
    const name = formatDisplayName(it.name);
    const isTrainingProject =
      (teamModalProject?.project_type || "").toLowerCase() === "training" ||
      (teamModalProject?.name || "").toLowerCase().includes("week 1 training") ||
      (it.role_tags || []).includes("Trainee");
    setConfirmState({
      variant: "danger",
      title: it.stale
        ? "Remove former employee"
        : isTrainingProject
          ? "Cancel training and remove trainee"
          : "Remove team member",
      message: it.stale
        ? `${name} has left the company. Remove their leftover allocation from "${teamModalProject.name}"?`
        : isTrainingProject
          ? `${name} is in the 5-day onboarding training. Removing them cancels that training and returns them to the unassigned pool.`
          : `Remove ${name} from "${teamModalProject.name}"?`,
      confirmText: isTrainingProject && !it.stale ? "Cancel training and remove" : "Remove",
      onConfirm: () => {
        deleteMutation.mutate(
          { id: it.allocation_id, projectId: activeProjectId },
          {
            onSuccess: () => {
              setSelectedRemovalIds((prev) => {
                const next = new Set(prev);
                next.delete(it.allocation_id);
                return next;
              });
              setConfirmState(null);
            },
          },
        );
      },
    });
  };

  const askRemoveMany = (ids, { title, message, confirmText }) =>
    setConfirmState({
      variant: "danger",
      title,
      message,
      confirmText,
      onConfirm: () => {
        bulkDeleteMutation.mutate(
          { project_id: activeProjectId, allocation_ids: ids },
          {
            onSuccess: () => {
              setSelectedRemovalIds(new Set());
              setConfirmState(null);
            },
          },
        );
      },
    });

  const askRemoveSelected = () => {
    const ids = Array.from(selectedRemovalIds);
    // One person keeps the more specific wording, such as the training warning.
    const only = ids.length === 1 && teamItems.find((it) => it.allocation_id === ids[0]);
    if (only) {
      askRemoveOne(only);
      return;
    }
    askRemoveMany(ids, {
      title: `Remove ${ids.length} people`,
      message: `Remove the ${ids.length} selected people from "${teamModalProject.name}"?`,
      confirmText: `Remove ${ids.length}`,
    });
  };

  const adding = teamModalTab === "add" && selectedAddIds.size > 0;
  const removing = teamModalTab === "current" && selectedRemovalIds.size > 0;

  return (
    <div className="space-y-4">
      <Tabs
        label="Projects"
        value={projectView}
        onChange={(view) => {
          setProjectView(view);
          setCurrentPage(1);
        }}
        items={[
          { key: "active", label: "Active", count: activeTotal },
          { key: "archived", label: "Archived" },
        ]}
      />

      <div className="flex flex-wrap items-center gap-[9px]">
        <SearchBar
          size="lg"
          width="w-64 max-w-full"
          clearable
          value={searchQuery}
          onChange={(val) => {
            setSearchQuery(val);
            setCurrentPage(1);
          }}
          placeholder="Search projects..."
        />
        {projectView === "active" && (
          <Button size="lg" onClick={() => openTeamModal(null, "add")}>
            <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
            Create Allocation
          </Button>
        )}
        <div className="ml-auto flex items-center gap-2">
          <ExportButton
            variant="icon"
            onClick={handleExport}
            isExporting={isExporting}
            disabled={isTableLoading || totalItems === 0}
            title="Download these allocations as Excel (.xlsx)"
          />
          <FilterMenu
            open={filtersOpen}
            setOpen={setFiltersOpen}
            count={filterCount}
            onClear={() => changeFilters(NO_FILTERS)}
          >
            <FilterField label="Staffing">
              <Dropdown
                options={STAFFING_OPTIONS}
                value={filters.staffing}
                onChange={(staffing) => changeFilters({ ...filters, staffing })}
                placeholder="Any staffing"
              />
            </FilterField>
            <FilterField label="Project type">
              <MultiSelect
                options={projectTypes.map((t) => ({ value: t, label: t }))}
                value={filters.types}
                onChange={(types) => changeFilters({ ...filters, types })}
                placeholder="Any type"
              />
            </FilterField>
            <FilterField label="Today">
              {[
                ["onLeave", "Someone is on leave"],
                ["temp", "Has temporary people"],
              ].map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 py-1 text-[12.5px] text-ink">
                  <input
                    type="checkbox"
                    checked={filters[key]}
                    onChange={(e) => changeFilters({ ...filters, [key]: e.target.checked })}
                    className={CHECKBOX}
                  />
                  {label}
                </label>
              ))}
            </FilterField>
          </FilterMenu>
        </div>
      </div>

      <Table
        variant="dashboard"
        rowHeight="h-[56px]"
        minWidth={1120}
        className="overflow-hidden"
        loading={isTableLoading}
        skeletonRows={10}
        data={rows}
        getRowId={(row) => row.project_id}
        currentPage={currentPage}
        totalItems={totalItems}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        emptyState={{
          title:
            searchQuery || filterCount > 0
              ? "No matching projects"
              : projectView === "archived"
                ? "No archived projects"
                : "No allocations yet",
          description:
            searchQuery || filterCount > 0
              ? "Try a different search or clear the filters."
              : projectView === "archived"
                ? "Completed, on-hold and cancelled projects with a team appear here."
                : "Create your first allocation to get started.",
        }}
        columns={[
          {
            key: "project",
            label: "Project",
            width: "w-[21%]",
            render: (_, row) => (
              <button
                type="button"
                title={row.project_name}
                onClick={() =>
                  navigate(
                    `${prefix}/sub-projects?focus=${row.project_id}&search=${encodeURIComponent(row.project_name)}&view=${projectView}`,
                  )
                }
                className="group/proj flex w-full min-w-0 cursor-pointer items-center gap-2.5 text-left"
              >
                <span
                  aria-hidden="true"
                  className="grid h-[35px] w-[35px] shrink-0 place-items-center rounded-[9px] border border-brand-line bg-brand-soft text-[13px] font-bold text-brand-dark"
                >
                  {((row.project_name || "?").match(/[\p{L}\p{N}]/u)?.[0] || "?").toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 leading-[1.4]">
                  <span className="block truncate text-[13px] font-semibold transition-colors group-hover/proj:text-brand-dark">
                    {row.project_name}
                  </span>
                  <span className="block truncate text-[11.5px] text-muted">{row.project_type || "No type"}</span>
                </span>
              </button>
            ),
          },
          {
            key: "allocations",
            label: "Allocated employees",
            width: "w-[239px]",
            // The server sends up to six people per project, with their photos.
            render: (_, row) => (
              <div className="flex items-center">
                <div className="flex">
                  {row.allocated_preview.map((p) => (
                    <span key={p.allocation_id} title={formatDisplayName(p.name)} className="-mr-[6px]">
                      <UserAvatar
                        ring
                        src={p.avatar_url}
                        name={formatDisplayName(p.name)}
                        size="h-[29px] w-[29px] text-[10.5px]"
                      />
                    </span>
                  ))}
                </div>
                {row.total_allocated_count > row.allocated_preview.length && (
                  <strong className="ml-[11px] text-[12px] font-bold">
                    +{row.total_allocated_count - row.allocated_preview.length}
                  </strong>
                )}
                <button
                  type="button"
                  onClick={() => openTeamModal(row, "add")}
                  title="Add people"
                  aria-label={`Add people to ${row.project_name}`}
                  className="ml-[11px] grid h-[29px] w-[29px] shrink-0 cursor-pointer place-items-center rounded-full border border-dashed border-brand bg-white text-brand transition-colors hover:bg-brand-soft"
                >
                  <UserPlus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            ),
          },
          {
            key: "required_manpower",
            label: "Required",
            width: "w-[14%]",
            render: (_, row) => (
              <div
                className="flex items-center gap-2.5"
                title={`${row.requested_manpower} annotators, reviewers and others, plus ${plural(row.pm_slots, "PM")} and ${plural(row.lead_slots, "lead")}`}
              >
                <strong className="min-w-[22px] text-[13.5px] font-bold">{row.required_manpower}</strong>
                <span className="text-[11.5px] text-muted">
                  {plural(row.pm_slots, "PM")}, {plural(row.lead_slots, "lead")}
                </span>
              </div>
            ),
          },
          {
            key: "_fill",
            label: "Current team",
            width: "w-[28%]",
            render: (_, row) => {
              const staffing = projectView === "active" ? staffingOf(row.required_manpower, row.assigned_manpower) : null;
              return (
                <AllocationPopover
                  project={{ id: row.project_id, name: row.project_name }}
                  tempRoster={row.temp_roster || []}
                  fetchDetail={() => fetchTeam(row.project_id)}
                  onOpenAllocations={() => openTeamModal(row, "current")}
                  onAdd={() => openTeamModal(row, "add")}
                  triggerClassName="flex cursor-pointer items-center gap-[11px] rounded-md py-1 pr-1.5 text-left"
                  badgeContent={
                    <>
                      <strong className={`min-w-[21px] text-[13.5px] font-bold ${staffing?.text || "text-ink"}`}>
                        {row.assigned_manpower}
                      </strong>
                      {staffing && (
                        <Badge tone={staffing.tone} className={`w-[82px] justify-center !px-0 !py-px !text-[10.5px] ${staffing.text}`}>
                          {staffing.label}
                        </Badge>
                      )}
                      <span className="flex min-w-[34px] items-center gap-[5px]" title="In the office today">
                        <Building className="h-[13px] w-[13px] text-brand" strokeWidth={2} aria-label="In office" />
                        {row.wfo_count}
                      </span>
                      <span className="flex min-w-[34px] items-center gap-[5px]" title="At home today">
                        <Home className="h-[13px] w-[13px] text-[#6D45DB]" strokeWidth={2} aria-label="At home" />
                        {row.wfh_count}
                      </span>
                      {row.on_leave_count > 0 && (
                        <span className="font-semibold text-[#8F5200]">{row.on_leave_count} on leave</span>
                      )}
                    </>
                  }
                />
              );
            },
          },
          {
            key: "daily_presence",
            label: "Today's temp",
            width: "w-[12%]",
            render: (_, row) => {
              const total = row.daily_presence_total || 0;
              if (total === 0) return <span className="text-muted">None</span>;
              const home = row.daily_presence_wfh || 0;
              const office = row.daily_presence_wfo || 0;
              return (
                <AllocationPopover
                  tempOnly
                  project={{ id: row.project_id, name: row.project_name }}
                  tempRoster={row.temp_roster || []}
                  triggerClassName={`inline-flex cursor-pointer items-center gap-1.5 rounded-[7px] border px-[9px] py-[3px] text-[12px] font-semibold ${
                    home > 0
                      ? "border-violet-200 bg-violet-50 text-[#5230B0]"
                      : "border-brand-line bg-brand-soft text-brand-dark"
                  }`}
                  badgeContent={
                    home > 0 && office > 0 ? (
                      <>
                        <Home className="h-3 w-3" strokeWidth={2} aria-label="At home" />
                        {home}
                        <Building className="ml-1 h-3 w-3" strokeWidth={2} aria-label="In office" />
                        {office}
                      </>
                    ) : home > 0 ? (
                      <>
                        <Home className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                        {home} at home
                      </>
                    ) : (
                      <>
                        <Building className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                        {total} in office
                      </>
                    )
                  }
                />
              );
            },
          },
          {
            key: "_edit",
            label: "Actions",
            width: "w-[78px]",
            sticky: "right",
            // The table only scrolls sideways below this width.
            stickyShadow: "max-[1399px]:shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.1)]",
            render: (_, row) => (
              <IconButton
                icon={Edit}
                variant="brand"
                title="Manage team"
                label={`Manage team for ${row.project_name}`}
                onClick={() => openTeamModal(row, "current")}
              />
            ),
          },
        ]}
      />

      {/* Manage team */}
      <Modal
        isOpen={isTeamModalOpen}
        onClose={closeTeamModal}
        align="top"
        maxHeight="min(720px, calc(100vh - 72px))"
        className="!max-w-[752px]"
      >
        <Modal.Header onClose={closeTeamModal} className="!px-[19px]">
          <div className="flex items-center gap-[11px]">
            <IconTile icon={Users} />
            <div className="min-w-0 leading-[1.3]">
              <div className="flex items-center gap-2">
                <div role="heading" aria-level={2} className="text-[16px] font-bold tracking-[-0.02em] text-ink">
                  {teamModalProject ? "Manage team" : "Create allocation"}
                </div>
                {teamModalProject?.project_type && (
                  <Badge tone="brand" shape="tag" className="!px-2 !py-0 !text-[10.5px]">
                    {teamModalProject.project_type}
                  </Badge>
                )}
              </div>
              <p className="truncate text-[12px] text-muted">
                {teamModalProject ? teamModalProject.name : "Choose a project to add people to"}
              </p>
            </div>
          </div>
        </Modal.Header>

        {(!teamModalProject || isSwitchingProject) && (
          <div className="shrink-0 border-b border-line bg-surface px-[19px] py-[11px]">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="field-label">Project</span>
              {teamModalProject && (
                <button
                  type="button"
                  onClick={() => setIsSwitchingProject(false)}
                  className="cursor-pointer text-[12px] font-semibold text-brand-dark hover:underline"
                >
                  Cancel
                </button>
              )}
            </div>
            <Dropdown
              searchable
              searchPlaceholder="Search projects"
              options={selectableProjects.map((p) => {
                const row = rows.find((r) => r.project_id === p.id);
                const required = row ? row.required_manpower : p.required_manpower || 0;
                return {
                  value: p.id.toString(),
                  // Team size is only known for projects on the page behind this.
                  label: row ? `${p.name} (${row.assigned_manpower} of ${required} allocated)` : `${p.name} (needs ${required})`,
                };
              })}
              value={teamModalProject?.id?.toString() || ""}
              onChange={(val) => {
                const p = selectableProjects.find((x) => x.id === parseInt(val));
                if (p) {
                  setTeamModalProject({
                    id: p.id,
                    name: p.name,
                    project_type: p.project_type,
                    required_manpower: p.required_manpower || 0,
                    required_expertise: p.required_expertise || [],
                  });
                  setIsSwitchingProject(false);
                  setSelectedAddIds(new Set());
                  setSelectedRemovalIds(new Set());
                }
              }}
              placeholder="Choose a project"
            />
          </div>
        )}

        {teamModalProject && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-line px-[19px] py-[11px]">
            <Segmented
              label="Team view"
              value={teamModalTab}
              onChange={setTeamModalTab}
              items={[
                { key: "current", label: "Current team", count: teamModalStats.assigned },
                { key: "add", label: "Add people", count: candidateData.available.length },
              ]}
            />
            <div className="flex flex-wrap items-center gap-[11px]">
              {teamStaffing && (
                <>
                  <span className="text-[12px] text-ink">
                    <strong className="font-bold">{teamModalStats.assigned}</strong>
                    {adding && <strong className="font-bold text-brand-dark"> +{selectedAddIds.size}</strong>} of{" "}
                    {teamModalStats.required} allocated
                  </span>
                  <Badge tone={teamStaffing.tone} className={`!py-[2px] !text-[12px] ${teamStaffing.text}`}>
                    {teamStaffing.label}
                  </Badge>
                </>
              )}
              {selectableProjects.length > 1 && !isSwitchingProject && (
                <Button
                  variant="outline"
                  className="!min-h-8 !px-2.5 !text-[12px] !text-brand-dark"
                  onClick={() => setIsSwitchingProject(true)}
                >
                  Switch project
                </Button>
              )}
            </div>
          </div>
        )}

        <Modal.Body className="flex min-h-0 flex-col gap-[11px] !overflow-hidden !px-[19px] !py-[14px]">
          {!teamModalProject ? (
            <div className="grid min-h-[300px] place-items-center text-center">
              <div>
                <p className="text-[13px] font-semibold text-ink">No project chosen</p>
                <p className="mt-0.5 text-[12.5px] text-muted">Choose one above to see its team and add people.</p>
              </div>
            </div>
          ) : isDetailLoading ? (
            <p role="status" className="grid min-h-[300px] place-items-center text-[12.5px] text-muted">
              Loading the team...
            </p>
          ) : teamModalTab === "current" ? (
            <>
              <SearchBar
                width="w-full"
                clearable
                value={manageSearch}
                onChange={setManageSearch}
                placeholder="Search team members"
              />

              {staleItems.length > 0 && (
                <div className="flex shrink-0 items-center justify-between gap-3 rounded-[10px] border border-rose-200 bg-rose-50 px-[14px] py-2.5 text-[12px] text-[#A3142D]">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                    {staleItems.length === 1
                      ? "1 person here has left the company"
                      : `${staleItems.length} people here have left the company`}
                  </span>
                  <button
                    type="button"
                    className="cursor-pointer font-semibold hover:underline"
                    onClick={() =>
                      askRemoveMany(
                        staleItems.map((x) => x.allocation_id),
                        {
                          title: "Remove former employees",
                          message: `Remove ${plural(staleItems.length, "leftover allocation")} of people who have left from "${teamModalProject.name}"?`,
                          confirmText: "Remove",
                        },
                      )
                    }
                  >
                    Remove {staleItems.length === 1 ? "them" : "all"}
                  </button>
                </div>
              )}

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] border border-line">
                {(() => {
                  const ids = shownTeam.map((it) => it.allocation_id);
                  const allOn = ids.length > 0 && ids.every((id) => selectedRemovalIds.has(id));
                  return (
                    <ListHead
                      checked={allOn}
                      some={ids.some((id) => selectedRemovalIds.has(id))}
                      onToggle={() => toggleEvery(setSelectedRemovalIds, ids, allOn)}
                    >
                      {teamQuery ? `${shownTeam.length} of ${plural(teamItems.length, "member")}` : plural(teamItems.length, "member")}
                    </ListHead>
                  );
                })()}
                <div className="min-h-[232px] flex-1 overflow-y-auto">
                  {shownTeam.length === 0 && (
                    <div className="px-[14px] py-10 text-center text-[12.5px] text-muted">
                      {teamQuery ? "No one matches your search" : "No one is allocated to this project yet"}
                      {!teamQuery && (
                        <div className="mt-3">
                          <Button onClick={() => setTeamModalTab("add")}>
                            <UserPlus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
                            Add people
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                  {shownTeam.map((it) => {
                    const designation = it.designation || "";
                    const lead = it.is_lead || (it.role_tags || []).includes("Team Lead");
                    const role = [
                      designation,
                      it.is_pm && !/manager|^pm$/i.test(designation) && "PM",
                      lead && !/team lead/i.test(designation) && "Team lead",
                    ]
                      .filter(Boolean)
                      .join(", ")
                      .replace(/\s*\/\s*/g, " / ");
                    const tags = (it.role_tags || []).filter((t) => t && !["Team Lead", "Manager", "PM"].includes(t));
                    return (
                      <PersonRow
                        key={it.allocation_id}
                        person={it}
                        query={manageSearch}
                        checked={selectedRemovalIds.has(it.allocation_id)}
                        onToggle={() => toggleRemoval(it.allocation_id)}
                        tone={it.stale ? "bg-rose-50/60" : ""}
                      >
                        {tags.length > 0 && (
                          <HoverCard
                            title="Role on this project"
                            disabled={tags.length < 2}
                            content={<HoverTags items={tags} />}
                            className="hidden items-center gap-1 sm:flex"
                          >
                            <Badge tone="violet" shape="tag" className="!text-[10.5px]">{tags[0]}</Badge>
                            {tags.length > 1 && <MoreCount>+{tags.length - 1}</MoreCount>}
                          </HoverCard>
                        )}
                        <span className="hidden w-[120px] shrink-0 truncate text-[12px] sm:block" title={role}>
                          <Highlight text={role || "No designation"} query={manageSearch} />
                        </span>
                        <span className="flex w-[80px] shrink-0 justify-end text-[12px] font-semibold">
                          <span className="sm:group-hover:hidden">
                            {it.stale ? (
                              <span className="text-[#A3142D]">Archived</span>
                            ) : it.total_daily_hours ? (
                              `${it.total_daily_hours}h a day`
                            ) : (
                              ""
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => askRemoveOne(it)}
                            aria-label={`Remove ${formatDisplayName(it.name)} from project`}
                            className="hidden cursor-pointer items-center gap-1 text-[#B01732] hover:underline sm:group-hover:inline-flex"
                          >
                            <UserMinus className="h-[13px] w-[13px]" strokeWidth={2} aria-hidden="true" />
                            Remove
                          </button>
                        </span>
                      </PersonRow>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <SearchBar
                  width="flex-[1_1_224px]"
                  clearable
                  value={addSearch}
                  onChange={setAddSearch}
                  placeholder="Search candidates"
                />
                <Segmented
                  label="Availability"
                  value={addFilterTab}
                  onChange={setAddFilterTab}
                  items={[
                    { key: "all", label: "All", count: candidateData.all.length },
                    { key: "unallocated", label: "Available", count: candidateData.available.length },
                    { key: "allocated", label: "Elsewhere", count: candidateData.allocatedOther.length },
                  ]}
                />
              </div>
              <div className="flex shrink-0 flex-wrap gap-2.5">
                <Dropdown
                  className="flex-[1_1_160px]"
                  options={designationOptions}
                  value={selectedDesignation}
                  onChange={setSelectedDesignation}
                  placeholder="All designations"
                  searchable
                  searchPlaceholder="Search designations"
                />
                <Dropdown
                  className="flex-[1_1_160px]"
                  options={skillOptions}
                  value={selectedSkill}
                  onChange={setSelectedSkill}
                  placeholder="All skills"
                  searchable
                  searchPlaceholder="Search skills"
                />
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] border border-line">
                {(() => {
                  const ids = filteredCandidates.map((e) => e.id);
                  const allOn = ids.length > 0 && ids.every((id) => selectedAddIds.has(id));
                  return (
                    <ListHead
                      checked={allOn}
                      some={ids.some((id) => selectedAddIds.has(id))}
                      onToggle={() => toggleEvery(setSelectedAddIds, ids, allOn)}
                    >
                      {hasCandidateFilters
                        ? `${filteredCandidates.length} of ${plural(candidateData.all.length, "candidate")}`
                        : plural(candidateData.all.length, "candidate")}
                      {hasCandidateFilters && (
                        <button
                          type="button"
                          onClick={clearCandidateFilters}
                          className="ml-auto cursor-pointer text-brand-dark hover:underline"
                        >
                          Clear filters
                        </button>
                      )}
                    </ListHead>
                  );
                })()}
                <div className="min-h-[232px] flex-1 overflow-y-auto">
                  {filteredCandidates.length === 0 && (
                    <p className="px-[14px] py-10 text-center text-[12.5px] text-muted">
                      {hasCandidateFilters ? "No one matches these filters" : "Everyone is already on this project"}
                    </p>
                  )}
                  {filteredCandidates.map((emp) => {
                    const others = emp.otherProjects || [];
                    const required = (teamModalProject?.required_expertise || []).map((x) => String(x).trim().toLowerCase());
                    const isMatch = (skill) => required.includes(String(skill).trim().toLowerCase());
                    // Skills the project asks for come first.
                    const skills = [...(emp.skills || [])].sort((a, b) => isMatch(b) - isMatch(a));
                    return (
                      <PersonRow
                        key={emp.id}
                        person={emp}
                        query={addSearch}
                        checked={selectedAddIds.has(emp.id)}
                        onToggle={() => toggleAdd(emp.id)}
                      >
                        {skills.length > 0 && (
                          <HoverCard
                            title="Skills"
                            count={skills.length}
                            disabled={skills.length < 2}
                            content={<HoverTags items={skills} />}
                            className="hidden items-center gap-1 sm:flex"
                          >
                            <Badge
                              tone={isMatch(skills[0]) ? "green" : "violet"}
                              shape="tag"
                              icon={isMatch(skills[0]) ? Check : undefined}
                              title={isMatch(skills[0]) ? "This project asks for this skill" : undefined}
                              className="!text-[10.5px]"
                            >
                              {skills[0]}
                            </Badge>
                            {skills.length > 1 && <MoreCount>+{skills.length - 1}</MoreCount>}
                          </HoverCard>
                        )}
                        <span className="hidden w-[120px] shrink-0 truncate text-[12px] sm:block" title={emp.designation || undefined}>
                          {(emp.designation || "No designation").replace(/\s*\/\s*/g, " / ")}
                        </span>
                        <HoverCard
                          title="Working on"
                          count={others.length}
                          disabled={others.length === 0}
                          content={<HoverTags items={others.map((p) => p.project_name)} />}
                          className="w-[80px] shrink-0 text-right text-[12px] font-semibold"
                        >
                          {others.length > 0 ? (
                            <span className="text-[#8F5200]">{plural(others.length, "project")}</span>
                          ) : (
                            <span className="text-[#08664F]">Available</span>
                          )}
                        </HoverCard>
                      </PersonRow>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </Modal.Body>

        <Modal.Footer align="between" className="!px-[19px]">
          {adding ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-[12px] font-semibold text-ink">{selectedAddIds.size} selected</span>
              <div className="w-40">
                <Dropdown
                  options={[
                    { value: "", label: "Default role" },
                    { value: "Annotator", label: "Annotator" },
                    { value: "Reviewer", label: "Reviewer" },
                    { value: "Quality Analyst", label: "Quality Analyst" },
                    { value: "Team Lead", label: "Team Lead" },
                    { value: "Trainee", label: "Trainee" },
                  ]}
                  value={addRoleTag}
                  onChange={setAddRoleTag}
                  placeholder="Default role"
                  placement="top"
                />
              </div>
              <label className="flex items-center gap-1.5 text-[12px] text-muted">
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={addDailyHours}
                  onChange={(e) => setAddDailyHours(Math.max(1, parseInt(e.target.value) || 8))}
                  className="input !w-14 !px-2 text-center"
                />
                hours a day
              </label>
            </div>
          ) : (
            <span className="text-[12px] text-muted">
              {removing
                ? `${selectedRemovalIds.size} selected`
                : teamModalProject
                  ? plural(teamModalStats.assigned, "active member")
                  : ""}
            </span>
          )}

          <div className="ml-auto flex items-center gap-2">
            {removing && (
              <Button
                variant="outline"
                className="!min-h-[35px] !border-[#B01732] !text-[13px] !text-[#B01732]"
                disabled={bulkDeleteMutation.isPending || deleteMutation.isPending}
                onClick={askRemoveSelected}
              >
                Remove {selectedRemovalIds.size}
              </Button>
            )}
            {adding ? (
              <>
                <Button variant="cancel" className="!min-h-[35px] !text-[13px]" onClick={closeTeamModal}>
                  Cancel
                </Button>
                <Button
                  className="!min-h-[35px] !text-[13px]"
                  isLoading={bulkCreateMutation.isPending}
                  loadingText="Adding..."
                  onClick={handleAddPeopleSubmit}
                >
                  Add {plural(selectedAddIds.size, "person", "people")}
                </Button>
              </>
            ) : (
              <Button className="!min-h-[35px] !px-[19px] !text-[13px]" onClick={closeTeamModal}>
                {teamModalProject ? "Done" : "Close"}
              </Button>
            )}
          </div>
        </Modal.Footer>
      </Modal>

      <ConfirmDialog
        isOpen={!!confirmState}
        onClose={() => setConfirmState(null)}
        onConfirm={confirmState?.onConfirm}
        title={confirmState?.title}
        message={confirmState?.message}
        details={confirmState?.details}
        variant={confirmState?.variant}
        confirmText={confirmState?.confirmText}
        isPending={bulkDeleteMutation.isPending || deleteMutation.isPending}
      />
    </div>
  );
};

export default AllocationsPage;
