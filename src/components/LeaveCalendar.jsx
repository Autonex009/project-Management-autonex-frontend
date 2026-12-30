import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { leaveApi, wfhApi, employeeApi } from "../services/api";
import { format, parseISO } from "date-fns";
import toast from "react-hot-toast";
import EmployeeLeaveCalendarView from "./EmployeeLeaveCalendarView";
import TeamCalendar from "./leaves/TeamCalendar";
import { formatDisplayName } from "../utils/displayName";
import {
  isValidFloaterDate,
  getWorkingDayCount,
  countNonWorkingDaysInRange,
  isNonWorkingDay,
  getNonWorkingDayLabel,
  getFloaterDatesForYear,
  getHolidaysMapForYear,
  registerHolidaysFromApi,
  recordLeaveApplication,
} from "../utils/leaveTypes";

function toYMD(dateStr) {
  if (!dateStr) return "";
  return dateStr.slice(0, 10);
}

// ─── Main Calendar ───────────────────────────────────────────────────────────
export default function LeaveCalendar({
  filterEmployeeIds = null,
  isSelfView = false,
  onAddLeave,
  onOpenRequests,
  onNeedRemark, // ({ kind, id, name }): an over-limit request can only be approved with a remark
}) {
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);

  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const monthStr = `${year}-${String(month).padStart(2, "0")}`;
  const queryClient = useQueryClient();

  // Role detection: Admin, PM, HR, and Team Leads (TL) get the attendance & segregated leaves inspection view
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const storedRole = (
    localStorage.getItem("role") ||
    user?.role ||
    ""
  ).toLowerCase();
  const isUserTeamLead =
    storedRole === "team_lead" ||
    storedRole === "lead" ||
    storedRole === "tl" ||
    (user?.designation || "").toLowerCase().includes("team lead") ||
    (user?.designation || "").toLowerCase().includes("lead");

  const isAdminOrPm =
    !isSelfView &&
    (storedRole === "admin" ||
      storedRole === "superadmin" ||
      storedRole === "pm" ||
      storedRole === "hr" ||
      isUserTeamLead);

  const employeeId = user?.employee_id;

  const isSelfEvent = (ev) => {
    if (!ev) return false;
    if (
      employeeId != null &&
      (ev.employee_id === employeeId ||
        String(ev.employee_id) === String(employeeId) ||
        Number(ev.employee_id) === Number(employeeId))
    ) {
      return true;
    }
    if (
      user?.name &&
      ev.employee_name &&
      ev.employee_name.toLowerCase().trim() === user.name.toLowerCase().trim()
    ) {
      return true;
    }
    if (isSelfView && !ev.employee_id) return true;
    return false;
  };

  const [deleteConfirmTarget, setDeleteConfirmTarget] = useState(null);
  const [showApplyFormWithExisting, setShowApplyFormWithExisting] = useState(false);

  // Admin/PM state: active inspected date
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [attendanceFilter, setAttendanceFilter] = useState("all"); // "all" | "leaves" | "wfh"

  // Employee mode state: range selection & apply form
  const [selectedStart, setSelectedStart] = useState(null);
  const [selectedEnd, setSelectedEnd] = useState(null);
  const [hoverDate, setHoverDate] = useState(null);
  const [leaveType, setLeaveType] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    setShowApplyFormWithExisting(false);
  }, [selectedStart]);

  // Query month leaves & WFH
  const { data, isLoading } = useQuery({
    queryKey: ["leave-calendar", monthStr],
    queryFn: () => leaveApi.getCalendar(monthStr),
    staleTime: 30_000,
  });

  // Query configured fixed & floater holidays for the active calendar year
  const { data: holidaysData } = useQuery({
    queryKey: ["leave-holidays", year],
    queryFn: () => leaveApi.getHolidays(year),
    staleTime: 5 * 60 * 1000,
  });

  const holidaysMap = useMemo(() => {
    if (holidaysData) {
      registerHolidaysFromApi(year, holidaysData);
    }
    return getHolidaysMapForYear(year);
  }, [year, holidaysData]);

  const floaterDatesForYear = useMemo(() => {
    if (holidaysData) {
      registerHolidaysFromApi(year, holidaysData);
    }
    return getFloaterDatesForYear(year);
  }, [year, holidaysData]);

  // Query all leaves & WFH to get complete details (including approved_by_name) without backend changes
  const { data: allLeavesData } = useQuery({
    queryKey: ["leaves-all-details"],
    queryFn: () => leaveApi.getAll(),
    staleTime: 30_000,
  });

  const { data: allWfhData } = useQuery({
    queryKey: ["wfh-all-details"],
    queryFn: () => wfhApi.getAll(),
    staleTime: 30_000,
  });

  const detailedLeavesMap = useMemo(() => {
    const map = {};
    const list = Array.isArray(allLeavesData)
      ? allLeavesData
      : allLeavesData?.data || allLeavesData?.items || [];
    for (const item of list) {
      if (item.leave_id || item.id) {
        map[item.leave_id || item.id] = item;
      }
    }
    return map;
  }, [allLeavesData]);

  const detailedWfhMap = useMemo(() => {
    const map = {};
    const list = Array.isArray(allWfhData)
      ? allWfhData
      : allWfhData?.data || allWfhData?.items || [];
    for (const item of list) {
      if (item.id) {
        map[item.id] = item;
      }
    }
    return map;
  }, [allWfhData]);

  // Query employees for avatars & details. Only the manager view shows them, and employees may
  // not read this list (403).
  const { data: employeesData } = useQuery({
    queryKey: ["employees"],
    queryFn: () => employeeApi.getAll(),
    enabled: isAdminOrPm,
    staleTime: 5 * 60 * 1000,
  });

  const employeeMap = useMemo(() => {
    const map = {};
    const list =
      employeesData?.data ||
      (Array.isArray(employeesData) ? employeesData : []);
    for (const emp of list) {
      if (emp?.id) map[emp.id] = emp;
      if (emp?.name) map[emp.name.toLowerCase().trim()] = emp;
    }
    return map;
  }, [employeesData]);

  // Keep selectedDate in sync when changing months in Admin/PM view
  useEffect(() => {
    if (isAdminOrPm && selectedDate && !selectedDate.startsWith(monthStr)) {
      if (todayStr.startsWith(monthStr)) {
        setSelectedDate(todayStr);
      } else {
        setSelectedDate(`${monthStr}-01`);
      }
    }
  }, [isAdminOrPm, monthStr, todayStr]);

  // Employee mutations for applying time off
  const createLeaveMutation = useMutation({
    mutationFn: (leavePayload) =>
      leaveApi.create({
        ...leavePayload,
        employee_id: employeeId,
        created_at: new Date().toISOString(),
        applied_on: format(new Date(), "yyyy-MM-dd"),
      }),
    onSuccess: (res, variables) => {
      recordLeaveApplication({ ...variables, ...res });
      queryClient.invalidateQueries({ queryKey: ["leave-calendar", monthStr] });
      queryClient.invalidateQueries({ queryKey: ["my-leaves", employeeId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      setSelectedStart(null);
      setSelectedEnd(null);
      setLeaveType("");
      setReason("");
      if (res.flagged) {
        toast.success(
          "Leave request submitted — flagged for exceeding monthly limit, awaiting approval.",
        );
      } else {
        toast.success("Leave request submitted successfully");
      }
    },
    onError: (err) => {
      toast.error(
        err?.response?.data?.detail?.[0]?.msg ||
        err?.response?.data?.detail ||
        "Failed to submit leave",
      );
    },
  });

  const createWfhMutation = useMutation({
    mutationFn: (wfhPayload) =>
      wfhApi.create({ ...wfhPayload, employee_id: employeeId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-calendar", monthStr] });
      queryClient.invalidateQueries({ queryKey: ["my-wfh", employeeId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      setSelectedStart(null);
      setSelectedEnd(null);
      setLeaveType("");
      setReason("");
      toast.success("WFH request submitted successfully");
    },
    onError: (err) => {
      toast.error(
        err?.response?.data?.detail || "Failed to submit WFH request",
      );
    },
  });

  // Admin/PM/Lead approval & rejection mutations
  const approverId = user?.id || user?.employee_id;

  const approveLeaveMutation = useMutation({
    mutationFn: ({ id, remark }) => leaveApi.approve(id, approverId, remark),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["leaves"] });
      queryClient.invalidateQueries({ queryKey: ["leaves-page"] });
      queryClient.invalidateQueries({ queryKey: ["my-leaves"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("Leave approved");
    },
    onError: (err) =>
      toast.error(err?.response?.data?.detail || "Failed to approve leave"),
  });

  const rejectLeaveMutation = useMutation({
    mutationFn: (id) => leaveApi.reject(id, approverId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["leaves"] });
      queryClient.invalidateQueries({ queryKey: ["leaves-page"] });
      queryClient.invalidateQueries({ queryKey: ["my-leaves"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("Leave rejected");
    },
    onError: (err) =>
      toast.error(err?.response?.data?.detail || "Failed to reject leave"),
  });

  const approveWfhMutation = useMutation({
    mutationFn: ({ id, remark }) => wfhApi.approve(id, approverId, remark),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["wfh"] });
      queryClient.invalidateQueries({ queryKey: ["wfh-page"] });
      queryClient.invalidateQueries({ queryKey: ["my-wfh"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("WFH approved");
    },
    onError: (err) =>
      toast.error(err?.response?.data?.detail || "Failed to approve WFH"),
  });

  const rejectWfhMutation = useMutation({
    mutationFn: (id) => wfhApi.reject(id, approverId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["wfh"] });
      queryClient.invalidateQueries({ queryKey: ["wfh-page"] });
      queryClient.invalidateQueries({ queryKey: ["my-wfh"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("WFH rejected");
    },
    onError: (err) =>
      toast.error(err?.response?.data?.detail || "Failed to reject WFH"),
  });

  const deleteLeaveMutation = useMutation({
    mutationFn: (id) => leaveApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["leaves"] });
      queryClient.invalidateQueries({ queryKey: ["leaves-page"] });
      queryClient.invalidateQueries({ queryKey: ["my-leaves"] });
      queryClient.invalidateQueries({ queryKey: ["leave-balances"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("Leave request cancelled successfully");
      setDeleteConfirmTarget(null);
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || "Failed to cancel leave");
    },
  });

  const deleteWfhMutation = useMutation({
    mutationFn: (id) => wfhApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave-calendar"] });
      queryClient.invalidateQueries({ queryKey: ["wfh"] });
      queryClient.invalidateQueries({ queryKey: ["wfh-page"] });
      queryClient.invalidateQueries({ queryKey: ["my-wfh"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-kpis"] });
      toast.success("WFH request cancelled successfully");
      setDeleteConfirmTarget(null);
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || "Failed to cancel WFH request");
    },
  });

  const prevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const eventsByDate = useMemo(() => {
    const map = {};
    if (!data) return map;
    const leaves = filterEmployeeIds
      ? (data.leaves || []).filter(
          (l) =>
            filterEmployeeIds.has(l.employee_id) ||
            filterEmployeeIds.has(String(l.employee_id)) ||
            filterEmployeeIds.has(Number(l.employee_id)),
        )
      : data.leaves || [];
    const wfhs = filterEmployeeIds
      ? (data.wfh || []).filter(
          (w) =>
            filterEmployeeIds.has(w.employee_id) ||
            filterEmployeeIds.has(String(w.employee_id)) ||
            filterEmployeeIds.has(Number(w.employee_id)),
        )
      : data.wfh || [];

    for (const leave of leaves) {
      if (leave.status === "rejected") continue;
      const start = new Date(leave.start_date + "T00:00:00");
      const end = new Date(leave.end_date + "T00:00:00");
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        if (isNonWorkingDay(key)) {
          continue;
        }
        if (!map[key]) map[key] = [];
        map[key].push({ ...leave, kind: "leave" });
      }
    }
    for (const wfh of wfhs) {
      if (wfh.status === "rejected") continue;
      const startKey = toYMD(wfh.date || wfh.wfh_date || "");
      const endKey = toYMD(wfh.end_date || startKey);
      if (!startKey) continue;
      const start = new Date(startKey + "T00:00:00");
      const end = new Date(endKey + "T00:00:00");
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        if (isNonWorkingDay(key)) continue;
        if (!map[key]) map[key] = [];
        map[key].push({ ...wfh, kind: "wfh" });
      }
    }
    return map;
  }, [data, filterEmployeeIds, holidaysData]);

  // Employee range helper details
  // Senior UI/UX: Single tap defaults to 1-day leave (effectiveEnd = selectedStart)
  const effectiveEnd = selectedEnd || selectedStart;
  const isSingleDay = Boolean(selectedStart) && (!selectedEnd || selectedStart === selectedEnd);

  const formattedStart = selectedStart
    ? format(parseISO(selectedStart), "MMM dd, yyyy")
    : "";

  const workingDays =
    selectedStart
      ? getWorkingDayCount(selectedStart, effectiveEnd)
      : 0;
  const nonWorkingDays =
    selectedStart
      ? countNonWorkingDaysInRange(selectedStart, effectiveEnd)
      : 0;

  const isFloaterType = leaveType === "floater";

  // Existing user requests on the currently selected date or date range
  const selfEventsOnSelectedDate = useMemo(() => {
    if (!selectedStart) return [];
    const dateKeys = [];
    if (selectedEnd && selectedStart !== selectedEnd) {
      const start = new Date(selectedStart + "T00:00:00");
      const end = new Date(selectedEnd + "T00:00:00");
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        dateKeys.push(
          `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
        );
      }
    } else {
      dateKeys.push(selectedStart);
    }

    const seen = new Set();
    const result = [];
    for (const dKey of dateKeys) {
      const evs = eventsByDate[dKey] || [];
      for (const ev of evs) {
        if (isSelfEvent(ev)) {
          const uKey = `${ev.kind}-${ev.id}`;
          if (!seen.has(uKey)) {
            seen.add(uKey);
            const detailed =
              ev.kind === "wfh"
                ? detailedWfhMap[ev.id]
                : detailedLeavesMap[ev.id];
            result.push({
              ...ev,
              ...detailed,
              kind: ev.kind,
              id: ev.id,
              status: ev.status || detailed?.status || "pending",
              reason: ev.reason || detailed?.reason || "",
              approved_by_name:
                ev.approved_by_name || detailed?.approved_by_name || null,
              remark: ev.remark || detailed?.remark || null,
            });
          }
        }
      }
    }
    return result;
  }, [
    selectedStart,
    selectedEnd,
    eventsByDate,
    detailedLeavesMap,
    detailedWfhMap,
    isSelfEvent,
  ]);

  // Form errors for employee mode
  let validationError = null;
  if (selectedStart) {
    if (workingDays === 0) {
      if (isSingleDay) {
        const nonWorkingReason = getNonWorkingDayLabel(selectedStart) || "non-working day";
        validationError = `${formattedStart} is a ${nonWorkingReason}. Leaves cannot be requested for non-working days.`;
      } else {
        validationError =
          "No working days in this range — weekends and fixed holidays are automatically skipped.";
      }
    } else if (isFloaterType) {
      if (!isSingleDay) {
        validationError = "Floater leave must be taken as a single day.";
      } else if (!isValidFloaterDate(selectedStart)) {
        validationError =
          "Selected date is not an approved floater holiday date.";
      }
    }
  }

  const isSubmitDisabled =
    !leaveType ||
    workingDays === 0 ||
    !!validationError ||
    createLeaveMutation.isPending ||
    createWfhMutation.isPending;

  const handleApplySubmit = (e) => {
    e.preventDefault();
    if (!reason || !reason.trim()) {
      toast.error("Please enter a reason for this request.");
      return;
    }
    if (isSubmitDisabled) return;

    if (leaveType === "wfh") {
      createWfhMutation.mutate({
        wfh_date: selectedStart,
        end_date: effectiveEnd,
        reason: reason,
      });
    } else {
      const payload = {
        employee_id: employeeId,
        leave_type: leaveType,
        start_date: selectedStart,
        end_date: effectiveEnd,
        reason: reason,
        created_at: new Date().toISOString(),
        applied_on: format(new Date(), "yyyy-MM-dd"),
      };
      recordLeaveApplication(payload);
      createLeaveMutation.mutate(payload);
    }
  };

  const handleCellClick = (dateStr) => {
    if (isAdminOrPm) {
      setSelectedDate(dateStr);
    } else {
      if (isNonWorkingDay(dateStr)) {
        const h = holidaysMap[dateStr];
        const dow = new Date(dateStr + "T00:00:00").getDay();
        const reason =
          h?.name || (dow === 0 || dow === 6 ? "Weekend" : "Non-working day");
        toast(
          `That day (${reason}) is a non-working day. It will automatically be excluded from any multi-day range you pick.`,
          {
            icon: "ℹ️",
            style: {
              background: "#1e293b",
              color: "#fff",
              fontSize: "12px",
            },
          },
        );
      }

      // Range selection logic:
      // Single tap -> sets selectedStart (effective 1-day selection immediately)
      // Second tap -> sets selectedEnd to complete range
      // Third tap -> starts fresh 1-day selection on newly clicked date
      if (!selectedStart || (selectedStart && selectedEnd)) {
        setSelectedStart(dateStr);
        setSelectedEnd(null);
        setHoverDate(null);
      } else if (selectedStart && !selectedEnd) {
        if (dateStr === selectedStart) {
          // Double-clicked the same date: lock in as single day
          setSelectedEnd(dateStr);
        } else if (dateStr < selectedStart) {
          setSelectedEnd(selectedStart);
          setSelectedStart(dateStr);
        } else {
          setSelectedEnd(dateStr);
        }
        setHoverDate(null);
      }
    }
  };

  const isMutatingAnyAction =
    approveLeaveMutation.isPending ||
    rejectLeaveMutation.isPending ||
    approveWfhMutation.isPending ||
    rejectWfhMutation.isPending;

  if (!isAdminOrPm) {
    return (
      <EmployeeLeaveCalendarView
        year={year}
        setYear={setYear}
        month={month}
        setMonth={setMonth}
        todayStr={todayStr}
        holidaysMap={holidaysMap}
        eventsByDate={eventsByDate}
        isLoading={isLoading}
        selectedStart={selectedStart}
        setSelectedStart={setSelectedStart}
        selectedEnd={selectedEnd}
        setSelectedEnd={setSelectedEnd}
        hoverDate={hoverDate}
        setHoverDate={setHoverDate}
        leaveType={leaveType}
        setLeaveType={setLeaveType}
        reason={reason}
        setReason={setReason}
        handleCellClick={handleCellClick}
        handleApplySubmit={handleApplySubmit}
        isSubmitDisabled={isSubmitDisabled}
        validationError={validationError}
        workingDays={workingDays}
        nonWorkingDays={nonWorkingDays}
        isSingleDay={isSingleDay}
        effectiveEnd={effectiveEnd}
        selfEventsOnSelectedDate={selfEventsOnSelectedDate}
        showApplyFormWithExisting={showApplyFormWithExisting}
        setShowApplyFormWithExisting={setShowApplyFormWithExisting}
        floaterDatesForYear={floaterDatesForYear}
        isFloaterType={isFloaterType}
        createLeaveMutation={createLeaveMutation}
        createWfhMutation={createWfhMutation}
        deleteLeaveMutation={deleteLeaveMutation}
        deleteWfhMutation={deleteWfhMutation}
        deleteConfirmTarget={deleteConfirmTarget}
        setDeleteConfirmTarget={setDeleteConfirmTarget}
        isSelfEvent={isSelfEvent}
        employeeId={employeeId}
      />
    );
  }

  // Requests in this month, whole, for the download.
  const inScope = (ev) =>
    ev.status !== "rejected" &&
    (!filterEmployeeIds ||
      [ev.employee_id, String(ev.employee_id), Number(ev.employee_id)].some((id) => filterEmployeeIds.has(id)));
  const monthRequests = [
    ...(data?.leaves || []).map((l) => ({ ...l, kind: "leave" })),
    ...(data?.wfh || []).map((w) => ({ ...w, kind: "wfh" })),
  ].filter((ev) => {
    const start = toYMD(ev.start_date || ev.date || ev.wfh_date);
    const end = toYMD(ev.end_date) || start;
    return inScope(ev) && start.slice(0, 7) <= monthStr && end.slice(0, 7) >= monthStr;
  });

  const detailsOf = (ev) => (ev.kind === "wfh" ? detailedWfhMap : detailedLeavesMap)[ev.id];

  const handleApprove = (ev) => {
    if (onNeedRemark && (ev.flagged || detailsOf(ev)?.flagged)) {
      onNeedRemark({ kind: ev.kind, id: ev.id, name: formatDisplayName(ev.employee_name) });
      return;
    }
    (ev.kind === "wfh" ? approveWfhMutation : approveLeaveMutation).mutate({ id: ev.id });
  };

  return (
    <TeamCalendar
      monthStr={monthStr}
      todayStr={todayStr}
      selectedDate={selectedDate}
      onPick={(date) => {
        setYear(Number(date.slice(0, 4)));
        setMonth(Number(date.slice(5, 7)));
        setSelectedDate(date);
      }}
      onPrev={prevMonth}
      onNext={nextMonth}
      onYear={(step) => setYear((y) => y + step)}
      isLoading={isLoading}
      eventsByDate={eventsByDate}
      holidaysMap={holidaysMap}
      requests={monthRequests}
      personOf={(ev) => employeeMap[ev.employee_id] || employeeMap[(ev.employee_name || "").toLowerCase().trim()]}
      approverOf={(ev) => ev.approved_by_name || detailsOf(ev)?.approved_by_name}
      isSelf={isSelfEvent}
      filter={attendanceFilter}
      onFilter={setAttendanceFilter}
      onApprove={handleApprove}
      onReject={(ev) => (ev.kind === "wfh" ? rejectWfhMutation : rejectLeaveMutation).mutate(ev.id)}
      busy={isMutatingAnyAction}
      onAddLeave={onAddLeave}
      onOpenRequests={onOpenRequests}
    />
  );
}
