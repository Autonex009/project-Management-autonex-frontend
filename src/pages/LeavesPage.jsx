/* eslint-disable react/prop-types */
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  AlertCircle,
  ArrowUpDown,
  BarChart3,
  Calendar,
  CheckCircle,
  FileText,
  Home,
  Plus,
  RotateCcw,
  Siren,
  Trash2,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { employeeApi, leaveApi, wfhApi } from "../services/api";
import usePageStateStore from "../store/usePageStateStore";
import { usePageScroll } from "../hooks/usePageScroll";
import EmployeeKPIPanel from "../components/EmployeeKPIPanel";
import LeaveCalendar from "../components/LeaveCalendar";
import { AddLeaveDialog, AddWfhDialog, RemarkDialog } from "../components/leaves/LeaveDialogs";
import { LeaveTypeTag, dayCount, decisionNote, longDate } from "../components/leaves/leaveFormat";
import Button from "../components/ui/Button";
import ChoiceMenu from "../components/ui/ChoiceMenu";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import Dropdown from "../components/ui/Dropdown";
import ExportButton from "../components/ui/ExportButton";
import FilterMenu, { FilterField } from "../components/ui/FilterMenu";
import FlagChip from "../components/ui/FlagChip";
import { LEAVE_STATUS_TEXT } from "../components/ui/LeaveStatusText";
import OverLimitHoverCard from "../components/ui/OverLimitHoverCard";
import ReasonPopover, { ReasonText } from "../components/ui/ReasonPopover";
import RowActionMenu from "../components/ui/RowActionMenu";
import RangeCalendar from "../components/ui/RangeCalendar";
import SearchBar from "../components/ui/SearchBar";
import Table from "../components/ui/Table";
import Tabs from "../components/ui/Tabs";
import Toggle from "../components/ui/Toggle";
import UserAvatar from "../components/ui/UserAvatar";
import { getEndDateValidationMessage, isEndDateBeforeStartDate } from "../utils/dateValidation";
import { formatDisplayName } from "../utils/displayName";
import { downloadExcel } from "../utils/downloadExcel";
import { checkHalfDayTiming } from "../utils/halfDayTiming";
import {
  getLeaveTypeLabel,
  getWorkingDayCount,
  recordLeaveApplication,
  resolveLeaveAppliedDate,
  validateConsecutiveLeaves,
} from "../utils/leaveTypes";

// The keys are used in links (?tab=WFH Requests), so only the labels follow the design.
const LEAVES = "Leave List";
const WFH = "WFH Requests";
const KPI = "Employee KPI";
const TAB_ITEMS = [
  { key: "Calendar", label: "Calendar", icon: Calendar },
  { key: LEAVES, label: "Leave list", icon: FileText },
  { key: WFH, label: "WFH requests", icon: Home },
  { key: KPI, label: "Employee KPI", icon: BarChart3 },
];
const TABS = TAB_ITEMS.map((t) => t.key);

const PAGE_KEY = "leaves";
const PAGE_SIZE = 10;
const NEW_LIST = { searchQuery: "", statusFilter: "all", todayOnly: false, dateFrom: "", dateTo: "", dateSort: "", currentPage: 1 };

const STATUS_OPTIONS = [
  { value: "all", label: "Any status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const LISTS = {
  [LEAVES]: {
    api: leaveApi,
    queryKey: "leaves-page",
    placeholder: "Search leaves...",
    todayLabel: "On leave today",
    noun: "leaves",
    file: "leaves.xlsx",
    // Every request that touches the picked days, in the same shape as a page row.
    getDated: (from, to) => leaveApi.getAll({ start_date: from, end_date: to }),
    datedKey: (from, to) => [from, to],
    idOf: (lv) => lv.leave_id,
    startOf: (lv) => lv.start_date,
    searchIn: (lv) => lv.leave_type,
    sorts: [
      { value: "", label: "Newest request" },
      { value: "asc", label: "Start date, earliest first" },
      { value: "desc", label: "Start date, latest first" },
    ],
  },
  [WFH]: {
    api: wfhApi,
    queryKey: "wfh-page",
    placeholder: "Search WFH requests...",
    todayLabel: "Working from home today",
    noun: "WFH requests",
    file: "wfh_requests.xlsx",
    // The server has no date range for these, so one download serves every range.
    getDated: () => wfhApi.getAll(),
    datedKey: () => [],
    idOf: (w) => w.id,
    startOf: (w) => w.wfh_date,
    searchIn: (w) => w.reason,
    // The server already lists the latest date first.
    sorts: [
      { value: "", label: "Latest date first" },
      { value: "asc", label: "Earliest date first" },
    ],
  },
};

const listParams = ({ searchQuery, statusFilter, todayOnly, dateSort }) => ({
  search: searchQuery.trim() || undefined,
  status: statusFilter,
  today_only: todayOnly,
  sort: dateSort || undefined,
});

// The page endpoints cannot filter by date. With dates picked, the requests come from
// `getDated` and this applies the same search, status and order the server would.
const pickDated = (rows, config, { searchQuery, statusFilter, dateFrom, dateTo, dateSort }, employeeName) => {
  const { idOf, startOf, searchIn } = config;
  const term = searchQuery.trim().toLowerCase();
  const has = (text) => (text || "").toLowerCase().includes(term);
  const picked = rows.filter(
    (row) =>
      startOf(row) &&
      startOf(row) <= dateTo &&
      (row.end_date || startOf(row)) >= dateFrom &&
      (statusFilter === "all" || (row.status || "pending") === statusFilter) &&
      (!term || has(employeeName(row)) || has(searchIn(row))),
  );
  if (config.queryKey === "leaves-page" && !dateSort) return picked.sort((a, b) => idOf(b) - idOf(a));
  const way = dateSort === "asc" ? 1 : -1;
  return picked.sort((a, b) => way * startOf(a).localeCompare(startOf(b)) || idOf(b) - idOf(a));
};

// The page endpoints give at most 100 rows, so a download reads them a few at a time.
const fetchEveryRow = async (api, params) => {
  const read = (page) => api.getPage({ ...params, page, page_size: 100 });
  const first = await read(1);
  const pages = Math.ceil((first.total_items ?? first.total ?? 0) / 100);
  const rows = [...(first.items || [])];
  for (let page = 2; page <= pages; page += 4) {
    const batch = await Promise.all(
      Array.from({ length: Math.min(4, pages - page + 1) }, (_, i) => read(page + i)),
    );
    batch.forEach((r) => rows.push(...(r.items || [])));
  }
  return rows;
};

const Person = ({ employee, name, note, flags }) => (
  <div className="flex min-w-0 items-center gap-2.5">
    <UserAvatar src={employee?.avatar_url} name={name} size="lg" />
    <div className="min-w-0 leading-[1.4]">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-[13px] font-semibold" title={name}>
          {name}
        </span>
        {flags}
      </div>
      {note && (
        <p className="truncate text-[11.5px] text-muted" title={note}>
          {note}
        </p>
      )}
    </div>
  </div>
);

const DateText = ({ value }) => longDate(value) || <span className="text-faint">Not recorded</span>;

const LeavesPage = () => {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const queryParam = searchParams.get("q");

  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const role = localStorage.getItem("role") || user.role || "";
  const isPrivileged = ["admin", "hr", "pm", "team_lead"].includes(role);
  const minDate = isPrivileged ? undefined : format(new Date(), "yyyy-MM-dd");

  // ── View state, kept per tab between visits ──────────────────────────────
  const { getPageState, setPageState } = usePageStateStore();
  const [activeTab, setActiveTab] = useState(TABS.includes(tabParam) ? tabParam : "Calendar");
  const [lists, setLists] = useState({ [LEAVES]: NEW_LIST, [WFH]: NEW_LIST });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const restore = () => {
      const saved = getPageState(PAGE_KEY);
      // A link wins over what was open last time.
      const tab = [tabParam, saved.activeTab, "Calendar"].find((t) => TABS.includes(t));
      const next = {};
      Object.keys(LISTS).forEach((key) => {
        next[key] = { ...NEW_LIST, ...saved.tabs?.[key] };
        if (!LISTS[key].sorts.some((s) => s.value === next[key].dateSort)) next[key].dateSort = "";
      });
      if (queryParam != null && next[tab]) next[tab] = { ...next[tab], searchQuery: queryParam, currentPage: 1 };
      setActiveTab(tab);
      setLists(next);
      setReady(true);
    };
    if (usePageStateStore.persist.hasHydrated()) {
      restore();
      return undefined;
    }
    return usePageStateStore.persist.onFinishHydration(restore);
  }, [tabParam, queryParam, getPageState]);

  useEffect(() => {
    if (ready) setPageState(PAGE_KEY, { activeTab, tabs: lists });
  }, [ready, activeTab, lists, setPageState]);

  usePageScroll(`leaves:${activeTab}`);

  const config = LISTS[activeTab];
  const view = lists[activeTab] || NEW_LIST;
  const setView = (patch, tab = activeTab) => setLists((all) => ({ ...all, [tab]: { ...all[tab], ...patch } }));
  // A new search, filter or order starts again from page 1.
  const changeView = (patch) => setView({ ...patch, currentPage: 1 });
  const filterCount = (view.statusFilter !== "all" ? 1 : 0) + (view.todayOnly ? 1 : 0) + (view.dateFrom ? 1 : 0);

  const [settledSearch, setSettledSearch] = useState("");
  const lastTab = useRef(null);
  useEffect(() => {
    // Wait for a pause in typing, but show another tab's own search at once.
    const wait = lastTab.current === activeTab ? 300 : 0;
    lastTab.current = activeTab;
    const timer = setTimeout(() => setSettledSearch(view.searchQuery), wait);
    return () => clearTimeout(timer);
  }, [activeTab, view.searchQuery]);

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [adding, setAdding] = useState(null); // "leave" | "wfh"
  const [remarkFor, setRemarkFor] = useState(null); // { kind, id, name }
  const [deleteTarget, setDeleteTarget] = useState(null); // { kind, id, message }

  // ── Data ─────────────────────────────────────────────────────────────────
  const isPmOrLead = user.role === "pm" || user.role === "team_lead";
  const { data: employees = [], isLoading: employeesLoading } = useQuery({
    queryKey: ["employees", { team_only: isPmOrLead }],
    queryFn: () => employeeApi.getAll({ team_only: isPmOrLead }),
  });
  const employeeById = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees]);
  const activeEmployees = employees.filter((e) => e.status === "active");
  const nameOf = (id, given) => formatDisplayName(given || employeeById.get(id)?.name) || `Employee #${id}`;

  const dated = !!config && !!view.dateFrom;
  const params = listParams({ ...view, searchQuery: settledSearch });
  const pageQuery = useQuery({
    queryKey: [config?.queryKey, view.currentPage, params],
    queryFn: () => config.api.getPage({ page: view.currentPage, page_size: PAGE_SIZE, ...params }),
    enabled: ready && !!config && !dated,
    // Keeps the page count in place while the next page loads, never another tab's rows.
    placeholderData: (previous, query) =>
      query?.queryKey[0] === config?.queryKey ? keepPreviousData(previous) : undefined,
  });
  const datedQuery = useQuery({
    queryKey: [config?.queryKey, "dates", ...(dated ? config.datedKey(view.dateFrom, view.dateTo) : [])],
    queryFn: async () => ({ items: await config.getDated(view.dateFrom, view.dateTo) }),
    enabled: ready && dated,
  });
  const datedRows = (search) =>
    pickDated(
      datedQuery.data?.items || [],
      config,
      { ...view, searchQuery: search },
      (row) => employeeById.get(row.employee_id)?.name || row.employee_name,
    );
  const { data: pageData, isLoading: pageLoading } = dated ? datedQuery : pageQuery;
  const isPlaceholderData = !dated && pageQuery.isPlaceholderData;
  const everyDated = dated ? datedRows(settledSearch) : [];
  const rows = dated
    ? everyDated.slice((view.currentPage - 1) * PAGE_SIZE, view.currentPage * PAGE_SIZE)
    : pageData?.items || [];
  const totalItems = dated ? everyDated.length : (pageData?.total_items ?? pageData?.total ?? 0);
  const listLoading = !ready || pageLoading || isPlaceholderData || employeesLoading;

  // Deleting or deciding the last row of the last page leaves it empty: step back.
  const lastPage = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  useEffect(() => {
    if (config && pageData && !isPlaceholderData && view.currentPage > lastPage) {
      setLists((all) => ({ ...all, [activeTab]: { ...all[activeTab], currentPage: lastPage } }));
    }
  }, [config, pageData, isPlaceholderData, view.currentPage, lastPage, activeTab]);

  const { data: allLeaves = [], isLoading: allLeavesLoading } = useQuery({
    queryKey: ["leaves"],
    queryFn: leaveApi.getAll,
    enabled: activeTab === KPI,
  });
  const { data: allWfhRequests = [], isLoading: allWfhLoading } = useQuery({
    queryKey: ["wfh"],
    queryFn: () => wfhApi.getAll(),
    enabled: activeTab === KPI,
  });

  // ── Changes ──────────────────────────────────────────────────────────────
  const refresh = (...keys) => keys.forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
  const refreshLeaves = () => refresh("leaves-page", "leaves", "leaves-all-details", "leave-calendar", "dashboard-kpis");
  const refreshWfh = () => refresh("wfh-page", "wfh", "wfh-all-details", "leave-calendar", "dashboard-kpis");
  const failed = (fallback) => (err) => {
    const detail = err.response?.data?.detail;
    toast.error(typeof detail === "string" ? detail : detail?.[0]?.msg || fallback);
  };

  // Show the decision in the open list at once, without waiting for the reload.
  const showDecision = (res, decided) => {
    const patch = (lv) =>
      lv.leave_id === res.leave_id
        ? {
            ...lv,
            status: res.status,
            razorpay_applied: decided ? res.razorpay_applied : false,
            approved_by_name: decided ? user.name : null,
          }
        : lv;
    queryClient.setQueryData(["leaves"], (old) => old?.map(patch));
    queryClient.setQueriesData({ queryKey: ["leaves-page"] }, (old) =>
      old?.items ? { ...old, items: old.items.map(patch) } : old,
    );
  };

  // Approving or rejecting takes one off the dashboard's "to review" count straight away.
  const countReviewed = {
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["dashboard-kpis"] });
      const previousKpis = queryClient.getQueryData(["dashboard-kpis"]);
      queryClient.setQueryData(["dashboard-kpis"], (old) =>
        old?.leaves
          ? { ...old, leaves: { ...old.leaves, to_review: Math.max(0, (old.leaves.to_review || 1) - 1) } }
          : old,
      );
      return { previousKpis };
    },
    undo: (context) => {
      if (context?.previousKpis) queryClient.setQueryData(["dashboard-kpis"], context.previousKpis);
    },
  };

  const approveMutation = useMutation({
    mutationFn: ({ id, remark }) => leaveApi.approve(id, user.id, remark),
    onMutate: countReviewed.onMutate,
    onSuccess: (res) => {
      showDecision(res, true);
      setRemarkFor(null);
      toast.success("Leave approved");
    },
    onError: (err, _, context) => {
      countReviewed.undo(context);
      failed("Failed to approve leave")(err);
    },
    onSettled: refreshLeaves,
  });

  const rejectMutation = useMutation({
    mutationFn: (id) => leaveApi.reject(id, user.id),
    onMutate: countReviewed.onMutate,
    onSuccess: (res) => {
      showDecision(res, true);
      toast.success("Leave rejected");
    },
    onError: (err, _, context) => {
      countReviewed.undo(context);
      failed("Failed to reject leave")(err);
    },
    onSettled: refreshLeaves,
  });

  const undoApproveMutation = useMutation({
    mutationFn: (id) => leaveApi.undoApprove(id, user.id),
    onSuccess: (res) => {
      showDecision(res, false);
      refreshLeaves();
      toast.success("Leave approval undone");
    },
    onError: failed("Failed to undo approval"),
  });

  const undoRejectMutation = useMutation({
    mutationFn: (id) => leaveApi.undoReject(id, user.id),
    onSuccess: (res) => {
      showDecision(res, false);
      refreshLeaves();
      toast.success("Leave rejection undone");
    },
    onError: failed("Failed to undo rejection"),
  });

  const createMutation = useMutation({
    mutationFn: leaveApi.create,
    onSuccess: (res, variables) => {
      recordLeaveApplication({ ...variables, id: res?.id || res?.leave_id });
      refreshLeaves();
      setAdding(null);
      toast.success("Leave record created successfully");
    },
    onError: failed("Failed to create leave"),
  });

  const wfhMutation = (mutationFn, done, fallback) => ({
    mutationFn,
    onSuccess: () => {
      refreshWfh();
      setRemarkFor(null);
      toast.success(done);
    },
    onError: failed(fallback),
  });
  const wfhApproveMutation = useMutation(
    wfhMutation(({ id, remark }) => wfhApi.approve(id, user.id, remark), "WFH approved", "Failed to approve WFH"),
  );
  const wfhRejectMutation = useMutation(
    wfhMutation((id) => wfhApi.reject(id, user.id), "WFH rejected", "Failed to reject WFH"),
  );
  const wfhUndoApproveMutation = useMutation(
    wfhMutation((id) => wfhApi.undoApprove(id, user.id), "WFH approval undone", "Failed to undo approval"),
  );
  const wfhUndoRejectMutation = useMutation(
    wfhMutation((id) => wfhApi.undoReject(id, user.id), "WFH rejection undone", "Failed to undo rejection"),
  );
  const createWfhMutation = useMutation({
    mutationFn: wfhApi.create,
    onSuccess: () => {
      refreshWfh();
      setAdding(null);
      toast.success("WFH request created successfully");
    },
    onError: failed("Failed to create WFH"),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ kind, id }) => (kind === "wfh" ? wfhApi : leaveApi).delete(id),
    onSuccess: (_, { kind }) => {
      (kind === "wfh" ? refreshWfh : refreshLeaves)();
      setDeleteTarget(null);
      toast.success(kind === "wfh" ? "WFH request deleted" : "Leave deleted");
    },
    onError: failed("Failed to delete the request"),
  });

  const handleAddLeave = ({ employeeId, leaveType, startDate, endDate, reason, isHalf, isSpecialCase }) => {
    if (isHalf) {
      const timingErr = checkHalfDayTiming(startDate, leaveType, { skip: isPrivileged });
      if (timingErr) {
        toast.error(timingErr);
        return;
      }
    } else if (isEndDateBeforeStartDate(startDate, endDate)) {
      toast.error(getEndDateValidationMessage());
      return;
    }

    const id = parseInt(employeeId, 10);
    const known = allLeaves.length ? allLeaves : activeTab === LEAVES ? rows : [];
    if (
      !isSpecialCase &&
      !validateConsecutiveLeaves(startDate, endDate, known.filter((l) => l.employee_id === id), null, isHalf)
    ) {
      toast.error("Leave cannot be longer than 5 working days in a row. Tick Special case to allow it.");
      return;
    }

    const payload = {
      employee_id: id,
      start_date: startDate,
      end_date: endDate,
      leave_type: leaveType,
      reason,
      is_half_day: isHalf,
      half_day_slot: isHalf ? leaveType : null,
      is_special_case: isSpecialCase,
      created_at: new Date().toISOString(),
      applied_on: format(new Date(), "yyyy-MM-dd"),
    };
    recordLeaveApplication(payload);
    createMutation.mutate(payload);
  };

  const handleAddWfh = ({ employeeId, date, reason }) =>
    createWfhMutation.mutate({ employee_id: parseInt(employeeId, 10), wfh_date: date, end_date: date, reason });

  const approverLabel = { admin: "Admin", pm: "PM", hr: "HR", team_lead: "Team Lead" }[user.role] || "Admin";

  // ── Download ─────────────────────────────────────────────────────────────
  const leaveRow = (lv) => ({
    Employee: nameOf(lv.employee_id, lv.employee_name),
    "Leave type": getLeaveTypeLabel(lv.leave_type),
    "Start date": longDate(lv.start_date),
    "End date": longDate(lv.end_date),
    "Working days": getWorkingDayCount(lv.start_date, lv.end_date, lv.is_half_day),
    "Applied on": longDate(resolveLeaveAppliedDate(lv)),
    Status: (lv.status || "pending").replace(/^./, (c) => c.toUpperCase()),
    "Decided by": lv.approved_by_name || "",
    Remark: lv.approval_remark || "",
    "Over limit": lv.flagged ? "Yes" : "",
    Emergency: lv.is_emergency ? "Yes" : "",
    Reason: lv.reason || "",
  });
  const wfhRow = (w) => ({
    Employee: nameOf(w.employee_id, w.employee_name),
    "Applied on": longDate(w.created_at),
    "Start date": longDate(w.wfh_date),
    "End date": longDate(w.end_date || w.wfh_date),
    Status: (w.status || "pending").replace(/^./, (c) => c.toUpperCase()),
    "Decided by": w.approved_by_name || "",
    Remark: w.remark || "",
    "Over limit": w.flagged ? "Yes" : "",
    Reason: w.reason || "",
  });

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const every = dated ? datedRows(view.searchQuery) : await fetchEveryRow(config.api, listParams(view));
      if (every.length === 0) {
        toast.error(`There are no ${config.noun} to download`);
        return;
      }
      const isWfh = activeTab === WFH;
      await downloadExcel({
        rows: every.map(isWfh ? wfhRow : leaveRow),
        widths: isWfh ? [26, 14, 14, 14, 12, 24, 30, 11, 44] : [26, 20, 14, 14, 13, 14, 12, 24, 30, 11, 11, 44],
        sheetName: isWfh ? "WFH requests" : "Leaves",
        fileName: config.file,
      });
      toast.success(`Downloaded ${every.length} ${config.noun}`);
    } catch {
      toast.error(`Could not download the ${config.noun}`);
    } finally {
      setIsExporting(false);
    }
  };

  // ── Tables ───────────────────────────────────────────────────────────────
  const rowActions = (row, { kind, id, name, approve, reject, undoApprove, undoReject, message }) => {
    const status = row.status || "pending";
    return (
      <RowActionMenu
        actions={[
          status === "pending" && {
            label: "Approve",
            icon: CheckCircle,
            tone: "success",
            disabled: approve.isPending,
            onClick: () => (row.flagged ? setRemarkFor({ kind, id, name }) : approve.mutate({ id, remark: null })),
          },
          status === "pending" && {
            label: "Reject",
            icon: XCircle,
            tone: "danger",
            disabled: reject.isPending,
            onClick: () => reject.mutate(id),
          },
          status === "approved" && {
            label: "Undo approval",
            icon: RotateCcw,
            disabled: undoApprove.isPending,
            onClick: () => undoApprove.mutate(id),
          },
          status === "rejected" && {
            label: "Undo rejection",
            icon: RotateCcw,
            disabled: undoReject.isPending,
            onClick: () => undoReject.mutate(id),
          },
          { divider: true },
          { label: "Delete", icon: Trash2, tone: "danger", onClick: () => setDeleteTarget({ kind, id, message }) },
        ]}
      />
    );
  };

  const statusColumn = (width) => ({
    key: "status",
    label: "Status",
    width,
    render: (value) => LEAVE_STATUS_TEXT[value] || LEAVE_STATUS_TEXT.pending,
  });

  // Stays in view when the table has to scroll sideways.
  const actionsColumn = (render) => ({
    key: "_actions",
    label: "Actions",
    width: "w-[70px]",
    sticky: "right",
    stickyShadow: "max-[1279px]:shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.1)]",
    render: (_, row) => render(row),
  });

  const leaveColumns = [
    {
      key: "employee",
      label: "Employee",
      width: "w-[23%]",
      render: (_, lv) => {
        const employee = employeeById.get(lv.employee_id);
        return (
          <Person
            employee={employee}
            name={nameOf(lv.employee_id)}
            note={decisionNote({ ...lv, remark: lv.approval_remark })}
            flags={
              <>
                {lv.flagged && <OverLimitHoverCard leave={lv} employeeType={employee?.employee_type} />}
                {lv.is_emergency && <FlagChip icon={Siren} label="Emergency" tone="red" />}
              </>
            }
          />
        );
      },
    },
    {
      key: "reason",
      label: "Reason",
      width: "w-[8%]",
      render: (value, lv) => (
        <ReasonPopover
          reason={value}
          title={nameOf(lv.employee_id)}
          subtitle={`${getLeaveTypeLabel(lv.leave_type)}, ${longDate(lv.start_date)}`}
        />
      ),
    },
    {
      key: "leave_type",
      label: "Leave type",
      width: "w-[11%]",
      render: (value) => <LeaveTypeTag type={value} className="min-w-[66px] !rounded-[7px] !text-[12px]" />,
    },
    { key: "start_date", label: "Start date", width: "w-[12%]", render: (value) => <DateText value={value} /> },
    { key: "end_date", label: "End date", width: "w-[12%]", render: (value) => <DateText value={value} /> },
    {
      key: "applied_on",
      label: "Applied on",
      width: "w-[12%]",
      render: (_, lv) => <DateText value={resolveLeaveAppliedDate(lv)} />,
    },
    {
      key: "duration",
      label: "Duration",
      width: "w-[8%]",
      render: (_, lv) => (
        <div className="leading-[1.35]">
          {dayCount(getWorkingDayCount(lv.start_date, lv.end_date, lv.is_half_day))}
          {lv.is_half_day && (
            <p className="text-[11px] text-muted">
              {["first_half", "1st Half"].includes(lv.half_day_slot) ? "1st half" : "2nd half"}
            </p>
          )}
        </div>
      ),
    },
    statusColumn("w-[9%]"),
    actionsColumn((lv) => {
      const name = nameOf(lv.employee_id);
      return rowActions(lv, {
        kind: "leave",
        id: lv.leave_id,
        name,
        approve: approveMutation,
        reject: rejectMutation,
        undoApprove: undoApproveMutation,
        undoReject: undoRejectMutation,
        message: `Delete the ${getLeaveTypeLabel(lv.leave_type).toLowerCase()} record for ${name}, ${longDate(lv.start_date)}${
          lv.end_date !== lv.start_date ? ` to ${longDate(lv.end_date)}` : ""
        }? This cannot be undone.`,
      });
    }),
  ];

  const wfhColumns = [
    {
      key: "employee",
      label: "Employee",
      width: "w-[23%]",
      render: (_, w) => (
        <Person
          employee={employeeById.get(w.employee_id)}
          name={nameOf(w.employee_id, w.employee_name)}
          note={decisionNote(w)}
          flags={w.flagged && <FlagChip icon={AlertCircle} label="Over the WFH limit" />}
        />
      ),
    },
    { key: "created_at", label: "Applied on", width: "w-[12%]", render: (value) => <DateText value={value} /> },
    { key: "wfh_date", label: "Start date", width: "w-[12%]", render: (value) => <DateText value={value} /> },
    { key: "end_date", label: "End date", width: "w-[12%]", render: (value, w) => <DateText value={value || w.wfh_date} /> },
    {
      key: "reason",
      label: "Reason",
      width: "w-[26%]",
      render: (value) =>
        (value || "").trim() ? <ReasonText reason={value} /> : <span className="text-muted">No reason given</span>,
    },
    statusColumn("w-[10%]"),
    actionsColumn((w) => {
      const name = nameOf(w.employee_id, w.employee_name);
      return rowActions(w, {
        kind: "wfh",
        id: w.id,
        name,
        approve: wfhApproveMutation,
        reject: wfhRejectMutation,
        undoApprove: wfhUndoApproveMutation,
        undoReject: wfhUndoRejectMutation,
        message: `Delete the work from home request for ${name}, ${longDate(w.wfh_date)}? This cannot be undone.`,
      });
    }),
  ];

  const remarkMutation = remarkFor?.kind === "wfh" ? wfhApproveMutation : approveMutation;

  return (
    <div className="space-y-4">
      <Tabs label="Leave views" items={TAB_ITEMS} value={activeTab} onChange={setActiveTab} />

      {activeTab === "Calendar" && (
        <LeaveCalendar onAddLeave={() => setAdding("leave")} onOpenRequests={setActiveTab} onNeedRemark={setRemarkFor} />
      )}

      {config && (
        <>
          <div className="flex flex-wrap items-center gap-[9px]">
            <SearchBar
              size="lg"
              width="w-64 max-w-full"
              clearable
              value={view.searchQuery}
              onChange={(searchQuery) => changeView({ searchQuery })}
              placeholder={config.placeholder}
            />
            <Button size="lg" onClick={() => setAdding(activeTab === WFH ? "wfh" : "leave")}>
              {activeTab === WFH ? (
                <Home className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              ) : (
                <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              )}
              {activeTab === WFH ? "Add WFH" : "Add Leave"}
            </Button>
            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <ExportButton
                variant="icon"
                onClick={handleExport}
                isExporting={isExporting}
                disabled={listLoading || totalItems === 0}
                title={`Download these ${config.noun} as Excel (.xlsx)`}
              />
              <ChoiceMenu
                icon={ArrowUpDown}
                label="Sort by"
                options={config.sorts}
                value={view.dateSort}
                active={!!view.dateSort}
                onChange={(dateSort) => changeView({ dateSort })}
              />
              <FilterMenu
                open={filtersOpen}
                setOpen={setFiltersOpen}
                count={filterCount}
                onClear={() => changeView({ statusFilter: "all", todayOnly: false, dateFrom: "", dateTo: "" })}
              >
                <FilterField label="Status">
                  <Dropdown
                    options={STATUS_OPTIONS}
                    value={view.statusFilter}
                    onChange={(statusFilter) => changeView({ statusFilter })}
                  />
                </FilterField>
                <FilterField label="Dates">
                  <RangeCalendar
                    key={activeTab}
                    from={view.dateFrom}
                    to={view.dateTo}
                    onChange={({ from, to }) => changeView({ dateFrom: from, dateTo: to, todayOnly: false })}
                  />
                </FilterField>
                <Toggle
                  on={view.todayOnly}
                  onChange={(todayOnly) => changeView({ todayOnly, dateFrom: "", dateTo: "" })}
                  className="justify-between"
                >
                  {config.todayLabel}
                </Toggle>
              </FilterMenu>
            </div>
          </div>

          <Table
            key={activeTab}
            variant="dashboard"
            rowHeight="h-[50px]"
            minWidth={992}
            className="overflow-hidden"
            columns={activeTab === WFH ? wfhColumns : leaveColumns}
            data={rows}
            getRowId={(row) => row.leave_id ?? row.id}
            loading={listLoading}
            skeletonRows={PAGE_SIZE}
            currentPage={view.currentPage}
            pageSize={PAGE_SIZE}
            totalItems={totalItems}
            onPageChange={(currentPage) => setView({ currentPage })}
            emptyState={{
              title: `No ${config.noun} found`,
              description:
                settledSearch.trim() || filterCount > 0
                  ? "Try a different search or clear the filters."
                  : "New requests will appear here.",
            }}
          />
        </>
      )}

      {activeTab === KPI && (
        <EmployeeKPIPanel
          employees={employees}
          leaves={allLeaves}
          wfhRequests={allWfhRequests}
          loading={employeesLoading || allLeavesLoading || allWfhLoading}
        />
      )}

      {adding === "leave" && (
        <AddLeaveDialog
          employees={activeEmployees}
          isPrivileged={isPrivileged}
          minDate={minDate}
          isPending={createMutation.isPending}
          onSubmit={handleAddLeave}
          onClose={() => setAdding(null)}
        />
      )}

      {adding === "wfh" && (
        <AddWfhDialog
          employees={activeEmployees}
          minDate={minDate}
          isPending={createWfhMutation.isPending}
          onSubmit={handleAddWfh}
          onClose={() => setAdding(null)}
        />
      )}

      {remarkFor && (
        <RemarkDialog
          name={remarkFor.name}
          kind={remarkFor.kind}
          presets={
            remarkFor.kind === "wfh"
              ? [`Approved by ${approverLabel}`, "Approved: business requirement", "Approved: one-off exception"]
              : []
          }
          isPending={remarkMutation.isPending}
          onSubmit={(remark) => remarkMutation.mutate({ id: remarkFor.id, remark })}
          onClose={() => setRemarkFor(null)}
        />
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget)}
        isPending={deleteMutation.isPending}
        title={deleteTarget?.kind === "wfh" ? "Delete WFH request" : "Delete leave"}
        message={deleteTarget?.message}
        variant="danger"
        confirmText="Delete"
      />
    </div>
  );
};

export default LeavesPage;
