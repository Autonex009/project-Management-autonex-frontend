/* eslint-disable react/prop-types */
import {
  Edit,
  Trash2,
  Archive,
  RotateCcw,
  Check,
  X,
  FileText,
  BarChart3,
  Download,
} from "lucide-react";
import { format } from "date-fns";
import { formatDisplayName } from "../../utils/displayName";
import Dropdown from "../ui/Dropdown";
import AllocationPopover from "../AllocationPopover";
import DynamicTooltip from "../ui/DynamicTooltip";
import Badge from "../ui/Badge";
import { isArchivedStatus } from "../../utils/projectConstants";


// "(2 PM · 1 Lead)" after a manpower count, or nothing when the project has
// neither. Both the required and the current figure carry it, so they stay
// comparable at a glance.
const SlotBreakdown = ({ pmSlots = 0, leadSlots = 0, tempSlots = 0 }) => {
  if (pmSlots <= 0 && leadSlots <= 0 && tempSlots <= 0) return null;
  
  const parts = [];
  if (pmSlots > 0 || leadSlots > 0 || tempSlots > 0) {
     parts.push(`${pmSlots || 0} PM`);
     parts.push(`${leadSlots || 0} Lead`);
  }
  if (tempSlots > 0) {
     parts.push(`${tempSlots} temp`);
  }
  
  return (
    <span className="ml-1 text-[11.5px] font-normal text-muted">
      ({parts.join(' \u00B7 ')})
    </span>
  );
};

// Field label above a value/input inside the card (small uppercase caption).
const CardField = ({ label, children, className = "" }) => (
  <div className={`min-w-0 ${className}`}>
    <span className="mb-0.5 block truncate text-[10.5px] font-semibold uppercase text-muted">
      {label}
    </span>
    {children}
  </div>
);

const cardInputClass =
  "w-full rounded-md border border-line px-2 py-1 text-[13px] text-ink focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand/20";

const STATUS_STYLE = {
  active: { label: "In Progress", tone: "brand" },
  poc: { label: "POC", tone: "violet" },
  completed: { label: "Completed", tone: "green" },
  "on-hold": { label: "On Hold", tone: "amber" },
  cancelled: { label: "Cancelled", tone: "red" },
};

const SENTIMENT_STYLE = {
  GOOD: { label: "Good", tone: "green" },
  AVG: { label: "Avg", tone: "amber" },
  Poor: { label: "Poor", tone: "red" },
};

// The bar beside the name takes the priority's colour, so P0 stands out in the grid.
const PRIORITY_STYLE = {
  P0: { bar: "#B01732", background: "#FCE8EB", border: "#EDA9B4" },
  P1: { bar: "#9A4A00", background: "#FFEFDC", border: "#EDBE8C" },
  P2: { bar: "#1558A8", background: "#E4F0FD", border: "#A3C8F0" },
  P3: { bar: "#6D3FC9", background: "#F1EBFE", border: "#CDB9F5" },
};
const NO_PRIORITY = { bar: "#7C84A3", background: "#F4F5F9", border: "#C6CCDD" };

const VALUE = "text-[13.5px] font-semibold leading-[1.35] text-ink";
const FOOT_BUTTON =
  "inline-flex h-[30px] items-center gap-1.5 rounded-control-sm border border-line bg-white px-[11px] text-[12px] text-ink transition-colors hover:bg-surface-head";
const FOOT_LINK =
  "inline-flex h-[30px] items-center gap-[5px] rounded-control-sm px-1.5 text-[12px] text-muted transition-colors hover:bg-surface-head hover:text-ink";

// Truncated text that reveals its full value in a dynamic floating tooltip on hover.
/** "Eknath Niraj Agrawal, Kisan Kumar Jena" -> "Eknath Agrawal, Kisan Jena". */
const shortenNames = (names = []) =>
  names.map((n) => formatDisplayName(n) || n).filter(Boolean).join(", ") || "—";

// `title` lets the hover card carry something the label does not — for people,
// the full stored name behind a first-and-last-only label.
// Uses DynamicTooltip with auto-flipping, boundary clamping, and suppression when not truncated.
const TruncTip = ({ text, title, className = "", placement = "top" }) => (
  <DynamicTooltip
    text={text}
    tooltip={title}
    className={className}
    placement={placement}
  />
);

// A single project card. It shows the project at a glance; editing happens
// through the pencil in the footer, which opens the full editor modal. The
// inline "edit" mode below is kept for that state but is no longer triggered by
// double-clicking the card — stray double-clicks put cards into edit by accident.


const ProjectCard = ({
  id,
  highlighted,
  project,
  parentProject,
  pmNames,
  teamLeadNames = [],
  pmIds = [],
  // Passed straight through to the popover so its headcount matches the ratio printed on
  // the card — a lead recorded on the project but holding no allocation belongs in both.
  leadIds = [],
  onLeaveEmployeeIds,
  locationByEmployeeId,
  allocatedManpower,
  requiredManpower,
  pmSlots = 0,
  leadSlots = 0,
  tempSlots = 0,
  allocations,
  employees,
  formerEmployees,
  prefix,
  navigate,
  docs,
  isEditing,
  draft,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDraftChange,
  saving,
  docsOpen,
  onToggleDocs,
  onCloseDocs,
  onAdvanced,
  onDelete,
  onArchive,
  onRestore,
  isArchivedView = false,
}) => {
  const typeText =
    project.project_types && Object.keys(project.project_types).length
      ? Object.values(project.project_types).join(", ")
      : "—";
  const vendorText = (project.workforce_vendors || []).join(", ");
  const hasEncord = !!project.encord_project_hash?.trim();
  const stop = (e) => e.stopPropagation();

  const status = STATUS_STYLE[project.project_status] || {
    label: project.project_status,
    tone: "neutral",
  };
  const sentiment = SENTIMENT_STYLE[project.sentiment];
  const priority = PRIORITY_STYLE[project.priority] || NO_PRIORITY;
  const understaffed = allocatedManpower < requiredManpower;

  return (
    <div
      id={id}
      className={`group flex min-w-0 flex-col gap-[13px] rounded-[10px] border bg-white p-5 text-ink ${
        isEditing ? "border-brand ring-[3px] ring-brand/20" : "border-line"
      } ${highlighted ? "ring-2 ring-brand ring-offset-2" : ""}`}
    >
      {/* Header */}
      <div className="flex min-h-[72px] flex-wrap items-start justify-between gap-2 border-b border-line pb-[11px]">
        <div className="flex min-w-0 flex-[1_1_160px] items-start gap-2.5">
          <span aria-hidden="true" className="h-9 w-1.5 shrink-0 rounded-[3px]" style={{ background: priority.bar }} />
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <input
                value={draft.name}
                onChange={(e) => onDraftChange("name", e.target.value)}
                onClick={stop}
                className={`${cardInputClass} !text-[15px] font-semibold`}
              />
            ) : (
              <DynamicTooltip
                text={project.name}
                placement="top"
                className="line-clamp-2 break-words text-[15px] font-semibold leading-[1.35] text-ink"
              >
                <h3 className="line-clamp-2 break-words text-[15px] font-semibold leading-[1.35] text-ink">
                  {project.name}
                </h3>
              </DynamicTooltip>
            )}
            <p className="truncate text-[13px] text-muted">
              {parentProject?.client || "—"}
            </p>
          </div>
        </div>

        {/* Project status, with the client sentiment badge sitting right of it */}
        <div className="flex shrink-0 flex-col items-end gap-[5px]">
          {isEditing ? (
            <>
              <div onClick={stop} className="w-36">
                <Dropdown
                  value={draft.project_status}
                  onChange={(val) => onDraftChange("project_status", val)}
                  options={[
                    { value: "active", label: "In Progress" },
                    { value: "poc", label: "POC" },
                    { value: "completed", label: "Completed" },
                    { value: "on-hold", label: "On Hold" },
                    { value: "cancelled", label: "Cancelled" },
                  ]}
                  className="w-full"
                  optionsClassName="w-full"
                />
              </div>
              <div className="flex gap-1" onClick={stop}>
                {[
                  ["GOOD", "Good"],
                  ["AVG", "Avg"],
                  ["Poor", "Poor"],
                ].map(([val, label]) => {
                  const on = draft.sentiment === val;
                  const active =
                    val === "GOOD"
                      ? "bg-emerald-500 ring-emerald-500"
                      : val === "AVG"
                        ? "bg-amber-500 ring-amber-500"
                        : "bg-red-500 ring-red-500";
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onDraftChange("sentiment", on ? "" : val)}
                      className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${on
                        ? `${active} text-white`
                        : "bg-slate-50 text-slate-500 ring-slate-200 hover:bg-slate-100"
                        }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="flex flex-wrap justify-end gap-[5px]">
              {project.priority && (
                <span
                  className="inline-flex items-center rounded-full border px-[9px] py-[2px] text-[11.5px] font-semibold leading-[1.45]"
                  style={{ color: priority.bar, background: priority.background, borderColor: priority.border }}
                >
                  {project.priority}
                </span>
              )}
              <Badge tone={status.tone} className="!py-[2px]">
                {status.label}
              </Badge>
              {sentiment && (
                <Badge tone={sentiment.tone} className="!py-[2px]" title="Client sentiment">
                  {sentiment.label}
                </Badge>
              )}
            </div>
          )}
          {project.created_at && (
            <span className="text-right text-[11.5px] text-muted">
              Created {format(new Date(project.created_at), "MMM d, yyyy")}
            </span>
          )}
        </div>
      </div>

      {/* PM / Team lead / Type / Vendor */}
      <div className="grid grid-cols-2 gap-x-[14px] gap-y-[11px]">
        {/* Both carry stored names: shortened for the label, full in the hover. */}
        <CardField label="Project Manager">
          <TruncTip
            text={shortenNames(pmNames)}
            title={
              pmNames.length > 1 ? (
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                    Project Managers ({pmNames.length})
                  </div>
                  <div className="space-y-0.5 text-xs font-semibold text-slate-700">
                    {pmNames.map((n, i) => (
                      <div key={i} className="flex items-center gap-1.5 whitespace-nowrap">
                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                        <span>{formatDisplayName(n)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                pmNames.join(", ")
              )
            }
            className={VALUE}
          />
        </CardField>

        <CardField label="Team lead">
          <TruncTip
            text={shortenNames(teamLeadNames)}
            title={
              teamLeadNames.length > 1 ? (
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                    Team Leads ({teamLeadNames.length})
                  </div>
                  <div className="space-y-0.5 text-xs font-semibold text-slate-700">
                    {teamLeadNames.map((n, i) => (
                      <div key={i} className="flex items-center gap-1.5 whitespace-nowrap">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        <span>{formatDisplayName(n)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                teamLeadNames.join(", ")
              )
            }
            className={VALUE}
          />
        </CardField>

        <CardField label="Type">
          <TruncTip
            text={typeText}
            className={VALUE}
          />
        </CardField>

        <CardField label="Vendor">
          {isEditing ? (
            <input
              value={draft.vendorsText}
              onChange={(e) => onDraftChange("vendorsText", e.target.value)}
              onClick={stop}
              placeholder="Comma separated"
              className={cardInputClass}
            />
          ) : (
            <TruncTip
              text={vendorText || "—"}
              className={VALUE}
            />
          )}
        </CardField>
      </div>

      {/* How the project is staffed and how long a task takes. */}
      <div className="rounded-[7px] border border-line bg-surface p-[13px]">
        <div className="grid grid-cols-2 gap-x-[14px] gap-y-[11px]">
          <CardField label="Required Team">
            {/* Both counts spell out their manager and lead slots, because the
                requirement includes them — otherwise 2 against a project asking
                for one reviewer reads as wrong. */}
            <p className={`truncate ${VALUE}`}>
              {requiredManpower}
              <SlotBreakdown pmSlots={pmSlots} leadSlots={leadSlots} />
            </p>
          </CardField>

          <CardField label="Current Team">
            {/* Hovering the count opens the roster popover — who is on the
                project, and the way through to Allocations. */}
            <AllocationPopover
              project={project}
              allocations={allocations}
              employees={employees}
              formerEmployees={formerEmployees}
              onLeaveEmployeeIds={onLeaveEmployeeIds}
              tempRoster={project.temp_roster || []}
                showTempRoster={true}
              locationByEmployeeId={locationByEmployeeId}
              onOpenAllocations={() =>
                navigate(`${prefix}/allocations`, {
                  state: { projectId: project.id },
                })
              }
              triggerClassName={`${VALUE} flex max-w-full cursor-pointer truncate text-left`}
              badgeContent={
                <span>
                  <span className={understaffed ? "text-[#B01732]" : "text-[#08664F]"}>{allocatedManpower}</span>
                  <SlotBreakdown pmSlots={pmSlots} leadSlots={leadSlots} tempSlots={tempSlots} />
                </span>
              }
            />
          </CardField>

          {[
            ["Annotators", "autonex_annotators"],
            ["Reviewers", "autonex_reviewers"],
          ].map(([label, field]) => (
            <CardField key={field} label={label}>
              {isEditing ? (
                <input
                  type="number"
                  min="0"
                  value={draft[field]}
                  onChange={(e) => onDraftChange(field, e.target.value)}
                  onClick={stop}
                  onWheel={(e) => e.target.blur()}
                  className={cardInputClass}
                />
              ) : (
                <p className={`truncate ${VALUE}`}>
                  {project[field] ?? 0}
                </p>
              )}
            </CardField>
          ))}

          {/* Both times are stored in hours and shown in minutes — the figures
              people quote are "30 min a task", not "0.5 h". */}
          {[
            [
              "Annotation time / task",
              "annotation_minutes",
              project.estimated_time_per_task,
            ],
            [
              "Review time / task",
              "review_minutes",
              project.review_time_per_task,
            ],
          ].map(([label, draftKey, hours]) => (
            <CardField key={draftKey} label={label}>
              {isEditing ? (
                <div className="flex items-center gap-1" onClick={stop}>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={draft[draftKey]}
                    onChange={(e) => onDraftChange(draftKey, e.target.value)}
                    onWheel={(e) => e.target.blur()}
                    className={cardInputClass}
                  />
                  <span className="text-[11.5px] text-muted">min</span>
                </div>
              ) : (
                <p className={`truncate ${VALUE}`}>
                  {hours != null ? (
                    <>
                      {Math.round(hours * 60)}{" "}
                      <span className="text-[11.5px] font-normal text-muted">
                        min
                      </span>
                    </>
                  ) : (
                    "—"
                  )}
                </p>
              )}
            </CardField>
          ))}
        </div>
      </div>

      {/* mt-auto pins the actions to the bottom, so they line up across a row. */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-[14px]">
        <div className="flex items-center gap-2">
          {/* Analytics */}
          <div className="group/an relative inline-block">
            <button
              type="button"
              disabled={!hasEncord}
              onClick={(e) => {
                stop(e);
                navigate(`${prefix}/analytics/${project.id}`);
              }}
              className={`${FOOT_BUTTON} disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:text-faint`}
            >
              <BarChart3 className={`h-[14px] w-[14px] ${hasEncord ? "text-brand" : ""}`} strokeWidth={2} /> Analytics
            </button>
            {!hasEncord && (
              <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 opacity-0 shadow-lg transition-opacity duration-200 group-hover/an:opacity-100">
                Encord Project ID is not configured.
              </div>
            )}
          </div>

          {/* Docs — project guideline documents (req 4) */}
          <div className="relative inline-block">
            <button
              type="button"
              onClick={(e) => {
                stop(e);
                onToggleDocs();
              }}
              className={FOOT_BUTTON}
            >
              <FileText className="h-[14px] w-[14px] text-brand" strokeWidth={2} /> Docs
              {docs.length > 0 && (
                <span className="rounded-full bg-brand px-1.5 text-[10.5px] font-semibold text-white">
                  {docs.length}
                </span>
              )}
            </button>
            {docsOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={(e) => {
                    stop(e);
                    onCloseDocs();
                  }}
                />
                <div
                  className="absolute bottom-full left-0 z-40 mb-2 w-64 rounded-xl border border-line bg-white p-2 shadow-pop"
                  onClick={stop}
                >
                  <p className="px-2 py-1 text-[11.5px] font-semibold text-ink">
                    Project guidelines
                  </p>
                  {docs.length === 0 ? (
                    <p className="px-2 py-3 text-center text-xs text-slate-400">
                      No documents uploaded
                    </p>
                  ) : (
                    <ul className="max-h-48 overflow-y-auto">
                      {docs.map((g) => (
                        <li key={g.id}>
                          {g.file_url ? (
                            <div className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50">
                              <span className="flex-1 flex items-center gap-2 text-left min-w-0">
                                <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                                <span className="truncate">
                                  {g.title || g.file_name || "Document"}
                                </span>
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <a
                                  href={g.file_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  download
                                  className="p-1 hover:bg-indigo-100 hover:text-indigo-600 rounded text-slate-400 transition-colors"
                                  title="Download"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </a>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs cursor-default text-slate-400">
                              <FileText className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                              <span className="truncate">
                                {g.title || g.file_name || "Document"}
                              </span>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: tick / cross while editing, else edit / delete (req 5) */}
        <div className="ml-auto flex items-center gap-[5px]" onClick={stop}>
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={onCancelEdit}
                title="Cancel"
                aria-label="Cancel"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onSaveEdit}
                disabled={saving}
                title="Save"
                aria-label="Save"
                className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
              </button>
            </>
          ) : (
            // A missing handler means the viewer may not perform that action, so the
            // control is omitted rather than rendered inert — a button that silently does
            // nothing reads as a bug.
            <>
              {onAdvanced && (
                <button
                  type="button"
                  onClick={onAdvanced}
                  title="Edit"
                  aria-label="Edit"
                  className={FOOT_LINK}
                >
                  Edit <Edit className="h-[13px] w-[13px]" strokeWidth={2} />
                </button>
              )}
              {isArchivedView || isArchivedStatus(project.project_status) ? (
                onRestore && (
                  <button
                    type="button"
                    onClick={onRestore}
                    title="Restore"
                    aria-label="Restore"
                    className={FOOT_LINK}
                  >
                    Restore <RotateCcw className="h-[13px] w-[13px]" strokeWidth={2} />
                  </button>
                )
              ) : (
                onArchive && (
                  <button
                    type="button"
                    onClick={onArchive}
                    title="Archive"
                    aria-label="Archive"
                    className={FOOT_LINK}
                  >
                    Archive <Archive className="h-[13px] w-[13px]" strokeWidth={2} />
                  </button>
                )
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  title="Delete"
                  aria-label="Delete"
                  className={`${FOOT_LINK} hover:!bg-rose-50 hover:!text-[#B01732]`}
                >
                  Delete <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};


export default ProjectCard;
