import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams, Link, useLocation } from "react-router-dom";
import usePageStateStore from "../store/usePageStateStore";
import { usePageScroll } from "../hooks/usePageScroll";
import { useDynamicPopover } from "../hooks/useDynamicPopover";
import {
  employeeApi,
  skillApi,
  allocationApi,
  subProjectApi,
  parentProjectApi,
  leaveApi,
  employeeDocumentApi,
} from "../services/api";
import { downloadExcelFile } from "../utils/excelDownload";
import {
  Plus,
  Edit,
  Trash2,
  X,
  User,
  ChevronDown,
  CheckCircle,
  AlertCircle,
  Clock,
  ArrowUpCircle,
  RotateCcw,
  Users,
  Briefcase,
  Award,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  Check,
  Copy,
  KeyRound,
  Lock,
  Archive,
  FileText,
  UserMinus,
  Building2,
  FileSignature,
  GraduationCap,
  Home,
  Contact2,
  SlidersHorizontal,
} from "lucide-react";
import Badge, { MoreCount } from "../components/ui/Badge";
import FilterButton from "../components/ui/FilterButton";
import HoverCard, { HoverTags } from "../components/ui/HoverCard";
import IconButton from "../components/ui/IconButton";
import IconTile from "../components/ui/IconTile";
import KpiCard, { KpiFaces, KpiGrid, KpiRows, KpiTiles } from "../components/ui/KpiCard";
import RowMenu from "../components/ui/RowMenu";
import SearchBar from "../components/ui/SearchBar";
import Tabs from "../components/ui/Tabs";
import ExportButton from "../components/ui/ExportButton";
import toast from "react-hot-toast";
import UserAvatar from "../components/ui/UserAvatar";
import MetricDots from "../components/ui/MetricDots";
import {
  todayLocalISO,
  isArchived,
  getOnLeaveTodayIds,
  buildAssignedProjectsMap,
  hasAssignedProject,
  bucketWorkforce,
} from "../utils/workforce";
import { formatDisplayName, getNameInitials } from "../utils/displayName";
import Table, {
  ColumnTemplates,
  formatDateDeterministic,
} from "../components/ui/Table";
import Dropdown from "../components/ui/Dropdown";
import MultiSelect from "../components/ui/MultiSelect";
import Spinner from "../components/ui/LoadingSpinner";
import Button from "../components/ui/Button";
import Modal from "../components/ui/Modal";
import EmployeeDocumentDrawer, { DocProgressBadge } from "../components/EmployeeDocumentDrawer";

const LEAVE_TYPE_LABELS = {
  paid: "Paid Leave",
  casual_sick: "Casual/Sick",
  floater: "Floater",
};

const LEAVE_TYPE_COLORS = {
  paid: "bg-blue-100 text-blue-700",
  casual_sick: "bg-emerald-100 text-emerald-700",
  floater: "bg-amber-100 text-amber-700",
};

const STATUS_COLORS = {
  approved: "bg-emerald-50 text-emerald-700",
  pending: "bg-amber-50 text-amber-700",
};

// One definition of "does this employee match what was typed", used both to filter
// the loaded roster and to decide whether the term is unknown client-side and worth
// asking the server about. Encord IDs are included because that is the only place
// they can be searched — see the ``search`` param on GET /api/employees.
// Stored Encord IDs are trimmed here: a few carry leading whitespace from import.
const matchesSearchTerm = (employee, term) => {
  if (!term) return true;

  // Split search term by spaces to match individual words
  const searchParts = term.trim().split(/\s+/);

  // Combine all searchable fields into one big string
  const fieldsText = [
    employee.name,
    employee.email,
    employee.designation,
    employee.encord_id,
  ]
    .map((field) => String(field || "").trim().toLowerCase())
    .join(" ");

  // Check if every word typed by the user exists somewhere in the employee's data
  return searchParts.every((part) => fieldsText.includes(part));
};

function formatDateRange(start, end) {
  const s = new Date(start + "T00:00:00");
  const e = new Date(end + "T00:00:00");
  const fmt = (d) =>
    d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return start === end ? fmt(s) : `${fmt(s)} – ${fmt(e)}`;
}

function EmployeeAvailabilityModal({ employee, onClose }) {
  const { data, isLoading } = useQuery({
    queryKey: ["employee-availability", employee.id],
    queryFn: () => employeeApi.getAvailability(employee.id),
    staleTime: 30_000,
  });

  return (
    <Modal isOpen onClose={onClose} size="lg" maxHeight="90vh">
      <Modal.Header onClose={onClose}>
        <div className="flex items-center gap-3">
          <IconTile icon={User} tone="brand" />
          <div>
            <h2 className="text-[14.5px] font-semibold text-ink">
              {formatDisplayName(employee.name)}
            </h2>
            <p className="text-[12px] text-muted">
              {employee.designation || "Employee"}
            </p>
          </div>
        </div>
      </Modal.Header>

      {isLoading ? (
        <Modal.Body>
          <div className="flex items-center justify-center h-48 text-slate-400 text-sm">
            Loading availability...
          </div>
        </Modal.Body>
      ) : data ? (
        <Modal.Body className="space-y-6">
          {/* Availability Banner */}
          <div
            className={`flex items-center gap-3 rounded-xl px-4 py-3 ${data.available_next_30_days ? "bg-emerald-50 border border-emerald-100" : "bg-amber-50 border border-amber-100"}`}
          >
            {data.available_next_30_days ? (
              <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0" />
            )}
            <div>
              <p
                className={`text-sm font-semibold ${data.available_next_30_days ? "text-emerald-700" : "text-amber-700"}`}
              >
                {data.available_next_30_days
                  ? "Available for the next 30 days"
                  : "Has leave/WFH in the next 30 days"}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                As of{" "}
                {new Date(data.today + "T00:00:00").toLocaleDateString(
                  "en-IN",
                  { day: "numeric", month: "long", year: "numeric" },
                )}
              </p>
            </div>
          </div>

          {/* Upcoming Leaves */}
          {(data.upcoming_leaves.length > 0 ||
            data.upcoming_wfh.length > 0) && (
              <section>
                <h3 className="text-[12.5px] font-semibold text-ink mb-3">
                  Upcoming (Next 30 Days)
                </h3>
                <div className="space-y-2">
                  {data.upcoming_leaves.map((leave) => (
                    <div
                      key={leave.leave_id}
                      className="flex items-start gap-3 rounded-xl border border-slate-100 p-3"
                    >
                      <div className="mt-0.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${LEAVE_TYPE_COLORS[leave.leave_type] || "bg-slate-100 text-slate-600"}`}
                        >
                          {LEAVE_TYPE_LABELS[leave.leave_type] ||
                            leave.leave_type}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-700">
                          {formatDateRange(leave.start_date, leave.end_date)}
                        </p>
                        {leave.reason && (
                          <p className="text-xs text-slate-400 mt-0.5 truncate">
                            {leave.reason}
                          </p>
                        )}
                      </div>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${STATUS_COLORS[leave.status] || "bg-slate-100 text-slate-500"}`}
                      >
                        {leave.status}
                      </span>
                    </div>
                  ))}
                  {data.upcoming_wfh.map((wfh) => (
                    <div
                      key={wfh.id}
                      className="flex items-start gap-3 rounded-xl border border-slate-100 p-3"
                    >
                      <div className="mt-0.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-purple-100 text-purple-700">
                          WFH
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-700">
                          {new Date(wfh.date + "T00:00:00").toLocaleDateString(
                            "en-IN",
                            { day: "numeric", month: "short", weekday: "short" },
                          )}
                        </p>
                        {wfh.reason && (
                          <p className="text-xs text-slate-400 mt-0.5 truncate">
                            {wfh.reason}
                          </p>
                        )}
                      </div>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${STATUS_COLORS[wfh.status] || "bg-slate-100 text-slate-500"}`}
                      >
                        {wfh.status}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

          {/* Past Leaves */}
          {(data.past_leaves.length > 0 || data.past_wfh.length > 0) && (
            <section>
              <h3 className="text-[12.5px] font-semibold text-ink mb-3 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" /> Past 30 Days
              </h3>
              <div className="space-y-2">
                {data.past_leaves.map((leave) => (
                  <div
                    key={leave.leave_id}
                    className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                  >
                    <div className="mt-0.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${LEAVE_TYPE_COLORS[leave.leave_type] || "bg-slate-100 text-slate-600"}`}
                      >
                        {LEAVE_TYPE_LABELS[leave.leave_type] ||
                          leave.leave_type}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-600">
                        {formatDateRange(leave.start_date, leave.end_date)}
                      </p>
                      {leave.reason && (
                        <p className="text-xs text-slate-400 mt-0.5 truncate">
                          {leave.reason}
                        </p>
                      )}
                    </div>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${STATUS_COLORS[leave.status] || "bg-slate-100 text-slate-500"}`}
                    >
                      {leave.status}
                    </span>
                  </div>
                ))}
                {data.past_wfh.map((wfh) => (
                  <div
                    key={wfh.id}
                    className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                  >
                    <div className="mt-0.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-purple-100 text-purple-700">
                        WFH
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-600">
                        {new Date(wfh.date + "T00:00:00").toLocaleDateString(
                          "en-IN",
                          { day: "numeric", month: "short", weekday: "short" },
                        )}
                      </p>
                      {wfh.reason && (
                        <p className="text-xs text-slate-400 mt-0.5 truncate">
                          {wfh.reason}
                        </p>
                      )}
                    </div>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${STATUS_COLORS[wfh.status] || "bg-slate-100 text-slate-500"}`}
                    >
                      {wfh.status}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {data.upcoming_leaves.length === 0 &&
            data.upcoming_wfh.length === 0 &&
            data.past_leaves.length === 0 &&
            data.past_wfh.length === 0 && (
              <p className="text-sm text-slate-400 text-center py-6">
                No leave or WFH records in the past or next 30 days.
              </p>
            )}
        </Modal.Body>
      ) : null}
    </Modal>
  );
}

function EmployeeArchiveModal({ employee, onClose, onConfirm, isPending }) {
  const { data: allocations, isLoading } = useQuery({
    queryKey: ["employee-allocations-archive", employee.id],
    queryFn: () => allocationApi.getByEmployee(employee.id),
    staleTime: 0,
  });

  const hasAllocations = allocations && allocations.length > 0;

  return (
    <Modal isOpen onClose={onClose} size="md" maxHeight="90vh">
      <Modal.Header onClose={onClose}>
        <div className="flex items-center gap-3">
          <IconTile icon={AlertCircle} tone={hasAllocations ? "amber" : "red"} />
          <div>
            <h2 className="text-[14.5px] font-semibold text-ink">
              Archive Employee
            </h2>
            <p className="text-[12px] text-muted">
              {formatDisplayName(employee.name)}
            </p>
          </div>
        </div>
      </Modal.Header>

      {isLoading ? (
        <Modal.Body>
          <div className="flex items-center justify-center h-48 text-slate-400 text-sm">
            <Spinner size="sm" color="indigo" text="Checking allocations..." />
          </div>
        </Modal.Body>
      ) : (
        <>
          <Modal.Body className="space-y-4">
            {/* Warning when the employee is still allocated */}
            {hasAllocations && (
              <div className="space-y-3">
                <p className="text-[13px] leading-relaxed text-ink">
                  <strong>{formatDisplayName(employee.name)}</strong> is currently
                  allocated to the following project
                  {allocations.length === 1 ? "" : "s"}. Archiving will{" "}
                  <strong>remove them from all of these projects</strong> and then
                  archive the employee.
                </p>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-2 max-h-48 overflow-y-auto">
                  {allocations.map((alloc) => (
                    <div
                      key={alloc.id}
                      className="flex justify-between items-center text-xs text-slate-700 font-medium"
                    >
                      <span>
                        {alloc.sub_project_name ||
                          alloc.project_name ||
                          `Project (ID: ${alloc.sub_project_id})`}
                      </span>
                      <span className="text-slate-400 font-normal">
                        {alloc.total_daily_hours}h/day
                        {alloc.allocation_percentage != null
                          ? ` (${alloc.allocation_percentage}%)`
                          : ""}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Standard confirmation copy (always shown) */}
            <div className="space-y-4">
              <p className="text-[13px] leading-relaxed text-ink">
                Are you sure you want to archive{" "}
                <strong>{formatDisplayName(employee.name)}</strong>?
              </p>
              <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 space-y-2.5">
                <div className="flex gap-2.5 text-[12px] leading-relaxed text-ink">
                  <span className="flex-shrink-0">
                    <Lock className="w-4 h-4 text-amber-500" />
                  </span>
                  <span>
                    System access to the portal will be immediately revoked.
                  </span>
                </div>
                {hasAllocations && (
                  <div className="flex gap-2.5 text-[12px] leading-relaxed text-ink">
                    <span className="flex-shrink-0">
                      <UserMinus className="w-4 h-4 text-amber-500" />
                    </span>
                    <span>
                      They will be removed from all currently allocated projects.
                    </span>
                  </div>
                )}
                <div className="flex gap-2.5 text-[12px] leading-relaxed text-ink">
                  <span className="flex-shrink-0">
                    <Archive className="w-4 h-4 text-amber-500" />
                  </span>
                  <span>
                    All historical data (leaves, project allocations history)
                    will be preserved for records.
                  </span>
                </div>
                <div className="flex gap-2.5 text-[12px] leading-relaxed text-ink">
                  <span className="flex-shrink-0">
                    <RotateCcw className="w-4 h-4 text-amber-500" />
                  </span>
                  <span>
                    You can restore this employee at any time from the
                    &quot;Archived / former&quot; tab. Previous project
                    allocations are <strong>not</strong> restored.
                  </span>
                </div>
              </div>
            </div>
          </Modal.Body>

          <Modal.Footer>
            <Button variant="cancel" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="warning"
              onClick={onConfirm}
              disabled={isPending}
              isLoading={isPending}
            >
              {!isPending &&
                (hasAllocations
                  ? "Remove from projects & Archive"
                  : "Archive")}
            </Button>
          </Modal.Footer>
        </>
      )}
    </Modal>
  );
}

function EmployeeRestoreModal({ employee, onClose, onConfirm, isPending }) {
  return (
    <Modal isOpen onClose={onClose} size="md" maxHeight="90vh">
      <Modal.Header onClose={onClose}>
        <div className="flex items-center gap-3">
          <IconTile icon={RotateCcw} tone="green" />
          <div>
            <h2 className="text-[14.5px] font-semibold text-ink">
              Restore Employee
            </h2>
            <p className="text-[12px] text-muted">{formatDisplayName(employee.name)}</p>
          </div>
        </div>
      </Modal.Header>

      <Modal.Body className="space-y-4">
        <p className="text-[13px] leading-relaxed text-ink">
          Are you sure you want to restore <strong>{formatDisplayName(employee.name)}</strong> as
          an active employee?
        </p>
        <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 space-y-2.5">
          <div className="flex gap-2.5 text-[12px] leading-relaxed text-ink">
            <span className="flex-shrink-0"><KeyRound className="w-4 h-4 text-emerald-500" /></span>
            <span>
              Their portal account will be reactivated, allowing them to log in
              again.
            </span>
          </div>
          <div className="flex gap-2.5 text-[12px] leading-relaxed text-ink">
            <span className="flex-shrink-0"><Users className="w-4 h-4 text-emerald-500" /></span>
            <span>They will show up in the active employee list.</span>
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="cancel" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="success"
          onClick={onConfirm}
          disabled={isPending}
          isLoading={isPending}
        >
          {!isPending && "Restore"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}

function EmployeeConvertToFulltimeModal({
  employee,
  onClose,
  onConfirm,
  isPending,
}) {
  return (
    <Modal isOpen onClose={onClose} size="md" maxHeight="90vh">
      <Modal.Header onClose={onClose}>
        <div className="flex items-center gap-3">
          <IconTile icon={ArrowUpCircle} tone="brand" />
          <div>
            <h2 className="text-[14.5px] font-semibold text-ink">
              Convert to Full-time
            </h2>
            <p className="text-[12px] text-muted">{formatDisplayName(employee.name)}</p>
          </div>
        </div>
      </Modal.Header>

      <Modal.Body className="space-y-4">
        <p className="text-[13px] leading-relaxed text-ink">
          Convert <strong>{formatDisplayName(employee.name)}</strong> from Intern to Full-time
          employee?
        </p>
        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 space-y-2.5">
          <div className="flex gap-2.5 text-[12px] leading-relaxed text-ink">
            <span className="flex-shrink-0"><FileText className="w-4 h-4 text-indigo-500" /></span>
            <span>
              This updates the existing record in place — all leave, payroll,
              performance and other history is preserved.
            </span>
          </div>
          <div className="flex gap-2.5 text-[12px] leading-relaxed text-ink">
            <span className="flex-shrink-0"><Briefcase className="w-4 h-4 text-indigo-500" /></span>
            <span>Full-time leave entitlements will apply going forward.</span>
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="cancel" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={onConfirm} disabled={isPending} isLoading={isPending}>
          {!isPending && "Convert"}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}


function DocsSummaryCell({ employeeId, onOpen }) {
  const { data } = useQuery({
    queryKey: ["employee-docs-summary", employeeId],
    queryFn: () => employeeDocumentApi.summary(employeeId),
    staleTime: 60_000,
  });
  const present = data?.present ?? 0;
  const total = data?.total ?? 6;
  return (
    <IconButton icon={FileText} label={`${present} of ${total} documents`} onClick={onOpen}>
      {present < total && (
        <span className="absolute right-1 top-1 h-[7px] w-[7px] rounded-full border border-white bg-[#F2A51F]" />
      )}
    </IconButton>
  );
}

function EmployeeCredentialsModal({ credentials, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!credentials) return null;

  const handleCopy = () => {
    const text = `PM Portal Login Credentials\n---------------------------\nName: ${credentials.name}\nEmail: ${credentials.email}\nTemporary Password: ${credentials.temp_password}\nPortal Link: ${credentials.portal_url}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success("Credentials copied to clipboard!");
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <Modal isOpen onClose={onClose} size="md" maxHeight="90vh">
      <Modal.Header onClose={onClose}>
        <div className="flex items-center gap-2">
          <IconTile icon={KeyRound} tone="green" />
          <div>
            <h3 className="text-[14.5px] font-semibold text-ink">
              Employee added
            </h3>
            <p className="text-[12px] text-muted">
              Sign-in details for the first visit
            </p>
          </div>
        </div>
      </Modal.Header>
      <Modal.Body className="space-y-4">
        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3.5 text-xs text-emerald-800 flex items-start gap-2">
          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold">Welcome email dispatched:</span> A welcome notification with these temporary credentials has been automatically sent to <strong>{credentials.email}</strong>.
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex justify-between items-center text-sm border-b border-slate-200 pb-2">
            <span className="text-gray-500 font-medium">Employee Name</span>
            <span className="font-semibold text-gray-900">{credentials.name}</span>
          </div>
          <div className="flex justify-between items-center text-sm border-b border-slate-200 pb-2">
            <span className="text-gray-500 font-medium">Email / Username</span>
            <span className="font-mono text-gray-900">{credentials.email}</span>
          </div>
          <div className="flex justify-between items-center text-sm border-b border-slate-200 pb-2">
            <span className="text-gray-500 font-medium">Temporary Password</span>
            <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-100 select-all">
              {credentials.temp_password}
            </span>
          </div>
          <div className="flex justify-between items-center text-sm">
            <span className="text-gray-500 font-medium">Portal URL</span>
            <a
              href={credentials.portal_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-indigo-600 hover:text-indigo-800 underline truncate max-w-[220px]"
            >
              {credentials.portal_url}
            </a>
          </div>
        </div>

        <p className="text-xs text-gray-500 italic">
          * The employee will be prompted to choose a permanent, private password immediately upon their first login.
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button
          type="button"
          variant="secondary"
          onClick={handleCopy}
          className="flex items-center gap-1.5"
        >
          {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? "Copied" : "Copy Credentials"}</span>
        </Button>
        <Button type="button" onClick={onClose}>
          Done
        </Button>
      </Modal.Footer>
    </Modal>
  );
}


// Order matters only for the dropdown. "Team Lead" grants the PM portal in read-only
// form — the mapping that makes that happen lives in DESIGNATION_ROLE_MAP
// (backend/app/api/employees.py) and DESIGNATION_ACCESS (backend/app/api/auth.py).
const ALLOWED_DESIGNATIONS = [
  "Admin",
  "HR",
  "Annotator/ Reviewer",
  "Program Manager",
  "Team Lead",
  "Developer",
];

// Custom Multi-Select Dropdown Component
const MultiSelectDropdown = ({
  name,
  defaultValue = [],
  predefinedSkills,
  queryClient,
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState(defaultValue);
  const [customSkill, setCustomSkill] = useState("");
  const [allSkills, setAllSkills] = useState(predefinedSkills);
  const dropdownRef = useRef(null);

  // Update allSkills when predefinedSkills changes
  useEffect(() => {
    setAllSkills(predefinedSkills);
  }, [predefinedSkills]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleSkill = (skill) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill],
    );
  };

  const addCustomSkill = async () => {
    const skill = customSkill.trim();
    if (skill && !allSkills.includes(skill)) {
      // Add to local state immediately
      setAllSkills((prev) => [...prev, skill]);
      setSelectedSkills((prev) => [...prev, skill]);
      setCustomSkill("");

      // Create skill in backend and refresh the list
      try {
        await skillApi.create({ name: skill });
        queryClient.invalidateQueries(["skills"]);
      } catch (error) {
        console.error("Failed to create skill:", error);
        toast.error("Failed to create custom skill");
      }
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addCustomSkill();
    }
  };

  return (
    <div ref={dropdownRef} className="relative">
      {/* Hidden input to submit form data */}
      <input type="hidden" name={name} value={selectedSkills.join(",")} />

      {/* Dropdown trigger */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="min-h-[37px] w-full cursor-pointer rounded-control border border-line bg-white px-3 py-1.5 outline-none flex items-center justify-between min-h-[42px]"
      >
        <div className="flex flex-wrap gap-1 flex-1">
          {selectedSkills.length > 0 ? (
            selectedSkills.map((skill, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 rounded-md border border-brand-line bg-brand-soft px-2 py-0.5 text-[11.5px] font-semibold text-brand-dark"
              >
                {skill}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSkill(skill);
                  }}
                  className="hover:text-red-600 transition-colors"
                  title="Remove skill"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))
          ) : (
            <span className="text-[13px] text-muted">Select skills...</span>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
        />
      </div>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-350 rounded-lg shadow-xl max-h-80 flex flex-col overflow-hidden">
          <div className="overflow-y-auto flex-1">
            {allSkills.length === 0 ? (
              <div className="px-4 py-3 text-sm text-gray-500 text-center">
                No skills available. Add one below!
              </div>
            ) : (
              allSkills.map((skill) => (
                <div
                  key={skill}
                  className="flex items-center justify-between px-4 py-2 hover:bg-gray-50 cursor-pointer transition-colors group"
                >
                  <label className="flex items-center flex-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedSkills.includes(skill)}
                      onChange={() => toggleSkill(skill)}
                      className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-brand"
                    />
                    <span className="ml-2 text-sm text-gray-900">{skill}</span>
                  </label>
                  <button
                    type="button"
                    onClick={async (e) => {
                      e.stopPropagation();
                      try {
                        const skillObj = (
                          queryClient.getQueryData(["skills"]) || []
                        ).find((s) => s.name === skill);
                        if (skillObj) {
                          await skillApi.delete(skillObj.id);
                          queryClient.invalidateQueries(["skills"]);
                        }
                        setAllSkills((prev) => prev.filter((s) => s !== skill));
                        setSelectedSkills((prev) =>
                          prev.filter((s) => s !== skill),
                        );
                        toast.success(`Skill "${skill}" deleted`);
                      } catch (err) {
                        toast.error("Failed to delete skill");
                      }
                    }}
                    className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 p-1 transition-opacity"
                    title="Delete skill"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Add custom skill section */}
          <div className="border-t border-slate-200 p-3 bg-slate-50 flex-shrink-0">
            <div className="flex gap-2">
              <input
                type="text"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Add custom skill..."
                className="flex-1 px-3 py-1.5 text-sm border border-slate-350 rounded-md focus:ring-2 focus:ring-blue-100 focus:border-brand outline-none transition-all"
              />
              <Button
                type="button"
                variant="blue"
                size="sm"
                onClick={addCustomSkill}
              >
                Add
              </Button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400 font-medium">
              Press Enter or click Add
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

const DesignationMultiSelect = ({ options, value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const toggle = (opt) => {
    onChange(
      value.includes(opt) ? value.filter((v) => v !== opt) : [...value, opt],
    );
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className="flex items-center gap-2 px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-100 outline-none w-full justify-between"
      >
        <span
          className={`truncate ${value.length === 0 ? "text-slate-500" : "text-slate-800 font-medium"}`}
        >
          {value.length === 0
            ? "Designation"
            : value.length === 1
              ? value[0]
              : `${value.length} selected`}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 transition-transform flex-shrink-0 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full min-w-[200px] bg-white border border-slate-200 rounded-lg shadow-lg py-1">
          {value.length > 0 && (
            <button
              onClick={() => onChange([])}
              className="w-full text-left px-4 py-1.5 text-xs text-slate-400 hover:text-slate-600 border-b border-slate-100 mb-1"
            >
              Clear all
            </button>
          )}
          {options.map((opt) => (
            <label
              key={opt}
              className="flex items-center gap-3 px-4 py-2 hover:bg-slate-50 cursor-pointer text-sm"
            >
              <input
                type="checkbox"
                checked={value.includes(opt)}
                onChange={() => toggle(opt)}
                className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
              />
              <span className="text-slate-700">{opt}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
};

const SORT_OPTIONS = [
  { value: "", label: "Default" },
  { value: "name-asc", label: "Name (A–Z)" },
  { value: "name-desc", label: "Name (Z–A)" },
];

const TIME_OPTIONS = [
  { value: "before_9", label: "Before 9:00 AM" },
  { value: "9_10", label: "9:00 – 10:00 AM" },
  { value: "10_11", label: "10:00 – 11:00 AM" },
  { value: "11_12", label: "11:00 – 12:00 PM" },
  { value: "after_11", label: "After 11:00 AM" },
  { value: "custom", label: "Custom range" },
];

const FLOOR_OPTIONS = [
  { value: "7", label: "Floor 7" },
  { value: "9", label: "Floor 9" },
  { value: "15", label: "Floor 15" },
  { value: "17", label: "Floor 17" },
];

// Toolbar "Filter" button — collapses Skills, Designation, Type, Work Model, Time, and Floor filters into a popover.
const FiltersMenu = ({
  predefinedSkills,
  skillFilter,
  setSkillFilter,
  designationOptions,
  designationFilter,
  setDesignationFilter,
  typeFilter,
  setTypeFilter,
  typeOptions,
  workModelFilter,
  setWorkModelFilter,
  workModelOptions,
  timeFilter,
  setTimeFilter,
  customTimeFrom,
  setCustomTimeFrom,
  customTimeTo,
  setCustomTimeTo,
  officeFloorFilter,
  setOfficeFloorFilter,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const alignClass = useDynamicPopover(ref, open, 416); // 26rem = 416px

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const activeCount =
    (Array.isArray(skillFilter) ? skillFilter.length : (skillFilter ? 1 : 0)) +
    (Array.isArray(designationFilter) ? designationFilter.length : 0) +
    (Array.isArray(typeFilter) ? typeFilter.length : (typeFilter ? 1 : 0)) +
    (Array.isArray(workModelFilter) ? workModelFilter.length : (workModelFilter ? 1 : 0)) +
    (Array.isArray(timeFilter) ? timeFilter.length : 0) +
    (Array.isArray(officeFloorFilter) ? officeFloorFilter.length : 0) +
    (Array.isArray(timeFilter) && timeFilter.includes("custom") && (customTimeFrom || customTimeTo) ? 1 : 0);

  return (
    <div ref={ref} className="relative">
      <FilterButton icon={SlidersHorizontal} open={open} count={activeCount} onClick={() => setOpen((o) => !o)}>
        Filters
      </FilterButton>

      {open && (
        <div className={`absolute ${alignClass} z-40 mt-1.5 w-[22rem] max-w-[calc(100vw-2rem)] rounded-[12px] border border-line bg-white p-3.5 shadow-pop sm:w-[26rem]`}>
          <div className="grid grid-cols-2 gap-x-2.5 gap-y-2.5">
            <div className="space-y-1">
              <label className="text-[12px] font-semibold text-ink">
                Skills
              </label>
              <MultiSelect
                options={predefinedSkills.map((s) => ({ value: s, label: s }))}
                value={Array.isArray(skillFilter) ? skillFilter : (skillFilter ? [skillFilter] : [])}
                onChange={(val) => {
                  setSkillFilter(val);
                  onChange?.();
                }}
                placeholder="Any skill"
                searchable
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-semibold text-ink">
                Designation
              </label>
              <MultiSelect
                options={designationOptions.map((d) => ({ value: d, label: d }))}
                value={Array.isArray(designationFilter) ? designationFilter : []}
                onChange={(val) => {
                  setDesignationFilter(val);
                  onChange?.();
                }}
                placeholder="Any designation"
                searchable
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-semibold text-ink">
                Type
              </label>
              <MultiSelect
                options={typeOptions.map((t) => ({ value: t, label: t }))}
                value={Array.isArray(typeFilter) ? typeFilter : (typeFilter ? [typeFilter] : [])}
                onChange={(val) => {
                  setTypeFilter(val);
                  onChange?.();
                }}
                placeholder="Any type"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-semibold text-ink">
                Work model
              </label>
              <MultiSelect
                options={workModelOptions.map((w) => ({ value: w, label: w }))}
                value={Array.isArray(workModelFilter) ? workModelFilter : (workModelFilter ? [workModelFilter] : [])}
                onChange={(val) => {
                  setWorkModelFilter(val);
                  onChange?.();
                }}
                placeholder="Any work model"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-semibold text-ink">
                Check-in time
              </label>
              <MultiSelect
                options={TIME_OPTIONS}
                value={Array.isArray(timeFilter) ? timeFilter : []}
                closeOnSelectValues={["custom"]}
                onChange={(val) => {
                  setTimeFilter(val);
                  onChange?.();
                }}
                placeholder="Any time"
              />
              {Array.isArray(timeFilter) && timeFilter.includes("custom") && (
                <div className="mt-1 flex items-center gap-1">
                  <input
                    type="time"
                    value={customTimeFrom || ""}
                    onChange={(e) => {
                      setCustomTimeFrom(e.target.value);
                      onChange?.();
                    }}
                    className="h-[29px] w-full min-w-0 rounded-[7px] border border-line px-1.5 text-[12px] focus:border-brand focus:outline-none"
                  />
                  <span className="text-[12px] text-muted">to</span>
                  <input
                    type="time"
                    value={customTimeTo || ""}
                    onChange={(e) => {
                      setCustomTimeTo(e.target.value);
                      onChange?.();
                    }}
                    className="h-[29px] w-full min-w-0 rounded-[7px] border border-line px-1.5 text-[12px] focus:border-brand focus:outline-none"
                  />
                </div>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-[12px] font-semibold text-ink">
                Office floor
              </label>
              <MultiSelect
                options={FLOOR_OPTIONS}
                value={Array.isArray(officeFloorFilter) ? officeFloorFilter : []}
                onChange={(val) => {
                  setOfficeFloorFilter(val);
                  onChange?.();
                }}
                placeholder="Any floor"
              />
            </div>
          </div>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setSkillFilter([]);
                setDesignationFilter([]);
                setTypeFilter([]);
                setWorkModelFilter([]);
                setTimeFilter([]);
                setCustomTimeFrom("");
                setCustomTimeTo("");
                setOfficeFloorFilter([]);
                onChange?.();
              }}
              className="mt-3 w-full cursor-pointer border-t border-line-faint pt-2.5 text-center text-[12.5px] font-semibold text-brand-dark hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// Toolbar "Sort by" menu (Untitled-UI style).
const SortMenu = ({ sortBy, setSortBy }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const alignClass = useDynamicPopover(ref, open, 192); // w-48 = 192px

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const current = SORT_OPTIONS.find((o) => o.value === sortBy);

  return (
    <div ref={ref} className="relative">
      <FilterButton icon={ArrowUpDown} open={open} onClick={() => setOpen((o) => !o)}>
        Sort by{current?.value ? `: ${current.label}` : ""}
      </FilterButton>

      {open && (
        <div className={`absolute ${alignClass} z-40 mt-1.5 w-48 rounded-control border border-line bg-white p-1 shadow-pop`}>
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value || "default"}
              type="button"
              onClick={() => {
                setSortBy(opt.value);
                setOpen(false);
              }}
              className="w-full flex items-center justify-between gap-2 rounded-[7px] px-2.5 py-[7px] text-[12.5px] text-ink transition-colors hover:bg-surface-head"
            >
              {opt.label}
              {sortBy === opt.value && (
                <Check className="w-4 h-4 text-indigo-600" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/** One filter that is on, with a button to turn it off. */
const FilterChip = ({ children, onRemove }) => (
  <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brand-line bg-brand-soft py-[3px] pl-3 pr-1.5 text-[12px] font-semibold text-brand-dark">
    <span className="truncate">{children}</span>
    <button
      type="button"
      onClick={onRemove}
      aria-label="Remove this filter"
      className="grid h-[18px] w-[18px] shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:bg-brand hover:text-white"
    >
      <X className="h-3 w-3" aria-hidden="true" />
    </button>
  </span>
);

const percentOf = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

const EmployeesPage = () => {
  const queryClient = useQueryClient();
  const location = useLocation();
  const isHrOps = location.pathname.startsWith('/hr');
  const [searchParams, setSearchParams] = useSearchParams();
  const idleOnly = searchParams.get("idleOnly") === "true";
  const statusParam = searchParams.get("status");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [availabilityEmployee, setAvailabilityEmployee] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [restoreTarget, setRestoreTarget] = useState(null);
  const [convertToFulltimeTarget, setConvertToFulltimeTarget] = useState(null);
  const [newlyCreatedCredentials, setNewlyCreatedCredentials] = useState(null);
  const [docDrawerEmployee, setDocDrawerEmployee] = useState(null);
  const [formDesignation, setFormDesignation] = useState("Annotator/ Reviewer");
  const [formEmployeeType, setFormEmployeeType] = useState("Full-time");
  const [formWorkModel, setFormWorkModel] = useState("WFO");
  const PAGE_SIZE = 10;

  // ============================================================
  // PERSISTENCE KEYS
  // ============================================================
  // Root key  → remembers which tab the user was on
  //             (Active Team + All/Active/Inactive/Idle, or Archived)
  // Tab key   → remembers filters / search / page / scroll per top-level tab
  // ============================================================

  const PAGE_KEY = "employees";

  const tabKey = statusParam === "archived" ? "archived" : "active";
  const TAB_PAGE_KEY = `${PAGE_KEY}:${tabKey}`;

  const setPageState = usePageStateStore((s) => s.setPageState);

  // Root: last status (null = Active Team → All)
  const rootSaved = usePageStateStore((s) => s.pages[PAGE_KEY] || {});

  // Per-tab: filters, search, page
  const saved = usePageStateStore((s) => s.pages[TAB_PAGE_KEY] || {});

  // ============================================================
  // LOCAL STATE (hydrated from store)
  // ============================================================

  const [searchQuery, setSearchQuery] = useState(saved.searchQuery ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(saved.searchQuery ?? "");
  const [skillFilter, setSkillFilter] = useState(
    Array.isArray(saved.skillFilter) ? saved.skillFilter : (saved.skillFilter ? [saved.skillFilter] : [])
  );
  const [designationFilter, setDesignationFilter] = useState(
    Array.isArray(saved.designationFilter) ? saved.designationFilter : []
  );
  const [sortBy, setSortBy] = useState(saved.sortBy ?? "");
  const [colDesignation, setColDesignation] = useState(
    saved.colDesignation ?? "",
  );
  const [colType, setColType] = useState(
    Array.isArray(saved.colType) ? saved.colType : (saved.colType ? [saved.colType] : [])
  );
  const [colWorkModel, setColWorkModel] = useState(
    Array.isArray(saved.colWorkModel) ? saved.colWorkModel : (saved.colWorkModel ? [saved.colWorkModel] : [])
  );
  const [timeFilter, setTimeFilter] = useState(
    Array.isArray(saved.timeFilter) ? saved.timeFilter : []
  );
  const [customTimeFrom, setCustomTimeFrom] = useState(saved.customTimeFrom ?? "");
  const [customTimeTo, setCustomTimeTo] = useState(saved.customTimeTo ?? "");
  const [officeFloorFilter, setOfficeFloorFilter] = useState(
    Array.isArray(saved.officeFloorFilter) ? saved.officeFloorFilter : []
  );
  const [currentPage, setCurrentPage] = useState(saved.currentPage ?? 1);

  // ============================================================
  // 1. Restore status tab into the URL (runs once on mount)
  // ============================================================
  useEffect(() => {
    // Nothing stored yet → leave URL as-is
    if (!("statusParam" in rootSaved)) return;

    const lastStatus = rootSaved.statusParam; // string | null
    const params = new URLSearchParams(searchParams);
    const current = params.get("status");

    if (lastStatus === null || lastStatus === "") {
      // User was on Active Team → All
      if (current !== null) {
        params.delete("status");
        setSearchParams(params, { replace: true });
      }
    } else if (current !== lastStatus) {
      // User was on Active / Inactive / Idle / Archived
      params.set("status", lastStatus);
      setSearchParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // intentionally only on mount

  // ============================================================
  // 2. Persist the status tab whenever it changes
  // ============================================================
  useEffect(() => {
    setPageState(PAGE_KEY, {
      statusParam: statusParam || null, // null = "All"
    });
  }, [statusParam, setPageState]);

  // ============================================================
  // 3. Re-hydrate filters / page when switching Active ↔ Archived
  //    (component stays mounted, so useState initial values are ignored)
  // ============================================================
  useEffect(() => {
    const next = usePageStateStore.getState().pages[TAB_PAGE_KEY] || {};
    setSearchQuery(next.searchQuery ?? "");
    setDebouncedSearch(next.searchQuery ?? "");
    setSkillFilter(
      Array.isArray(next.skillFilter) ? next.skillFilter : (next.skillFilter ? [next.skillFilter] : [])
    );
    setDesignationFilter(
      Array.isArray(next.designationFilter) ? next.designationFilter : []
    );
    setSortBy(next.sortBy ?? "");
    setColDesignation(next.colDesignation ?? "");
    setColType(
      Array.isArray(next.colType) ? next.colType : (next.colType ? [next.colType] : [])
    );
    setColWorkModel(
      Array.isArray(next.colWorkModel) ? next.colWorkModel : (next.colWorkModel ? [next.colWorkModel] : [])
    );
    setTimeFilter(Array.isArray(next.timeFilter) ? next.timeFilter : []);
    setCustomTimeFrom(next.customTimeFrom ?? "");
    setCustomTimeTo(next.customTimeTo ?? "");
    setOfficeFloorFilter(Array.isArray(next.officeFloorFilter) ? next.officeFloorFilter : []);
    setCurrentPage(next.currentPage ?? 1);
  }, [TAB_PAGE_KEY]);

  // ============================================================
  // 4. Persist filters / search / page for the current tab
  // ============================================================
  useEffect(() => {
    setPageState(TAB_PAGE_KEY, {
      searchQuery,
      skillFilter,
      designationFilter,
      sortBy,
      colDesignation,
      colType,
      colWorkModel,
      timeFilter,
      customTimeFrom,
      customTimeTo,
      officeFloorFilter,
      currentPage,
    });
  }, [
    TAB_PAGE_KEY,
    searchQuery,
    skillFilter,
    designationFilter,
    sortBy,
    colDesignation,
    colType,
    colWorkModel,
    timeFilter,
    customTimeFrom,
    customTimeTo,
    officeFloorFilter,
    currentPage,
    setPageState,
  ]);

  // ============================================================
  // 5. Scroll position
  // ============================================================
  usePageScroll(TAB_PAGE_KEY);

  // Fetch employee stats for KPI cards
  const { data: employeeStats } = useQuery({
    queryKey: ["employee-stats"],
    queryFn: () => employeeApi.getStats(),
  });

  // Fetch paginated employees for the grid
  const { data: paginatedEmployeesData, isLoading, isFetching } = useQuery({
    queryKey: [
      "employees-paginated",
      currentPage,
      PAGE_SIZE,
      statusParam,
      debouncedSearch,
      skillFilter,
      designationFilter,
      colDesignation,
      colType,
      sortBy,
      timeFilter,
      customTimeFrom,
      customTimeTo,
      officeFloorFilter,
      colWorkModel,
    ],
    queryFn: () =>
      employeeApi.getPaginated({
        page: currentPage,
        limit: PAGE_SIZE,
        status: statusParam || undefined,
        include_archived: statusParam === "archived",
        search: debouncedSearch || undefined,
        skill: Array.isArray(skillFilter) && skillFilter.length > 0 ? skillFilter.join(",") : (typeof skillFilter === "string" && skillFilter ? skillFilter : undefined),
        designation: Array.isArray(designationFilter) && designationFilter.length > 0 ? designationFilter.join(",") : undefined,
        col_designation: colDesignation || undefined,
        col_type: Array.isArray(colType) && colType.length > 0 ? colType.join(",") : (typeof colType === "string" && colType ? colType : undefined),
        sort_by: sortBy || undefined,
        time_filter: Array.isArray(timeFilter) && timeFilter.length > 0 ? timeFilter.join(",") : undefined,
        time_from: customTimeFrom || undefined,
        time_to: customTimeTo || undefined,
        office_floor: Array.isArray(officeFloorFilter) && officeFloorFilter.length > 0 ? officeFloorFilter.join(",") : undefined,
        col_work_model: Array.isArray(colWorkModel) && colWorkModel.length > 0 ? colWorkModel.join(",") : (typeof colWorkModel === "string" && colWorkModel ? colWorkModel : undefined),
      }),
    placeholderData: (prev) => prev,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const employees = paginatedEmployeesData?.items || [];
  const totalEmployeesFiltered = paginatedEmployeesData?.total ?? employees.length;
  const [isExporting, setIsExporting] = useState(false);

  const handleExportExcel = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const params = {
        status: statusParam || undefined,
        include_archived: statusParam === "archived",
        search: debouncedSearch || undefined,
        skill: Array.isArray(skillFilter) && skillFilter.length > 0 ? skillFilter.join(",") : (typeof skillFilter === "string" && skillFilter ? skillFilter : undefined),
        designation: Array.isArray(designationFilter) && designationFilter.length > 0 ? designationFilter.join(",") : undefined,
        col_designation: colDesignation || undefined,
        col_type: Array.isArray(colType) && colType.length > 0 ? colType.join(",") : (typeof colType === "string" && colType ? colType : undefined),
        sort_by: sortBy || undefined,
        time_filter: Array.isArray(timeFilter) && timeFilter.length > 0 ? timeFilter.join(",") : undefined,
        time_from: customTimeFrom || undefined,
        time_to: customTimeTo || undefined,
        office_floor: Array.isArray(officeFloorFilter) && officeFloorFilter.length > 0 ? officeFloorFilter.join(",") : undefined,
        col_work_model: Array.isArray(colWorkModel) && colWorkModel.length > 0 ? colWorkModel.join(",") : (typeof colWorkModel === "string" && colWorkModel ? colWorkModel : undefined),
      };
      const filename = statusParam ? `employees_${statusParam}.xlsx` : "employees.xlsx";
      await downloadExcelFile(() => employeeApi.exportExcel(params), filename);
    } finally {
      setIsExporting(false);
    }
  };

  // Allocations, SubProjects, and MainProjects are now efficiently JOINed on the backend
  // and returned within the paginated `employees` items. No global fetch needed!


  // Who is away today drives the Inactive bucket. GET /leaves filters by
  // overlap (end_date >= start param AND start_date <= end param), so asking
  // for today..today returns every leave that covers today — including
  // multi-day ones that started earlier.
  const todayStr = todayLocalISO();
  const { data: leavesToday = [] } = useQuery({
    queryKey: ["leaves", "today", todayStr],
    queryFn: () =>
      leaveApi.getAll({ start_date: todayStr, end_date: todayStr }),
  });


  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Client-first, server-second search. The loaded roster is checked before any
  // request goes out; only a term that matches nobody here is worth asking the
  // server about, which is the case that matters for Encord IDs — the ID may
  // belong to someone outside the current view (archived, or a roster the client
  // has not loaded). Both lists are consulted because `allStaff` spans archived
  // employees while `employees` is the current tab's scope.
  const serverSearchTerm = debouncedSearch.trim();
  const clientKnowsTerm =
    serverSearchTerm.length === 0 ||
    (() => {
      const term = serverSearchTerm.toLowerCase();
      return employees.some((e) => matchesSearchTerm(e, term));
    })();
  // Two characters is the floor: shorter terms match half the roster and the
  // answer would be useless even if the request were cheap.
  const shouldSearchServer = serverSearchTerm.length >= 2 && !clientKnowsTerm;

  const { data: serverMatches = [], isFetching: serverSearching } = useQuery({
    queryKey: ["employees", "search", serverSearchTerm],
    queryFn: () =>
      employeeApi.getAll({ search: serverSearchTerm, include_archived: true }),
    enabled: shouldSearchServer,
    staleTime: 60_000,
  });

  // employee id -> Set<project name>. Shared with the Dashboard via
  // utils/workforce so both pages credit program managers the same way — a PM
  // running projects is working even with no allocation of their own, whether
  // that assignment sits on the main project or directly on the sub-project.
  // Stored status is deliberately not consulted: hiding a stored-"inactive"
  // person's real allocations would have filed them as Idle regardless of what
  // they are actually working on.
  const onLeaveTodayIds = getOnLeaveTodayIds(leavesToday, todayStr);
  const isOnLeaveToday = (e) => onLeaveTodayIds.has(String(e.id));
  const hasProject = (e) => e.assigned_projects && e.assigned_projects.length > 0;

  const onRosterCount = employeeStats?.total || 0;
  const activeCount = employeeStats?.by_status?.active || 0;
  const inactiveCount = employeeStats?.by_status?.inactive || 0;
  const idleCount = employeeStats?.by_status?.idle || 0;

  // Tab totals read from the include_archived query so both tabs show a count
  // no matter which one is currently loaded. While that query is still in
  // flight the counts are hidden rather than rendering a misleading 0.
  const archivedTeamCount = employeeStats?.by_status?.archived || 0;
  const activeTeamCount = employeeStats?.total || 0;
  const hasTeamCounts = !!employeeStats;

  // Everything below counts the ON-ROSTER population, matching the headline on
  // each card. These previously ran over allStaff, which includes the archived /
  // former staff — that is why Work Model showed WFO 229 beneath a 204 total.
  // KPI Classification 2: Type (Full-time, Intern, Contract)
  const fullTimeCount = Object.entries(employeeStats?.by_type_active || {}).reduce((sum, [type, count]) => {
    const t = (type || "").toLowerCase();
    return (t.includes("full") || t === "fulltime") ? sum + count : sum;
  }, 0);

  const internCount = Object.entries(employeeStats?.by_type_active || {}).reduce((sum, [type, count]) => {
    const t = (type || "").toLowerCase();
    return t.includes("intern") ? sum + count : sum;
  }, 0);

  const contractCount = Object.entries(employeeStats?.by_type_active || {}).reduce((sum, [type, count]) => {
    const t = (type || "").toLowerCase();
    return (t.includes("contract") || t.includes("part")) ? sum + count : sum;
  }, 0);

  // KPI Classification 3: Roles (Project Managers, Annotator/Reviewer, Team Leads / TL)
  const pmCount =
    Object.entries(employeeStats?.by_designation || {})
      .filter(([d]) => d.toLowerCase().includes("manager") || d.toLowerCase().includes("pm"))
      .reduce((sum, [_, count]) => sum + count, 0);

  const annotatorCount =
    Object.entries(employeeStats?.by_designation || {})
      .filter(([d]) => d.toLowerCase().includes("annotator") || d.toLowerCase().includes("reviewer"))
      .reduce((sum, [_, count]) => sum + count, 0);

  const tlCount =
    Object.entries(employeeStats?.by_designation || {})
      .filter(([d]) => d.toLowerCase().includes("team lead") || d.toLowerCase() === "tl")
      .reduce((sum, [_, count]) => sum + count, 0);

  // KPI Classification 4: Work Model (WFO, WFH, Hybrid)
  const byWorkModel = employeeStats?.by_work_model || {};
  const wfhCount = byWorkModel["WFH"] || 0;
  const hybridCount = byWorkModel["HYBRID"] || 0;
  const wfoCount = byWorkModel["WFO"] ?? Math.max(0, (employeeStats?.total || 0) - wfhCount - hybridCount);

  // Fetch skills from API
  const { data: skillsData = [], isLoading: skillsLoading } = useQuery({
    queryKey: ["skills"],
    queryFn: () => skillApi.getAll(),
  });

  // Extract skill names from the API response
  const predefinedSkills = skillsData.map((skill) => skill.name);

  const createMutation = useMutation({
    mutationFn: employeeApi.create,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["employees-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee-stats"] });
      queryClient.invalidateQueries({ queryKey: ["skills"] }); // Refresh skills in case new ones were added
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      setIsModalOpen(false);
      if (res && res.temp_password) {
        setNewlyCreatedCredentials({
          name: res.name,
          email: res.email,
          designation: res.designation,
          temp_password: res.temp_password,
          portal_url: res.portal_url || "https://pmportal.autonexai360.com/login/employee",
        });
      } else {
        toast.success("Employee created successfully");
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.detail || "Failed to create employee");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data, previousStatus }) => {
      const res = await employeeApi.update(id, data);
      return res;
    },
    onSuccess: (res, variables) => {
      // 1. Surgical In-Memory Cache Surgery (Law 3): Immediately update the employee in all active paginated queries in RAM
      queryClient.setQueriesData({ queryKey: ["employees-paginated"] }, (old) => {
        if (!old || !old.items) return old;
        return {
          ...old,
          items: old.items.map((emp) =>
            emp.id === res.id
              ? {
                  ...emp,
                  ...res,
                  assigned_projects: emp.assigned_projects || res.assigned_projects,
                  managers: emp.managers || res.managers,
                }
              : emp
          ),
        };
      });

      // 2. Sync canonical employee-profile key
      queryClient.setQueryData(["employee-profile", res.id], res);

      // 3. Mark queries stale for background synchronization
      queryClient.invalidateQueries({ queryKey: ["employees-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee-stats"] });
      queryClient.invalidateQueries({ queryKey: ["all-employees-kpis"] });
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["skills"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      queryClient.invalidateQueries({ queryKey: ["employee-profile"] });
      setIsModalOpen(false);
      setEditingEmployee(null);

      const newStatus = (variables?.data?.status || "").toLowerCase();
      const oldStatus = (variables?.previousStatus || "").toLowerCase();
      if (newStatus === "inactive" && oldStatus !== "inactive") {
        toast.success(
          "Status updated to Inactive and assigned projects removed",
        );
      } else {
        toast.success("Employee updated successfully");
      }

    },
    onError: (err) => {
      toast.error(err.response?.data?.detail || "Failed to update employee");
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (id) => {
      const res = await employeeApi.delete(id);
      return res;
    },
    onSuccess: (_, id) => {
      queryClient.setQueriesData({ queryKey: ["employees-paginated"] }, (old) => {
        if (!old || !old.items) return old;
        return {
          ...old,
          items: old.items.filter((emp) => emp.id !== id),
          total: Math.max(0, (old.total || 0) - 1),
        };
      });
      queryClient.invalidateQueries({ queryKey: ["employees-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee-stats"] });
      queryClient.invalidateQueries({ queryKey: ["all-employees-kpis"] });
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("Employee archived and projects unassigned");
    },
    onError: (err) => {
      toast.error(err.response?.data?.detail || "Failed to archive employee");
    },
  });

  const restoreMutation = useMutation({
    mutationFn: employeeApi.restore,
    onSuccess: (_, id) => {
      queryClient.setQueriesData({ queryKey: ["employees-paginated"] }, (old) => {
        if (!old || !old.items) return old;
        return {
          ...old,
          items: old.items.filter((emp) => emp.id !== id),
          total: Math.max(0, (old.total || 0) - 1),
        };
      });
      queryClient.invalidateQueries({ queryKey: ["employees-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee-stats"] });
      queryClient.invalidateQueries({ queryKey: ["all-employees-kpis"] });
      queryClient.invalidateQueries({ queryKey: ["allocations"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("Employee restored successfully");
    },
    onError: (err) => {
      toast.error(err.response?.data?.detail || "Failed to restore employee");
    },
  });

  const convertMutation = useMutation({
    mutationFn: ({ id, converted_by }) =>
      employeeApi.convertToFulltime(id, { converted_by }),
    onSuccess: (emp) => {
      queryClient.setQueriesData({ queryKey: ["employees-paginated"] }, (old) => {
        if (!old || !old.items) return old;
        return {
          ...old,
          items: old.items.map((e) =>
            e.id === emp.id
              ? { ...e, ...emp, employee_type: "Full-time" }
              : e
          ),
        };
      });
      queryClient.invalidateQueries({ queryKey: ["employees-paginated"] });
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["employee-stats"] });
      queryClient.invalidateQueries({ queryKey: ["all-employees-kpis"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      queryClient.invalidateQueries({ queryKey: ["employee-profile"] });
      toast.success(
        `${formatDisplayName(emp?.name) || emp?.name || "Employee"} converted to Full-time`,
      );
    },
    onError: (err) => {
      const detail = err.response?.data?.detail;
      const msg = typeof detail === "string" ? detail : (Array.isArray(detail) ? detail[0]?.msg : null);
      toast.error(msg || "Failed to convert employee");
    },
  });

  const handleConvertToFulltime = (employee) => {
    setConvertToFulltimeTarget(employee);
  };

  const handleOpenEditModal = async (employeeRow) => {
    setEditingEmployee(employeeRow);
    setFormDesignation(employeeRow.designation || "Annotator/ Reviewer");
    setFormEmployeeType(employeeRow.employee_type || "Full-time");
    setFormWorkModel(employeeRow.work_model || "WFO");
    setIsModalOpen(true);

    try {
      const fresh = await employeeApi.getOne(employeeRow.id);
      if (fresh) {
        setEditingEmployee((curr) =>
          curr && curr.id === employeeRow.id ? { ...curr, ...fresh } : curr
        );
        setFormDesignation(fresh.designation || employeeRow.designation || "Annotator/ Reviewer");
        setFormEmployeeType(fresh.employee_type || employeeRow.employee_type || "Full-time");
        setFormWorkModel(fresh.work_model || employeeRow.work_model || "WFO");
      }
    } catch {
      // Fallback silently to existing row data
    }
  };

  const closeEmployeeModal = () => {
    setIsModalOpen(false);
    setEditingEmployee(null);
    setFormDesignation("Annotator/ Reviewer");
    setFormEmployeeType("Full-time");
    setFormWorkModel("WFO");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const skillsRaw = formData.get("skills");
    const skills = skillsRaw
      ? skillsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
      : [];

    if (skills.length === 0) {
      toast.error("Please select at least one skill");
      return;
    }

    const dojVal = formData.get("date_of_joining");
    const ftStartDate = formData.get("converted_to_fulltime_at");

    const data = {
      name: formData.get("name"),
      email: formData.get("email"),
      razorpay_email: formData.get("razorpay_email")?.trim() ? formData.get("razorpay_email").trim().toLowerCase() : null,
      slack_user_id: formData.get("slack_user_id")?.trim() || null,
      date_of_joining: dojVal?.trim() || null,
      converted_to_fulltime_at:
        formEmployeeType === "Full-time"
          ? (ftStartDate?.trim() || null)
          : null,
      employee_type: formData.get("employee_type"),
      work_model: formData.get("work_model") || "WFO",
      designation: formData.get("designation") || "Annotator/ Reviewer",
      working_hours_per_day: parseFloat(formData.get("working_hours_per_day")),
      weekly_availability: parseFloat(formData.get("weekly_availability")),
      skills,
      // productivity_baseline removed
      // `status` is deliberately not sent. Active/Inactive is derived from
      // leave + allocations now, and status only carries the archived flag.
      // The create schema defaults it to "active" and the update endpoint uses
      // exclude_unset, so omitting it preserves whatever is stored.
    };

    if (editingEmployee) {
      updateMutation.mutate({
        id: editingEmployee.id,
        data,
        previousStatus: editingEmployee.status || "active",
      });
    } else {
      createMutation.mutate(data);
    }
  };

  const designationOptions = Array.from(
    new Set(Object.keys(employeeStats?.by_designation || {}).filter(Boolean)),
  ).sort();

  // Distinct values for the clickable column header filters.
  const designationValues = [
    ...new Set(employees.map((e) => e.designation).filter(Boolean)),
  ].sort();
  const typeValues = [
    ...new Set(employees.map((e) => e.employee_type).filter(Boolean)),
  ].sort();
  const workModelValues = ["WFO", "WFH", "Hybrid"];
  // Advance a header filter through [All, ...values] on each click.
  const cycleValue = (current, values) => {
    const list = ["", ...values];
    return list[(list.indexOf(current) + 1) % list.length];
  };
  // Employee header: cycle name sort default → A→Z → Z→A → default.
  const cycleNameSort = () =>
    setSortBy((s) =>
      s === "name-asc" ? "name-desc" : s === "name-desc" ? "" : "name-asc",
    );

  const filteredEmployees = employees.filter((employee) => {
    const matchesSearch = matchesSearchTerm(
      employee,
      searchQuery.trim().toLowerCase(),
    );
    const matchesSkill = (() => {
      if (!skillFilter || (Array.isArray(skillFilter) && skillFilter.length === 0)) return true;
      const skillsArr = Array.isArray(skillFilter) ? skillFilter : [skillFilter];
      return employee.skills && skillsArr.some((s) => employee.skills.includes(s));
    })();
    const matchesDesignation =
      !designationFilter || designationFilter.length === 0 ||
      designationFilter.includes(employee.designation);
    const matchesColDesignation = (() => {
      if (!colDesignation) return true;
      const d = (employee.designation || "").toLowerCase();
      if (colDesignation === "Manager") {
        return d.includes("manager") || d.includes("pm");
      }
      if (colDesignation === "Annotator") {
        return d.includes("annotator") || d.includes("reviewer");
      }
      if (colDesignation === "TL") {
        return d.includes("lead") || d.includes("tl");
      }
      return d === colDesignation.toLowerCase();
    })();
    const matchesColType = (() => {
      if (!colType || (Array.isArray(colType) && colType.length === 0)) return true;
      const types = Array.isArray(colType) ? colType : [colType];
      const t = (employee.employee_type || "").toLowerCase();
      return types.some((selectedType) => {
        if (selectedType === "Full-time") return t.includes("full");
        if (selectedType === "Intern") return t.includes("intern");
        if (selectedType === "Contract") return t.includes("contract") || t.includes("part");
        return t === selectedType.toLowerCase();
      });
    })();
    const matchesColWorkModel = (() => {
      if (!colWorkModel || (Array.isArray(colWorkModel) && colWorkModel.length === 0)) return true;
      const models = Array.isArray(colWorkModel) ? colWorkModel : [colWorkModel];
      const wm = (employee.work_model || "WFO").toUpperCase();
      return models.some((m) => {
        if (m === "WFO") return wm === "WFO" || wm.includes("OFFICE");
        if (m === "WFH") return wm === "WFH" || wm.includes("HOME");
        if (m === "Hybrid") return wm === "HYBRID";
        return wm === m.toUpperCase();
      });
    })();
    const isIdle = !isOnLeaveToday(employee) && !hasProject(employee);
    const matchesIdle = !idleOnly || isIdle;
    return (
      matchesSearch &&
      matchesSkill &&
      matchesDesignation &&
      matchesColDesignation &&
      matchesColType &&
      matchesColWorkModel &&
      matchesIdle
    );
  });

  // Apply client-side sort (Sort by menu). Empty sortBy keeps API order.
  const sortedEmployees = (() => {
    if (!sortBy) return filteredEmployees;
    const cmp = (a, b, key) =>
      String(a[key] || "").localeCompare(String(b[key] || ""));
    const arr = [...filteredEmployees];
    switch (sortBy) {
      case "name-asc":
        arr.sort((a, b) => cmp(a, b, "name"));
        break;
      case "name-desc":
        arr.sort((a, b) => cmp(b, a, "name"));
        break;
      default:
        break;
    }
    return arr;
  })();

  // Server hits are shown only when the loaded roster genuinely had nothing —
  // never merged into the client results, so the list stays one coherent answer.
  // They deliberately bypass the chips and column filters: those describe the
  // current view, and a row the view excludes is exactly what was searched for.
  const usingServerResults =
    shouldSearchServer && sortedEmployees.length === 0 && serverMatches.length > 0;
  const displayedEmployees = usingServerResults ? serverMatches : sortedEmployees;

  // useEffect(() => {
  //   setCurrentPage(1);
  // }, [
  //   searchQuery,
  //   usingServerResults,
  //   skillFilter,
  //   designationFilter,
  //   idleOnly,
  //   statusParam,
  //   sortBy,
  //   colDesignation,
  //   colType,
  //   colWorkModel,
  // ]);


  const handleSelectColDesignation = (roleKey) => {
    if (colDesignation === roleKey) {
      setColDesignation("");
      setDesignationFilter([]);
    } else {
      setColDesignation(roleKey);
      const matches = designationOptions.filter((dStr) => {
        const d = (dStr || "").toLowerCase();
        if (roleKey === "Manager") {
          return d.includes("manager") || d.includes("pm") || d.includes("lead");
        }
        if (roleKey === "Annotator") {
          return d.includes("annotator") || d.includes("reviewer");
        }
        if (roleKey === "Quality") {
          return d.includes("qc") || d.includes("quality");
        }
        return false;
      });
      setDesignationFilter(matches);
    }
  };

  // Rows and tiles on the KPI cards switch a filter on or off. The list may be
  // shorter afterwards, so it always goes back to page 1.
  const toggleStatus = (status) => {
    const params = new URLSearchParams(searchParams);
    if (!status || statusParam === status) params.delete("status");
    else params.set("status", status);
    setSearchParams(params);
    setCurrentPage(1);
  };
  const toggleIn = (setter, value) => {
    setter((prev) => {
      const list = Array.isArray(prev) ? prev : [];
      return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
    });
    setCurrentPage(1);
  };
  const toggleRole = (role) => {
    handleSelectColDesignation(role);
    setCurrentPage(1);
  };
  const isOn = (list, value) => Array.isArray(list) && list.includes(value);
  const clearDesignation = () => {
    setDesignationFilter([]);
    setColDesignation("");
    setCurrentPage(1);
  };
  const otherRoles = Math.max(0, onRosterCount - annotatorCount - tlCount - pmCount);

  const activeFilters = [
    idleOnly && {
      label: "Idle only",
      onRemove: () => {
        const params = new URLSearchParams(searchParams);
        params.delete("idleOnly");
        setSearchParams(params);
      },
    },
    ["active", "inactive", "idle"].includes(statusParam) && {
      label: `Status: ${statusParam}`,
      onRemove: () => toggleStatus(null),
    },
    skillFilter.length > 0 && {
      label: `Skills: ${skillFilter.join(", ")}`,
      onRemove: () => {
        setSkillFilter([]);
        setCurrentPage(1);
      },
    },
    (designationFilter.length > 0 || colDesignation) && {
      label: `Designation: ${
        designationFilter.length > 0 ? designationFilter.join(", ") : colDesignation === "TL" ? "Team leads" : colDesignation
      }`,
      onRemove: clearDesignation,
    },
    colType.length > 0 && {
      label: `Type: ${colType.join(", ")}`,
      onRemove: () => {
        setColType([]);
        setCurrentPage(1);
      },
    },
    colWorkModel.length > 0 && {
      label: `Work model: ${colWorkModel.join(", ")}`,
      onRemove: () => {
        setColWorkModel([]);
        setCurrentPage(1);
      },
    },
    timeFilter.length > 0 && {
      label: `Check-in: ${timeFilter
        .map((t) => {
          if (t === "before_9") return "before 9 am";
          if (t === "9_10") return "9 to 10 am";
          if (t === "10_11") return "10 to 11 am";
          if (t === "11_12") return "11 am to 12 pm";
          if (t === "after_11" || t === "late") return "after 11 am";
          if (t === "custom") return `${customTimeFrom || "start"} to ${customTimeTo || "end"}`;
          return t;
        })
        .join(", ")}`,
      onRemove: () => {
        setTimeFilter([]);
        setCustomTimeFrom("");
        setCustomTimeTo("");
        setCurrentPage(1);
      },
    },
    officeFloorFilter.length > 0 && {
      label: `Floor: ${officeFloorFilter.join(", ")}`,
      onRemove: () => {
        setOfficeFloorFilter([]);
        setCurrentPage(1);
      },
    },
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <Tabs
        label="Employee lists"
        value={statusParam === "archived" ? "archived" : "active"}
        onChange={(key) => {
          const params = new URLSearchParams(searchParams);
          if (key === "archived") params.set("status", "archived");
          else params.delete("status");
          setSearchParams(params);
        }}
        items={[
          { key: "active", label: "Active team", count: hasTeamCounts ? activeTeamCount : null },
          { key: "archived", label: "Archived / former", count: hasTeamCounts ? archivedTeamCount : null },
        ]}
      />

      <KpiGrid>
        <KpiCard
          icon={Users}
          title="Total employees"
          value={onRosterCount}
          unit="on roster"
          sub="active team"
          loading={!hasTeamCounts}
          onClick={() => toggleStatus(null)}
          titleHint="Show the whole active team"
          visual={
            <KpiRows
              rows={[
                { label: "Active", value: activeCount, tone: "green", active: statusParam === "active", onClick: () => toggleStatus("active") },
                { label: "Inactive", value: inactiveCount, tone: "neutral", active: statusParam === "inactive", onClick: () => toggleStatus("inactive") },
                { label: "Idle", value: idleCount, tone: "amber", active: statusParam === "idle", onClick: () => toggleStatus("idle") },
              ]}
            />
          }
          footer={
            <span>
              <b className="text-[#08664F]">{percentOf(activeCount, onRosterCount)}%</b> of the team is active
            </span>
          }
        />
        <KpiCard
          icon={Home}
          tone="green"
          title="Work model"
          value={onRosterCount}
          unit="people"
          sub="by work location"
          loading={!hasTeamCounts}
          onClick={() => {
            setColWorkModel([]);
            setCurrentPage(1);
          }}
          titleHint="Show every work model"
          visual={
            <KpiTiles
              tiles={[
                { label: "Office", value: wfoCount, tone: "green", icon: Building2, active: isOn(colWorkModel, "WFO"), onClick: () => toggleIn(setColWorkModel, "WFO") },
                { label: "Home", value: wfhCount, tone: "violet", icon: Home, active: isOn(colWorkModel, "WFH"), onClick: () => toggleIn(setColWorkModel, "WFH") },
              ]}
            />
          }
          footer={
            <span>
              <b className="text-ink">{percentOf(wfoCount, onRosterCount)}%</b> office,{" "}
              <b className="text-ink">{percentOf(wfhCount, onRosterCount)}%</b> home,{" "}
              <button
                type="button"
                aria-pressed={isOn(colWorkModel, "Hybrid")}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleIn(setColWorkModel, "Hybrid");
                }}
                className="cursor-pointer hover:text-brand-dark hover:underline"
              >
                <b className="text-ink">{hybridCount}</b> hybrid
              </button>
            </span>
          }
        />
        <KpiCard
          icon={Contact2}
          tone="violet"
          title="Employee types"
          value={internCount}
          unit="interns"
          sub={`of ${onRosterCount} people`}
          loading={!hasTeamCounts}
          onClick={() => {
            setColType([]);
            setCurrentPage(1);
          }}
          titleHint="Show every employee type"
          visual={
            <KpiFaces
              items={[
                { label: "Full-time", value: fullTimeCount, tone: "green", icon: Briefcase, active: isOn(colType, "Full-time"), onClick: () => toggleIn(setColType, "Full-time") },
                { label: "Intern", value: internCount, tone: "violet", icon: GraduationCap, active: isOn(colType, "Intern"), onClick: () => toggleIn(setColType, "Intern") },
                { label: "Contract", value: contractCount, tone: "amber", icon: FileSignature, active: isOn(colType, "Contract"), onClick: () => toggleIn(setColType, "Contract") },
              ]}
            />
          }
          footer={
            <span>
              <b className="text-ink">{percentOf(internCount, onRosterCount)}%</b> interns,{" "}
              <b className="text-ink">{percentOf(fullTimeCount, onRosterCount)}%</b> full-time,{" "}
              <b className="text-ink">{percentOf(contractCount, onRosterCount)}%</b> contract
            </span>
          }
        />
        <KpiCard
          icon={Award}
          tone="blue"
          title="Designation roles"
          value={annotatorCount}
          unit="annotators"
          sub={`of ${onRosterCount} people`}
          loading={!hasTeamCounts}
          onClick={clearDesignation}
          titleHint="Show every designation"
          visual={
            <KpiRows
              rows={[
                { label: "Annotators", value: annotatorCount, tone: "blue", active: colDesignation === "Annotator", onClick: () => toggleRole("Annotator") },
                { label: "Team leads", value: tlCount, tone: "violet", active: colDesignation === "TL", onClick: () => toggleRole("TL") },
                { label: "PMs", value: pmCount, tone: "brand", active: colDesignation === "Manager", onClick: () => toggleRole("Manager") },
              ]}
            />
          }
          footer={
            <span>
              <b className="text-ink">{otherRoles}</b> in other roles
            </span>
          }
        />
      </KpiGrid>

      <div className="flex flex-wrap items-center gap-[9px]">
        <div title="Search by name, email or Encord ID">
          <SearchBar
            size="lg"
            width="w-64 max-w-full"
            clearable
            value={searchQuery}
            onChange={(value) => {
              setSearchQuery(value);
              setCurrentPage(1);
            }}
            placeholder="Search employees..."
          />
        </div>
        <Button
          size="lg"
          onClick={() => {
            setEditingEmployee(null);
            setFormDesignation("Annotator/ Reviewer");
            setFormEmployeeType("Full-time");
            setFormWorkModel("WFO");
            setIsModalOpen(true);
          }}
        >
          <Plus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
          Add Employee
        </Button>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <ExportButton
            variant="icon"
            size="md"
            onClick={handleExportExcel}
            isExporting={isExporting}
            disabled={isLoading || totalEmployeesFiltered === 0}
            title="Download filtered employees as Excel (.xlsx)"
          />
          <SortMenu sortBy={sortBy} setSortBy={setSortBy} />
          <FiltersMenu
            predefinedSkills={predefinedSkills}
            skillFilter={skillFilter}
            setSkillFilter={setSkillFilter}
            designationOptions={designationOptions}
            designationFilter={designationFilter}
            setDesignationFilter={(val) => {
              setDesignationFilter(val);
              if (!val || val.length === 0) setColDesignation("");
            }}
            typeFilter={colType}
            setTypeFilter={setColType}
            typeOptions={typeValues}
            workModelFilter={colWorkModel}
            setWorkModelFilter={setColWorkModel}
            workModelOptions={workModelValues}
            timeFilter={timeFilter}
            setTimeFilter={setTimeFilter}
            customTimeFrom={customTimeFrom}
            setCustomTimeFrom={setCustomTimeFrom}
            customTimeTo={customTimeTo}
            setCustomTimeTo={setCustomTimeTo}
            officeFloorFilter={officeFloorFilter}
            setOfficeFloorFilter={setOfficeFloorFilter}
            onChange={() => setCurrentPage(1)}
          />
        </div>
        {activeFilters.length > 0 && (
          <div className="flex basis-full flex-wrap gap-1.5">
            {activeFilters.map((f) => (
              <FilterChip key={f.label} onRemove={f.onRemove}>
                {f.label}
              </FilterChip>
            ))}
          </div>
        )}
      </div>

      {/* Server-search notice. Shown only when the rows below did not come from
          the current view, so an archived person appearing is explained rather
          than surprising. */}
      {usingServerResults && (
        <div className="flex items-start gap-2 rounded-[9px] border border-brand-line bg-brand-soft px-3 py-2 text-[12.5px] text-ink">
          <Search className="mt-0.5 h-3.5 w-3.5 flex-shrink-0" />
          <span>
            No match on this page — showing{" "}
            <strong>{serverMatches.length}</strong>{" "}
            {serverMatches.length === 1 ? "result" : "results"} found on the
            server for &ldquo;{serverSearchTerm}&rdquo;, across the whole roster
            including archived employees. Filters and chips do not apply to these
            rows.
          </span>
        </div>
      )}

      <Table
        variant="dashboard"
        rowHeight="h-[52px]"
        minWidth={1010}
        className="overflow-hidden"
        loading={isFetching || skillsLoading}
        skeletonRows={10}
        columns={[
          {
            key: "name",
            label: (
              <button
                type="button"
                onClick={cycleNameSort}
                aria-label="Sort by employee name"
                className="inline-flex cursor-pointer items-center gap-1.5"
              >
                Employee
                {sortBy === "name-asc" ? (
                  <ArrowUp className="h-3 w-3 text-brand" strokeWidth={2} />
                ) : sortBy === "name-desc" ? (
                  <ArrowDown className="h-3 w-3 text-brand" strokeWidth={2} />
                ) : (
                  <ArrowUpDown className="h-3 w-3 text-brand" strokeWidth={2} />
                )}
              </button>
            ),
            width: "w-[20.3%]",
            render: (value, row) => (
              // Display only: middle names dropped and CAPS-LOCK names cased, so the
              // column reads evenly. The hover card still shows the stored name, and
              // search and sort use it.
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar src={row.avatar_url} name={value || "?"} size="lg" />
                <HoverCard
                  className="min-w-0 flex-1 leading-[1.4]"
                  content={
                    <div className="break-words">
                      <p className="font-semibold">{value}</p>
                      <p className="text-muted">{row.email}</p>
                      {row.encord_id && <p className="mt-1 text-muted">Encord ID: {String(row.encord_id).trim()}</p>}
                    </div>
                  }
                >
                  <Link
                    to={`/admin/employees/${row.id}`}
                    className="block truncate text-[13px] font-semibold text-ink transition-colors hover:text-brand-dark hover:underline"
                  >
                    {formatDisplayName(value) || value}
                  </Link>
                  {row.email && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard.writeText(row.email);
                        toast.success("Email copied to clipboard");
                      }}
                      className="block max-w-full cursor-pointer truncate text-left text-[12px] text-muted transition-colors hover:text-brand-dark"
                      aria-label={`Copy ${row.email}`}
                    >
                      {row.email}
                    </button>
                  )}
                </HoverCard>
              </div>
            ),
          },
          {
            key: "designation",
            label: "Designation",
            width: "w-[12%]",
            render: (value) => (
              <span className={`block truncate ${value ? "" : "text-faint"}`} title={value || undefined}>
                {value ? value.replace(/\s*\/\s*/g, " / ") : "Not set"}
              </span>
            ),
          },
          {
            key: "employee_type",
            label: "Type",
            width: "w-[8.3%]",
            render: (value, row) => {
              const type = String(value || "").toLowerCase();
              const dot = type.includes("full")
                ? "bg-[#0B7D62]"
                : type.includes("intern")
                  ? "bg-[#6D45DB]"
                  : type.includes("contract") || type.includes("part")
                    ? "bg-[#F2A51F]"
                    : "bg-[#7C84A3]";
              return (
                <HoverCard
                  className="flex w-fit items-center gap-1.5"
                  disabled={!row.converted_to_fulltime_at}
                  title="Promotion"
                  content={
                    <p>
                      From {row.previous_employee_type || "Intern"} on{" "}
                      <strong className="font-semibold">{formatDateDeterministic(row.converted_to_fulltime_at)}</strong>
                    </p>
                  }
                >
                  <i className={`h-[7px] w-[7px] shrink-0 rounded-full ${dot}`} />
                  {value || "Not set"}
                </HoverCard>
              );
            },
          },
          {
            key: "date_of_joining",
            label: "Date of joining",
            width: "w-[10.2%]",
            render: (value) =>
              value ? formatDateDeterministic(value) : <span className="text-faint">Not set</span>,
          },
          {
            key: "work_model",
            label: "Work model",
            width: "w-[7.4%]",
            render: (value) => value || "WFO",
          },
          {
            key: "reporting_manager",
            label: "Reporting manager",
            width: "w-[13%]",
            render: (_, row) => {
              const managers = row.managers || [];
              if (managers.length === 0) return <span className="text-faint">None</span>;
              return (
                <HoverCard
                  className="flex min-w-0 items-center gap-1.5"
                  title={managers.length > 1 ? "Reporting managers" : "Reporting manager"}
                  count={managers.length}
                  content={<HoverTags items={managers} />}
                >
                  <span className="truncate">{formatDisplayName(managers[0]) || managers[0]}</span>
                  {managers.length > 1 && <MoreCount>+{managers.length - 1}</MoreCount>}
                </HoverCard>
              );
            },
          },
          {
            key: "today_checkin",
            label: "Today's check-in",
            width: "w-[12%]",
            render: (_, row) => {
              if (row.is_on_leave) {
                return (
                  <Badge tone="amber" shape="tag">
                    On leave
                  </Badge>
                );
              }
              const at = row.today_checked_in_at ? new Date(row.today_checked_in_at) : null;
              if (!at || Number.isNaN(at.getTime())) return <span className="text-muted">No check-in</span>;
              const place =
                row.today_work_mode === "WFO" && row.today_office_floor
                  ? `Floor ${row.today_office_floor}`
                  : row.today_work_mode;
              return (
                <span className="block truncate">
                  <strong className="font-semibold">
                    {at.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                  </strong>{" "}
                  <span className="text-muted">{place}</span>
                </span>
              );
            },
          },
          {
            key: "assigned_projects",
            label: "Assigned projects",
            width: isHrOps ? "w-[10.2%]" : "w-[11.2%]",
            render: (_, row) => {
              if ((row.status || "").toLowerCase() === "inactive") return <span className="text-faint">None</span>;
              const list = row.assigned_projects || [];
              if (list.length === 0) {
                return (
                  <Badge tone="amber" shape="tag">
                    Idle
                  </Badge>
                );
              }
              return (
                <HoverCard
                  className="flex min-w-0 items-center gap-1.5"
                  title="Assigned projects"
                  count={list.length}
                  content={<HoverTags items={list} />}
                >
                  <Badge tone="brand" shape="tag" className="min-w-0">
                    <span className="truncate">{list[0]}</span>
                  </Badge>
                  {list.length > 1 && <MoreCount>+{list.length - 1}</MoreCount>}
                </HoverCard>
              );
            },
          },
          isHrOps && {
            key: "docs",
            label: "Docs",
            width: "w-[5%]",
            render: (_, row) => <DocsSummaryCell employeeId={row.id} onOpen={() => setDocDrawerEmployee(row)} />,
          },
          {
            key: "actions",
            label: "Actions",
            width: "w-[6%]",
            render: (_, row) => (
              <RowMenu
                label={`Actions for ${formatDisplayName(row.name) || row.name}`}
                items={
                  statusParam === "archived"
                    ? [
                        {
                          label: "Restore employee",
                          icon: RotateCcw,
                          disabled: restoreMutation.isPending,
                          onClick: () => setRestoreTarget(row),
                        },
                      ]
                    : [
                        { label: "Edit profile", icon: Edit, onClick: () => handleOpenEditModal(row) },
                        row.employee_type === "Intern" && {
                          label: "Promote to full-time",
                          icon: ArrowUpCircle,
                          disabled: convertMutation.isPending,
                          onClick: () => handleConvertToFulltime(row),
                        },
                        {
                          label: "Archive",
                          icon: Archive,
                          danger: true,
                          disabled: archiveMutation.isPending,
                          onClick: () => setArchiveTarget(row),
                        },
                      ]
                }
              />
            ),
          },
        ].filter(Boolean)}
        data={employees}
        totalItems={paginatedEmployeesData?.total || 0}
        currentPage={currentPage}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        emptyState={{
          title: serverSearching ? "Searching…" : "No employees found",
          description: serverSearching
            ? "Checking the full roster on the server for this ID"
            : shouldSearchServer
              ? "No name, email or Encord ID matches that, on this page or the server"
              : "Try adjusting your search query",
        }}
      />

      {/* Availability Modal */}
      {availabilityEmployee && (
        <EmployeeAvailabilityModal
          employee={availabilityEmployee}
          onClose={() => setAvailabilityEmployee(null)}
        />
      )}

      {/* Archive Modal */}
      {archiveTarget && (
        <EmployeeArchiveModal
          employee={archiveTarget}
          onClose={() => setArchiveTarget(null)}
          onConfirm={() => {
            archiveMutation.mutate(archiveTarget.id);
            setArchiveTarget(null);
          }}
          isPending={archiveMutation.isPending}
        />
      )}

      {/* Restore Modal */}
      {restoreTarget && (
        <EmployeeRestoreModal
          employee={restoreTarget}
          onClose={() => setRestoreTarget(null)}
          onConfirm={() => {
            restoreMutation.mutate(restoreTarget.id);
            setRestoreTarget(null);
          }}
          isPending={restoreMutation.isPending}
        />
      )}

      {/* Convert to Full-time Modal */}
      {convertToFulltimeTarget && (
        <EmployeeConvertToFulltimeModal
          employee={convertToFulltimeTarget}
          onClose={() => setConvertToFulltimeTarget(null)}
          onConfirm={() => {
            if (convertMutation.isPending) return;
            const currentUser = JSON.parse(
              localStorage.getItem("user") || "{}",
            );
            convertMutation.mutate(
              {
                id: convertToFulltimeTarget.id,
                converted_by: currentUser.id || null,
              },
              {
                onSettled: () => {
                  setConvertToFulltimeTarget(null);
                },
              }
            );
          }}
          isPending={convertMutation.isPending}
        />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={closeEmployeeModal}
        size="2xl"
        maxHeight="95vh"
      >
        <Modal.Header onClose={closeEmployeeModal}>
          <h2 className="text-[15px] font-semibold text-ink">
            {editingEmployee ? "Edit Employee" : "Add Employee"}
          </h2>
        </Modal.Header>
        <form
          key={`${editingEmployee?.id || "new"}-${editingEmployee?.converted_to_fulltime_at || ""}-${editingEmployee?.date_of_joining || ""}-${editingEmployee?.updated_at || ""}`}
          onSubmit={handleSubmit}
          className="flex-1 flex flex-col min-h-0"
          id="employee-form"
        >
          <Modal.Body className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="field-label mb-1">
                  Full Name <span className="-ml-1 text-[#B01732]">*</span>
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  defaultValue={editingEmployee?.name}
                  className="input"
                  placeholder="John Doe"
                />
              </div>
              <div>
                <label className="field-label mb-1">
                  Login Email <span className="-ml-1 text-[#B01732]">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  required
                  defaultValue={editingEmployee?.email}
                  className="input"
                  placeholder="john@example.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="field-label mb-1">
                  Razorpay Email
                </label>
                <input
                  type="email"
                  name="razorpay_email"
                  defaultValue={editingEmployee?.razorpay_email}
                  className="input"
                  placeholder="john.razorpay@example.com"
                />
              </div>
              <div>
                <label className="field-label mb-1">
                  Slack User ID
                </label>
                <input
                  type="text"
                  name="slack_user_id"
                  defaultValue={editingEmployee?.slack_user_id}
                  className="input"
                  placeholder="e.g. U0123456789"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="field-label mb-1">
                  Designation <span className="-ml-1 text-[#B01732]">*</span>
                </label>
                <input
                  type="hidden"
                  name="designation"
                  value={formDesignation}
                />
                <Dropdown
                  options={ALLOWED_DESIGNATIONS.map((d) => ({
                    value: d,
                    label: d,
                  }))}
                  value={formDesignation}
                  onChange={setFormDesignation}
                  placeholder="Select designation"
                />
              </div>
              <div>
                <label className="field-label mb-1">
                  Type <span className="-ml-1 text-[#B01732]">*</span>
                </label>
                <input
                  type="hidden"
                  name="employee_type"
                  value={formEmployeeType}
                />
                <Dropdown
                  options={[
                    { value: "Full-time", label: "Full-time" },
                    { value: "Part-time", label: "Part-time" },
                    { value: "Intern", label: "Intern" },
                    { value: "Contract", label: "Contract" },
                  ]}
                  value={formEmployeeType}
                  onChange={setFormEmployeeType}
                  placeholder="Select type"
                />
              </div>
              <div>
                <label className="field-label mb-1">
                  Work Model <span className="-ml-1 text-[#B01732]">*</span>
                </label>
                <input type="hidden" name="work_model" value={formWorkModel} />
                <Dropdown
                  options={[
                    { value: "WFO", label: "WFO" },
                    { value: "WFH", label: "WFH" },
                    { value: "Hybrid", label: "Hybrid" },
                  ]}
                  value={formWorkModel}
                  onChange={setFormWorkModel}
                  placeholder="Select work model"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="field-label mb-1">
                  Date of Joining (DOJ)
                </label>
                <input
                  type="date"
                  name="date_of_joining"
                  defaultValue={
                    editingEmployee?.date_of_joining
                      ? String(editingEmployee.date_of_joining).split(/[T\s]/)[0]
                      : ""
                  }
                  className="input"
                />
                <p className="mt-1 text-[11px] text-muted">Official joining date from joining letter</p>
              </div>

              {formEmployeeType === "Full-time" && (
                <div>
                  <label className="field-label mb-1">
                    Date of Full Time
                  </label>
                  <input
                    type="date"
                    name="converted_to_fulltime_at"
                    defaultValue={
                      editingEmployee?.converted_to_fulltime_at
                        ? String(editingEmployee.converted_to_fulltime_at).split(/[T\s]/)[0]
                        : ""
                    }
                    className="input"
                  />
                  <p className="mt-1 text-[11px] text-muted">Full-time start date</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="field-label mb-1">
                  Hours/Day <span className="-ml-1 text-[#B01732]">*</span>
                </label>
                <input
                  type="number"
                  name="working_hours_per_day"
                  required
                  step="0.5"
                  min="1"
                  max="24"
                  defaultValue={editingEmployee?.working_hours_per_day || 8}
                  onWheel={(e) => e.target.blur()}
                  className="input"
                />
              </div>
              <div>
                <label className="field-label mb-1">
                  Hours/Week <span className="-ml-1 text-[#B01732]">*</span>
                </label>
                <input
                  type="number"
                  name="weekly_availability"
                  required
                  step="0.5"
                  min="1"
                  max="168"
                  defaultValue={editingEmployee?.weekly_availability || 40}
                  onWheel={(e) => e.target.blur()}
                  className="input"
                />
              </div>
            </div>

            <div>
              <label className="field-label mb-1">
                Skills <span className="-ml-1 text-[#B01732]">*</span>
              </label>
              <MultiSelectDropdown
                name="skills"
                defaultValue={editingEmployee?.skills || []}
                predefinedSkills={predefinedSkills}
                queryClient={queryClient}
              />
            </div>
          </Modal.Body>
          <Modal.Footer>
            <Button type="button" variant="cancel" onClick={closeEmployeeModal}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="employee-form"
              disabled={createMutation.isPending || updateMutation.isPending}
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              {!(createMutation.isPending || updateMutation.isPending) &&
                (editingEmployee ? "Update Employee" : "Create Employee")}
            </Button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Temporary Credentials Delivery Confirmation Modal */}
      <EmployeeCredentialsModal
        credentials={newlyCreatedCredentials}
        onClose={() => setNewlyCreatedCredentials(null)}
      />
      {/* Employee Document Drawer */}
      {docDrawerEmployee && (
        <EmployeeDocumentDrawer
          employee={docDrawerEmployee}
          onClose={() => setDocDrawerEmployee(null)}
        />
      )}

    </div>
  );
};

export default EmployeesPage;