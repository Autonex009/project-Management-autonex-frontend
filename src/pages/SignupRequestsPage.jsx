/* eslint-disable react/prop-types */
import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { signupRequestApi } from "../services/api";
import usePageStateStore from "../store/usePageStateStore";
import { usePageScroll } from "../hooks/usePageScroll";
import { AlertTriangle, Check, Undo2, X } from "lucide-react";
import { format, parseISO, subDays } from "date-fns";
import toast from "react-hot-toast";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Dropdown from "../components/ui/Dropdown";
import ExportButton from "../components/ui/ExportButton";
import FilterMenu, { FilterField } from "../components/ui/FilterMenu";
import HoverCard from "../components/ui/HoverCard";
import IconButton from "../components/ui/IconButton";
import IconTile from "../components/ui/IconTile";
import Modal from "../components/ui/Modal";
import MultiSelect from "../components/ui/MultiSelect";
import SearchBar from "../components/ui/SearchBar";
import Table from "../components/ui/Table";
import Tabs from "../components/ui/Tabs";
import UserAvatar from "../components/ui/UserAvatar";
import { formatDisplayName } from "../utils/displayName";

const EMPLOYEE_TYPES = ["Full-time", "Part-time", "Intern", "Contractor"];

const STATUS = {
  pending: { label: "Pending", tone: "amber" },
  approved: { label: "Approved", tone: "green" },
  rejected: { label: "Rejected", tone: "red" },
};

const TABS = ["All", "Pending", "Approved", "Rejected"];

const PERIODS = [
  { value: "", label: "Any time" },
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

const NO_FILTERS = { types: [], designations: [], period: "" };

const tidyRole = (value) => (value ? String(value).replace(/\s*\/\s*/g, " / ") : "");
const longDate = (value) => (value ? format(parseISO(value), "d MMM yyyy") : "");

// The list endpoint only knows status and search, at most 100 rows a page. The
// other filters and the download need every matching request, so read them all.
const fetchEveryRequest = async (params) => {
  const first = await signupRequestApi.getAll({ ...params, page: 1, page_size: 100 });
  const pages = Math.ceil((first.total || 0) / 100);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
      signupRequestApi.getAll({ ...params, page: i + 2, page_size: 100 }),
    ),
  );
  return [first, ...rest].flatMap((r) => r.items || []);
};

const applyFilters = (rows, { types, designations, period }) => {
  const since = period ? subDays(new Date(), Number(period)) : null;
  return rows.filter(
    (r) =>
      (types.length === 0 || types.includes(r.employee_type)) &&
      (designations.length === 0 || designations.includes(tidyRole(r.designation))) &&
      (!since || (r.created_at && parseISO(r.created_at) >= since)),
  );
};

const FiltersMenu = ({ filters, onChange, open, setOpen, designations }) => (
  <FilterMenu
    open={open}
    setOpen={setOpen}
    count={filters.types.length + filters.designations.length + (filters.period ? 1 : 0)}
    onClear={() => onChange(NO_FILTERS)}
  >
    <FilterField label="Type">
      <MultiSelect
        options={EMPLOYEE_TYPES.map((t) => ({ value: t, label: t }))}
        value={filters.types}
        onChange={(types) => onChange({ ...filters, types })}
        placeholder="Any type"
      />
    </FilterField>
    <FilterField label="Designation">
      <MultiSelect
        options={designations.map((d) => ({ value: d, label: d }))}
        value={filters.designations}
        onChange={(next) => onChange({ ...filters, designations: next })}
        placeholder="Any designation"
      />
    </FilterField>
    <FilterField label="Requested">
      <Dropdown
        options={PERIODS}
        value={filters.period}
        onChange={(period) => onChange({ ...filters, period })}
        placeholder="Any time"
      />
    </FilterField>
  </FilterMenu>
);

const Detail = ({ label, wide = false, children }) => (
  <div className={`min-w-0 ${wide ? "md:col-span-2" : ""}`}>
    <p className="mb-1 text-[11.5px] text-muted">{label}</p>
    <div className="whitespace-normal break-words text-[12.5px] text-ink">{children}</div>
  </div>
);

const PAGE_KEY = "signup-requests";

const SignupRequestsPage = () => {
  const queryClient = useQueryClient();
  const user = JSON.parse(localStorage.getItem("user") || "{}");

  // ---- restore persisted UI state ----
  const { getPageState, setPageState } = usePageStateStore();
  const saved = getPageState(PAGE_KEY);

  const [activeTab, setActiveTab] = useState(saved.activeTab ?? "All");
  const [search, setSearch] = useState(saved.search ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(saved.search ?? "");
  const [currentPage, setCurrentPage] = useState(saved.currentPage ?? 1);
  const [filters, setFilters] = useState(saved.filters ?? NO_FILTERS);

  // ephemeral UI (not persisted)
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [localEmployeeTypes, setLocalEmployeeTypes] = useState({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const PAGE_SIZE = 10;

  // restore scroll position
  usePageScroll(PAGE_KEY);

  useEffect(() => {
    setPageState(PAGE_KEY, {
      activeTab,
      search,
      currentPage,
      filters,
    });
  }, [activeTab, search, currentPage, filters, setPageState]);

 useEffect(() => {
  const timer = setTimeout(() => {
    setDebouncedSearch(search);

    // Only reset page when the user actually changes the search text,
    // not when we restore the previous search on mount.
    if (search !== (saved.search ?? "")) {
      setCurrentPage(1);
    }
  }, 500);
  return () => clearTimeout(timer);
}, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const listParams = {
    ...(activeTab !== "All" && { status: activeTab.toLowerCase() }),
    ...(debouncedSearch.trim() && { search: debouncedSearch.trim() }),
  };
  const isFiltered = filters.types.length > 0 || filters.designations.length > 0 || !!filters.period;

  const { data: listData, isLoading: isListLoading } = useQuery({
    queryKey: ["signup-requests", activeTab, currentPage, debouncedSearch],
    queryFn: () => signupRequestApi.getAll({ page: currentPage, page_size: PAGE_SIZE, ...listParams }),
    refetchInterval: 30_000,
    enabled: !isFiltered,
  });

  // Every matching request: only read once the filters are opened or used.
  const { data: everyRequest, isLoading: isEveryLoading } = useQuery({
    queryKey: ["signup-requests", "every", activeTab, debouncedSearch],
    queryFn: () => fetchEveryRequest(listParams),
    enabled: isFiltered || filtersOpen,
    staleTime: 30_000,
  });

  const { data: counts } = useQuery({
    queryKey: ["signup-requests-counts"],
    queryFn: () => signupRequestApi.getCounts(),
    refetchInterval: 30_000,
  });

  const filteredRequests = useMemo(
    () => (isFiltered ? applyFilters(everyRequest || [], filters) : []),
    [everyRequest, filters, isFiltered],
  );
  const designationOptions = useMemo(
    () =>
      [...new Set([...(everyRequest || []).map((r) => tidyRole(r.designation)), ...filters.designations])]
        .filter(Boolean)
        .sort(),
    [everyRequest, filters.designations],
  );

  const isLoading = isFiltered ? isEveryLoading : isListLoading;
  const requests = isFiltered
    ? filteredRequests.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
    : listData?.items || [];
  const totalItems = isFiltered ? filteredRequests.length : listData?.total || 0;
  const pendingCount = counts?.pending || 0;

  const approveMutation = useMutation({
    mutationFn: (id) => signupRequestApi.approve(id, user.id),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["signup-requests"] });
      queryClient.invalidateQueries({ queryKey: ["signup-requests-counts"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success(data.message || "Account created and credentials emailed");
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to approve request"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => signupRequestApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["signup-requests"] });
      queryClient.invalidateQueries({ queryKey: ["signup-requests-counts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("Employment type updated");
    },
    onError: (err, { id }) => {
      // Not saved, so show the stored type again.
      setLocalEmployeeTypes(({ [id]: _, ...others }) => others);
      toast.error(
        err.response?.data?.detail || "Failed to update employment type",
      );
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }) =>
      signupRequestApi.reject(id, user.id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["signup-requests"] });
      queryClient.invalidateQueries({ queryKey: ["signup-requests-counts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      setRejectModal(null);
      setRejectReason("");
      toast.success("Request rejected and applicant notified");
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to reject request"),
  });

  const undoRejectMutation = useMutation({
    mutationFn: (id) => signupRequestApi.undoReject(id, user.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["signup-requests"] });
      queryClient.invalidateQueries({ queryKey: ["signup-requests-counts"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("Rejection undone — request is pending again");
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to undo rejection"),
  });

  const undoApproveMutation = useMutation({
    mutationFn: ({ id, reason }) =>
      signupRequestApi.undoApprove(id, user.id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["signup-requests"] });
      queryClient.invalidateQueries({ queryKey: ["signup-requests-counts"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      setRejectModal(null);
      setRejectReason("");
      toast.success("Approval undone. Their account is turned off");
    },
    onError: (err) =>
      toast.error(err.response?.data?.detail || "Failed to undo approval"),
  });

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1);
    setExpandedId(null);
  };

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const [XLSX, every] = await Promise.all([import("xlsx"), fetchEveryRequest(listParams)]);
      const rows = applyFilters(every, filters).map((r) => ({
        Name: r.name,
        Email: r.email,
        Designation: tidyRole(r.designation),
        Type: r.employee_type,
        Phone: r.phone,
        Requested: longDate(r.created_at),
        Status: STATUS[r.status]?.label || r.status,
        Skills: (r.skills || []).join(", "),
        "Reason or background": r.reason,
        "Rejection reason": r.rejection_reason,
        Reviewed: longDate(r.reviewed_at),
      }));
      if (rows.length === 0) {
        toast.error("There are no requests to download");
        return;
      }
      const sheet = XLSX.utils.json_to_sheet(rows);
      sheet["!cols"] = [24, 32, 22, 12, 18, 14, 12, 30, 40, 30, 14].map((wch) => ({ wch }));
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Signup requests");
      XLSX.writeFile(book, `signup_requests_${activeTab.toLowerCase()}.xlsx`);
      toast.success(`Downloaded ${rows.length} ${rows.length === 1 ? "request" : "requests"}`);
    } catch {
      toast.error("Could not download the requests");
    } finally {
      setIsExporting(false);
    }
  };

  const undoing = rejectModal?.mode === "undoApprove";
  const decisionPending = undoing ? undoApproveMutation.isPending : rejectMutation.isPending;

  return (
    <div className="space-y-4">
      <Tabs
        label="Request status"
        value={activeTab}
        onChange={handleTabChange}
        items={TABS.map((tab) => ({
          key: tab,
          label: tab,
          count: tab === "All" ? counts?.total : tab === "Pending" && activeTab === tab && pendingCount > 0 ? pendingCount : null,
          badge: tab === "Pending" && activeTab !== tab && pendingCount > 0 && (
            <span className="rounded-xl bg-amber-100 px-[7px] py-px text-[11px] font-semibold text-[#6B4100]">{pendingCount}</span>
          ),
        }))}
      />

      <div className="flex flex-wrap items-center gap-[9px]">
        <SearchBar
          size="lg"
          width="w-64 max-w-full"
          clearable
          value={search}
          onChange={setSearch}
          placeholder="Search name or email..."
        />
        <div className="ml-auto flex items-center gap-2">
          <ExportButton
            variant="icon"
            onClick={handleExport}
            isExporting={isExporting}
            disabled={isLoading || totalItems === 0}
            title="Download these requests as Excel (.xlsx)"
          />
          <FiltersMenu
            filters={filters}
            onChange={(next) => {
              setFilters(next);
              setCurrentPage(1);
            }}
            open={filtersOpen}
            setOpen={setFiltersOpen}
            designations={designationOptions}
          />
        </div>
      </div>

      <Table
        variant="dashboard"
        rowHeight="h-[52px]"
        minWidth={992}
        className="overflow-hidden"
        loading={isLoading}
        skeletonRows={10}
        data={requests}
        currentPage={currentPage}
        pageSize={PAGE_SIZE}
        totalItems={totalItems}
        onPageChange={setCurrentPage}
        getRowId={(row) => row.id}
        expandedRowId={expandedId}
        emptyState={{
          title: activeTab === "All" ? "No requests" : `No ${activeTab.toLowerCase()} requests`,
          description:
            isFiltered || debouncedSearch.trim()
              ? "Try a different search or clear the filters."
              : "New signup requests will appear here.",
        }}
        renderExpandedRow={(req) => (
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-line-soft bg-surface px-5 py-3.5 md:grid-cols-2">
            <Detail label="Skills">
              {(req.skills || []).length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {req.skills.map((s) => (
                    <Badge key={s} tone="brand" shape="tag">
                      {s}
                    </Badge>
                  ))}
                </div>
              ) : (
                "None given"
              )}
            </Detail>
            {req.reviewed_at && (
              <Detail label="Reviewed">{format(parseISO(req.reviewed_at), "d MMM yyyy, h:mm a")}</Detail>
            )}
            {req.reason && (
              <Detail label="Reason or background" wide>
                {req.reason}
              </Detail>
            )}
            {req.rejection_reason && (
              <Detail label="Rejection reason" wide>
                <span className="text-[#A3142D]">{req.rejection_reason}</span>
              </Detail>
            )}
          </div>
        )}
        columns={[
          {
            key: "name",
            label: "Applicant",
            width: "w-[23%]",
            render: (_, req) => (
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar name={formatDisplayName(req.name) || "?"} size="lg" />
                <HoverCard
                  className="min-w-0 flex-1 leading-[1.4]"
                  content={
                    <div className="break-words">
                      <p className="font-semibold">{req.name}</p>
                      <p className="text-muted">{req.email}</p>
                    </div>
                  }
                >
                  <p className="truncate text-[13px] font-semibold">{formatDisplayName(req.name)}</p>
                  <p className="truncate text-[11.5px] text-muted">{req.email}</p>
                </HoverCard>
              </div>
            ),
          },
          {
            key: "designation",
            label: "Designation",
            width: "w-[14%]",
            render: (value) => (
              <span className={`block truncate ${value ? "" : "text-faint"}`} title={value || undefined}>
                {tidyRole(value) || "Not set"}
              </span>
            ),
          },
          {
            key: "employment_type",
            label: "Type",
            width: "w-[13%]",
            render: (_, req) => {
              const type = localEmployeeTypes[req.id] ?? req.employee_type ?? "";
              return (
                // A native select: its list cannot be cut off by the table's edge.
                <select
                  aria-label={`Employee type for ${formatDisplayName(req.name)}`}
                  value={type}
                  onChange={(e) => {
                    const newType = e.target.value;
                    setLocalEmployeeTypes((prev) => ({ ...prev, [req.id]: newType }));
                    updateMutation.mutate({ id: req.id, data: { employee_type: newType } });
                  }}
                  className="h-8 w-[120px] cursor-pointer rounded-[7px] border border-line bg-white px-2 text-[12.5px] text-ink outline-none transition-colors hover:bg-surface focus-visible:border-brand focus-visible:ring-[3px] focus-visible:ring-brand/20"
                >
                  {!type && <option value="">Not set</option>}
                  {(type && !EMPLOYEE_TYPES.includes(type) ? [...EMPLOYEE_TYPES, type] : EMPLOYEE_TYPES).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              );
            },
          },
          {
            key: "phone",
            label: "Phone",
            width: "w-[14%]",
            render: (value) => value || <span className="text-faint">Not given</span>,
          },
          {
            key: "created_at",
            label: "Requested",
            width: "w-[11%]",
            render: (value) => longDate(value),
          },
          {
            key: "status",
            label: "Status",
            width: "w-[11%]",
            render: (value) => {
              const status = STATUS[value] || STATUS.pending;
              return (
                <Badge tone={status.tone} className="!px-[10px] !text-[12px]">
                  {status.label}
                </Badge>
              );
            },
          },
          {
            key: "actions",
            label: "Actions",
            width: "w-[176px]",
            render: (_, req) => {
              const name = formatDisplayName(req.name);
              const isExpanded = expandedId === req.id;
              const small = "!min-h-8 !px-[10px] !text-[12px]";
              return (
                <div className="flex items-center gap-1.5">
                  {req.status === "pending" ? (
                    <>
                      <IconButton
                        icon={Check}
                        variant="approveSolid"
                        label={`Approve ${name}`}
                        title="Approve"
                        disabled={approveMutation.isPending}
                        onClick={() => approveMutation.mutate(req.id)}
                      />
                      <IconButton
                        icon={X}
                        variant="rejectSolid"
                        label={`Reject ${name}`}
                        title="Reject"
                        onClick={() => {
                          setRejectModal({ requestId: req.id, name: req.name, mode: "reject" });
                          setRejectReason("");
                        }}
                      />
                    </>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className={small}
                      aria-label={`Undo decision for ${name}`}
                      disabled={undoRejectMutation.isPending}
                      onClick={() => {
                        if (req.status === "rejected") {
                          undoRejectMutation.mutate(req.id);
                          return;
                        }
                        setRejectModal({ requestId: req.id, name: req.name, mode: "undoApprove" });
                        setRejectReason("");
                      }}
                    >
                      <Undo2 className="h-[13px] w-[13px]" strokeWidth={2} aria-hidden="true" />
                      Undo
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className={`${small} !text-brand-dark ${isExpanded ? "!bg-brand-soft" : ""}`}
                    aria-expanded={isExpanded}
                    aria-label={`Details for ${name}`}
                    onClick={() => setExpandedId(isExpanded ? null : req.id)}
                  >
                    Details
                  </Button>
                </div>
              );
            },
          },
        ]}
      />

      {rejectModal && (
        <Modal isOpen onClose={() => setRejectModal(null)} size="md">
          <Modal.Header onClose={() => setRejectModal(null)}>
            <div className="flex items-center gap-2.5">
              <IconTile icon={undoing ? Undo2 : AlertTriangle} tone={undoing ? "amber" : "red"} />
              <div className="min-w-0">
                <h3 className="text-[14.5px] font-semibold text-ink">{undoing ? "Undo approval" : "Reject request"}</h3>
                <p className="truncate text-[12px] text-muted">{formatDisplayName(rejectModal.name)}</p>
              </div>
            </div>
          </Modal.Header>
          <Modal.Body className="space-y-4">
            <p className="text-[13px] leading-relaxed text-ink">
              {undoing
                ? "Their login will be turned off and their employee record made inactive. The request moves to Rejected."
                : "The applicant will get an email saying their request was rejected."}
            </p>
            <div>
              <label htmlFor="decision-reason" className="field-label mb-1.5">
                Reason
                <span className="font-normal text-muted">{undoing ? "(optional)" : "(optional, sent to the applicant)"}</span>
              </label>
              <textarea
                id="decision-reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Position filled, incomplete information..."
                className="w-full resize-none rounded-[9px] border border-line bg-white p-3 text-[13px] text-ink outline-none focus:border-brand focus:ring-[3px] focus:ring-brand/20"
                rows={3}
              />
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="cancel" onClick={() => setRejectModal(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={decisionPending}
              onClick={() =>
                (undoing ? undoApproveMutation : rejectMutation).mutate({
                  id: rejectModal.requestId,
                  reason: rejectReason,
                })
              }
            >
              {undoing ? "Undo approval" : "Reject request"}
            </Button>
          </Modal.Footer>
        </Modal>
      )}
    </div>
  );
};

export default SignupRequestsPage;
