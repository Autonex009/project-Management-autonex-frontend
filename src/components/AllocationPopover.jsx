/* eslint-disable react/prop-types */
import React, {
  useState,
  useRef,
  useEffect,
  useMemo,
} from "react";
import { createPortal } from "react-dom";
import UserAvatar from "./ui/UserAvatar";
import Button from "./ui/Button";
import { formatDisplayName } from "../utils/displayName";
import Badge from "./ui/Badge";
import IconTile from "./ui/IconTile";
import { UserPlus, Users, UserX, X } from "lucide-react";
import {
  buildEmployeeIndex,
  isStaleAllocation,
  staleAllocationName,
} from "../utils/workforce";
import { usePopoverPosition } from "./usePopoverPosition";

const POPOVER_WIDTH = 312;

const Avatar = ({ name, src, muted }) =>
  muted ? (
    <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full border border-rose-200 bg-rose-50 text-[#A3142D]">
      <UserX className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
    </span>
  ) : (
    <UserAvatar ring src={src} name={name || "?"} size="h-[34px] w-[34px] text-[10.5px]" />
  );

const Place = ({ at }) =>
  at === "WFH" ? (
    <Badge tone="violet" shape="tag" className="!text-[10.5px]" title="Working from home today">Home</Badge>
  ) : (
    <Badge tone="brand" shape="tag" className="!text-[10.5px]" title="Working from office today">Office</Badge>
  );

/** One person in the list. */
const Person = ({ name, fullName, src, detail, gone = false, tags, right }) => (
  <li className="flex items-center gap-2.5 border-b border-line-faint py-2 last:border-b-0">
    <Avatar name={name} src={src} muted={gone} />
    <div className="min-w-0 flex-1 leading-[1.35]">
      <div className="flex min-w-0 items-center gap-1.5">
        <span title={fullName} className={`truncate text-[12px] font-semibold ${gone ? "text-[#A3142D]" : "text-ink"}`}>
          {name}
        </span>
        {tags}
      </div>
      <p className="truncate text-[12px] text-muted" title={detail}>{detail}</p>
    </div>
    <div className="flex shrink-0 items-center gap-2">{right}</div>
  </li>
);

const Note = ({ children }) => <p className="py-6 text-center text-[12px] text-muted">{children}</p>;

const AllocationPopover = ({
  project,
  allocations = [],
  employees = [],
  // Archived staff, for NAMING stale rows only — never counted towards manpower.
  // "Former employee" told nobody which allocation to delete; their record still
  // exists under GET /employees?status=archived, so read the name from there.
  formerEmployees = [],
  onOpenAllocations,
  onAdd, // where "Add employee" goes, when that differs from onOpenAllocations
  badgeContent,
  triggerClassName,
  onLeaveEmployeeIds = new Set(),
  locationByEmployeeId,
  pmIds = [],
  // Leads who hold no allocation row of their own. Without these the popover counted
  // fewer people than the ratio it sits beside — the card said 7 while the badge said 6,
  // the difference being a lead recorded on the project but not allocated to it.
  leadIds = [],
  tempRoster = [],
  tempOnly = false,
    showTempRoster = false,
  fetchDetail,
}) => {
  const [detailData, setDetailData] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const {
    open,
    setOpen,
    position,
    triggerRef,
    popoverRef,
    scheduleClose,
    cancelClose,
  } = usePopoverPosition({ width: POPOVER_WIDTH, deps: [detailData] });

  // Fetch allocation detail on open. Guarded so a fast close/unmount while the
  // request is in flight can't set state on a component that's gone —
  // previously nothing here prevented that.
  useEffect(() => {
    if (!open || !fetchDetail || detailData) return;
    let cancelled = false;

    setIsLoadingDetail(true);
    fetchDetail()
      .then((data) => {
        if (cancelled) return;
        setDetailData(data);
        setIsLoadingDetail(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Failed to fetch allocation detail:", err);
        setIsLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, fetchDetail, detailData]);

  // Ask again next time, so the list follows changes made in Manage team.
  useEffect(() => {
    if (!open) setDetailData(null);
  }, [open]);

  const employeeIndex = useMemo(
    () => buildEmployeeIndex(employees),
    [employees],
  );
  const formerIndex = useMemo(
    () => buildEmployeeIndex(formerEmployees),
    [formerEmployees],
  );

  // Support either pre-filtered allocations or the full list. PMs assigned to the
  // project are listed alongside the allocations because they occupy a manpower
  // slot too — without them the counter would exceed this list with no
  // explanation. A PM who is also allocated appears once, as an allocation.
  //
  // Rows whose employee is off the roster are kept — hiding them would leave no
  // way to find the allocation that needs deleting — but marked stale, sorted
  // last, and excluded from the count in the header.
  const list = useMemo(() => {
    if (fetchDetail) {
      if (!detailData) return [];
      const rows = detailData.items.map((item) => ({
        key: `alloc-${item.allocation_id || item.employee_id}`,
        alloc: {
          id: item.allocation_id,
          employee_id: item.employee_id,
          role_tags: item.role_tags,
          total_daily_hours: item.total_daily_hours,
        },
        emp: item.stale ? null : {
          id: item.employee_id,
          name: item.name,
          email: item.email,
          avatar_url: item.avatar_url,
          designation: item.designation,
          isOnLeave: item.is_on_leave,
          location: item.location,
        },
        former: item.stale ? { name: item.name } : null,
        isPm: item.is_pm,
        isLead: item.is_lead,
        isStale: item.stale,
      }));

      // Calculate how many allocations a person holds on this project
      const rowsPerEmployeeId = {};
      rows.forEach((r) => {
        const id = r.alloc?.employee_id;
        if (id != null) {
          rowsPerEmployeeId[id] = (rowsPerEmployeeId[id] || 0) + 1;
        }
      });
      rows.forEach((r) => {
        if (r.alloc?.employee_id != null) {
          r.rowsForPerson = rowsPerEmployeeId[r.alloc.employee_id];
        }
      });

      const activeRows = rows.filter((r) => !r.isStale).sort((a, b) => {
        if (a.isPm !== b.isPm) return a.isPm ? -1 : 1;
        if (a.isLead !== b.isLead) return a.isLead ? -1 : 1;
        const nameA = a.emp?.name || a.former?.name || staleAllocationName(a.alloc);
        const nameB = b.emp?.name || b.former?.name || staleAllocationName(b.alloc);
        return nameA.localeCompare(nameB);
      });

      return [
        ...activeRows,
        ...rows.filter((r) => r.isStale),
      ];
    }

    const filtered = Array.isArray(allocations)
      ? allocations.filter((a) =>
        a.sub_project_id !== undefined
          ? a.sub_project_id === project?.id
          : true,
      )
      : [];
    const pmIdSet = new Set((project?.assigned_employee_ids || []).map(String));
    const rows = filtered.map((a) => {
      const empIdStr = String(a.employee_id);
      const emp = employeeIndex.get(empIdStr);
      const desig = (emp?.designation || "").toLowerCase().trim();
      return {
        key: `alloc-${a.id}`,
        alloc: a,
        emp,
        former: formerIndex.get(empIdStr),
        isPm: pmIdSet.has(empIdStr) || pmIds.includes(empIdStr) || (a.role_tags || []).includes("Manager") || ["project manager", "program manager", "pm"].includes(desig),
        isLead: (a.role_tags || []).includes("Team Lead") || leadIds.includes(empIdStr) || desig.includes("team lead"),
        isStale: isStaleAllocation(a, employeeIndex),
      };
    });

    const allocatedEmpIds = new Set(filtered.map(a => String(a.employee_id)));

    // Add PMs who don't have an allocation
    const allPmIds = new Set([...pmIdSet, ...(pmIds || [])]);
    allPmIds.forEach((id) => {
      if (!allocatedEmpIds.has(id)) {
        rows.push({
          key: `pm-${id}`,
          alloc: { employee_id: id, role_tags: ["Manager"] },
          emp: employeeIndex.get(id),
          former: formerIndex.get(id),
          isPm: true,
          isLead: false,
          isStale: !employeeIndex.has(id),
        });
        allocatedEmpIds.add(id);
      }
    });

    // Add Leads who don't have an allocation
    (leadIds || []).forEach((id) => {
      if (!allocatedEmpIds.has(id)) {
        rows.push({
          key: `lead-${id}`,
          alloc: { employee_id: id, role_tags: ["Team Lead"] },
          emp: employeeIndex.get(id),
          former: formerIndex.get(id),
          isPm: false,
          isLead: true,
          isStale: !employeeIndex.has(id),
        });
        allocatedEmpIds.add(id);
      }
    });

    // Calculate how many allocations a person holds on this project
    const rowsPerEmployeeId = {};
    rows.forEach((r) => {
      const id = r.alloc?.employee_id;
      if (id != null) {
        rowsPerEmployeeId[id] = (rowsPerEmployeeId[id] || 0) + 1;
      }
    });

    rows.forEach((r) => {
      const id = r.alloc?.employee_id;
      r.rowsForPerson = id != null ? rowsPerEmployeeId[id] : 1;
    });

    const activeRows = rows.filter((r) => !r.isStale).sort((a, b) => {
      // Sort PMs first
      if (a.isPm && !b.isPm) return -1;
      if (!a.isPm && b.isPm) return 1;
      // Sort Leads second
      if (a.isLead && !b.isLead) return -1;
      if (!a.isLead && b.isLead) return 1;
      // Alphabetical fallback
      return a.emp?.name?.localeCompare(b.emp?.name);
    });

    return [
      ...activeRows,
      ...rows.filter((r) => r.isStale),
    ];
  }, [allocations, employeeIndex, formerIndex, project, pmIds, leadIds, detailData, fetchDetail]);

  const staleCount = list.filter((r) => r.isStale).length;
  // PEOPLE, not rows. This badge sits right next to the page's assigned/required
  // ratio, which counts people, and one project reporting two different fills on
  // one screen is exactly the confusion the popover exists to resolve.
  const liveCount = new Set(
    list
      .filter((r) => !r.isStale)
      .map((r) => String(r.alloc?.employee_id ?? r.emp?.id)),
  ).size;

  const handleAdd = (e) => {
    e.stopPropagation();
    setOpen(false);
    (onAdd || onOpenAllocations)?.();
  };

  const popover = open
    ? createPortal(
      <div
        ref={popoverRef}
        onMouseEnter={cancelClose}
        onMouseLeave={scheduleClose}
        className="fixed z-[100] flex max-h-[calc(100vh-24px)] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[13px] border border-line bg-white text-ink shadow-pop"
        style={{
          top: position.top,
          left: position.left,
          width: POPOVER_WIDTH,
          animation: "allocPopoverIn 140ms ease-out",
        }}
        role="dialog"
        aria-label={`${tempOnly ? "Temporary today" : "Allocated"}: ${project?.name || "Project"}`}
      >
        <div className="flex shrink-0 items-center gap-2.5 border-b border-line bg-surface px-[13px] py-[11px]">
          <IconTile icon={Users} />
          <div className="min-w-0 flex-1 leading-[1.3]">
            <p className="text-[12px] text-muted">{tempOnly ? "Temporary today" : "Allocated"}</p>
            <p className="truncate text-[13.5px] font-semibold">{project?.name || "Project"}</p>
          </div>
          <strong className="min-w-[26px] rounded-full bg-brand px-[7px] py-[3px] text-center text-[12px] font-bold text-white">
            {tempOnly ? tempRoster.length : isLoadingDetail ? "..." : liveCount}
          </strong>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setOpen(false)}
            className="grid h-[27px] w-[27px] shrink-0 cursor-pointer place-items-center rounded-md hover:bg-surface-head"
          >
            <X className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-[264px] min-h-0 overflow-y-auto px-[13px] py-[3px]">
          {!tempOnly &&
            (isLoadingDetail || (fetchDetail && !detailData && list.length === 0) ? (
              <Note>Loading the team...</Note>
            ) : list.length === 0 ? (
              <Note>No one is allocated to this project yet</Note>
            ) : (
              <ul>
                {list.map(({ key, alloc, emp, former, isStale, rowsForPerson }) => {
                  // Name a stale row from the archived roster first, then the
                  // name the allocations payload carries, then its employee id.
                  const rawName = isStale ? former?.name || staleAllocationName(alloc) : emp.name;
                  const isOnLeave = emp?.isOnLeave || (emp && onLeaveEmployeeIds?.has?.(emp.id));
                  const location = emp?.location || (emp ? locationByEmployeeId?.get?.(emp.id) : undefined);
                  return (
                    <Person
                      key={key}
                      name={formatDisplayName(rawName)}
                      fullName={rawName}
                      src={emp?.avatar_url}
                      gone={isStale}
                      detail={
                        isStale
                          ? "Left the company, please remove"
                          : emp?.designation || emp?.role || emp?.job_title || emp?.email || "No details"
                      }
                      tags={
                        rowsForPerson > 1 && (
                          <span
                            className="shrink-0 text-[10.5px] font-semibold text-[#8F5200]"
                            title={`Has ${rowsForPerson} allocations on this project, counted once`}
                          >
                            x{rowsForPerson}
                          </span>
                        )
                      }
                      right={
                        isStale ? (
                          <Badge tone="red" shape="tag" className="!text-[10.5px]">{former ? "Archived" : "Removed"}</Badge>
                        ) : (
                          <>
                            {isOnLeave ? (
                              <Badge tone="amber" shape="tag" className="!text-[10.5px]" title="On approved leave today">On leave</Badge>
                            ) : (
                              location && <Place at={location} />
                            )}
                            {alloc?.total_daily_hours ? (
                              <span className="text-[10.5px] font-semibold text-muted" title="Hours a day on this project">
                                {alloc.total_daily_hours}h
                              </span>
                            ) : null}
                          </>
                        )
                      }
                    />
                  );
                })}
              </ul>
            ))}

          {tempOnly && tempRoster.length === 0 && <Note>No temporary people today</Note>}

          {(tempOnly || showTempRoster) && tempRoster.length > 0 && (
            <>
              {!tempOnly && (
                <h4 className="-mx-[13px] border-y border-line bg-surface-head px-[13px] py-1.5 text-[12px] font-semibold">
                  Temporary today
                </h4>
              )}
              <ul>
                {tempRoster.map((temp, idx) => {
                  const gone = temp.name === "Unknown" || temp.designation === "Archived Worker";
                  return (
                    <Person
                      key={`temp-${idx}`}
                      name={temp.name === "Unknown" ? "Former employee" : formatDisplayName(temp.name)}
                      fullName={temp.name}
                      src={temp.avatar_url}
                      gone={gone}
                      detail={
                        !gone && temp.is_stale
                          ? `Last check-in ${temp.stale_date}`
                          : temp.checked_out_at
                            ? "Checked out"
                            : temp.designation || "Temporary"
                      }
                      right={temp.work_location && <Place at={temp.work_location} />}
                    />
                  );
                })}
              </ul>
            </>
          )}
        </div>

        {!tempOnly && (
          <div className="shrink-0 border-t border-line-faint px-[13px] py-2.5">
            {staleCount > 0 && (
              <p className="mb-2 text-[11.5px] leading-snug text-muted">
                {staleCount === 1 ? "1 person here has" : `${staleCount} people here have`} left the company and{" "}
                {staleCount === 1 ? "is" : "are"} not counted.
              </p>
            )}
            <Button onClick={handleAdd} className="w-full !min-h-[35px] !text-[13px]">
              <UserPlus className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
              Add employee
            </Button>
          </div>
        )}
      </div>,
      document.body,
    )
    : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          // Touch screens have no hover, so a tap opens the list when there is nowhere to go.
          if (!onOpenAllocations) {
            setOpen(true);
            return;
          }
          setOpen(false);
          onOpenAllocations();
        }}
        onMouseEnter={() => {
          cancelClose();
          setOpen(true);
        }}
        onMouseLeave={scheduleClose}
        className={
          triggerClassName
            ? `${triggerClassName} shrink-0 whitespace-nowrap`
            : "inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg font-medium text-sm transition-colors border border-emerald-200 shadow-sm shrink-0 whitespace-nowrap"
        }
        aria-expanded={open}
      >
        {badgeContent || (
          <>
            <span>Allocated</span>
            <span className="font-bold">{liveCount}</span>
          </>
        )}
      </button>
      {popover}
    </>
  );
};

export default AllocationPopover;