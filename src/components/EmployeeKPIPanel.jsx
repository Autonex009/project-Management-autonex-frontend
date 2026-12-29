/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  Calendar,
  ChevronRight,
  Home,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";
import { formatDisplayName } from "../utils/displayName";
import { downloadExcel } from "../utils/downloadExcel";
import { getLeaveTypeLabel, getWorkingDayCount, isIntern, normalizeLeaveType } from "../utils/leaveTypes";
import { LeaveTypeTag, dateSpan, longDate } from "./leaves/leaveFormat";
import Badge from "./ui/Badge";
import ChoiceMenu from "./ui/ChoiceMenu";
import Drawer from "./ui/Drawer";
import ExportButton from "./ui/ExportButton";
import IconButton from "./ui/IconButton";
import KpiCard, { KpiDots, KpiGrid, KpiPeople, KpiTiles } from "./ui/KpiCard";
import { LEAVE_STATUS_TEXT } from "./ui/LeaveStatusText";
import SearchBar from "./ui/SearchBar";
import Table from "./ui/Table";
import UserAvatar from "./ui/UserAvatar";

const PAGE_SIZE = 10;

// Newest first, back to January 2026, when the records start.
const monthOptions = () => {
  const now = new Date();
  const count = Math.max(1, (now.getFullYear() - 2026) * 12 + now.getMonth() + 1);
  const months = Array.from({ length: count }, (_, i) => {
    const date = new Date(2026, count - 1 - i, 1);
    return { value: format(date, "yyyy-MM"), label: format(date, "MMMM yyyy") };
  });
  return [{ value: "all", label: "All time" }, ...months];
};

const ROLE_OPTIONS = [
  { value: "all", label: "All roles" },
  { value: "full-time", label: "Full-time" },
  { value: "intern", label: "Interns and contractors" },
];

const scoreTone = (score) =>
  score >= 90
    ? { tone: "green", text: "text-[#08664F]", bar: "#0B7D62" }
    : score >= 75
      ? { tone: "brand", text: "text-brand-dark", bar: "#3442D9" }
      : score >= 50
        ? { tone: "amber", text: "text-[#8A5300]", bar: "#C98300" }
        : { tone: "red", text: "text-[#B01732]", bar: "#D12F49" };

const plain = (n) => String(Math.round(n * 10) / 10);
const days = (n) => `${plain(n)} ${n === 1 ? "day" : "days"}`;
const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const roleLine = (e) =>
  [e.designation?.replace(/\s*\/\s*/g, " / ") || "No title", (e.employee_type || "Full-time").toLowerCase()].join(", ");

const Strong = ({ className = "text-ink", children }) => <strong className={`font-bold ${className}`}>{children}</strong>;

const Breakdown = ({ types }) => (
  <div className="flex gap-1.5">
    <Badge tone="brand" shape="tag" size="sm">Paid {plain(types.paid || 0)}</Badge>
    <Badge tone="green" shape="tag" size="sm">Sick {plain(types.casual_sick || 0)}</Badge>
    <Badge tone="violet" shape="tag" size="sm">Floater {plain(types.floater || 0)}</Badge>
  </div>
);

const Panel = ({ title, count, children }) => (
  <section className="overflow-hidden rounded-[13px] border border-line bg-white">
    <h3 className="flex items-center gap-2 border-b border-line-faint px-4 py-[10px] text-[13px] font-semibold text-ink">
      {title}
      {count != null && <span className="font-normal text-muted">{count}</span>}
    </h3>
    {children}
  </section>
);

const EmployeeKPIPanel = ({
  employees = [],
  leaves = [],
  wfhRequests = [],
  loading = false,
}) => {
  const months = useMemo(monthOptions, []);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
  const [sortBy, setSortBy] = useState("reliability"); // 'name', 'leaves', 'wfh', 'reliability'
  const [sortOrder, setSortOrder] = useState("desc"); // 'asc', 'desc'
  const [selectedMonth, setSelectedMonth] = useState("2026-06"); // Default to current workspace active month
  const [selectedType, setSelectedType] = useState("all"); // 'all', 'full-time', 'intern'

  const [currentPage, setCurrentPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);

  // Calculate month boundary dates
  const monthBoundary = useMemo(() => {
    if (selectedMonth === "all") return null;
    const [year, month] = selectedMonth.split("-").map(Number);
    const startDate = `${selectedMonth}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${selectedMonth}-${String(lastDay).padStart(2, "0")}`;
    return { startDate, endDate };
  }, [selectedMonth]);

  // Compute stats for all active scoped employees
  const employeeStats = useMemo(() => {
    return employees.map((emp) => {
      // Find all leaves for this employee
      const empLeaves = leaves.filter((l) => l.employee_id === emp.id);
      const approvedLeaves = empLeaves.filter((l) => l.status === "approved");
      const pendingLeaves = empLeaves.filter((l) => l.status === "pending");

      // Calculate approved & pending leave days overlapping the selected month
      let approvedLeaveDays = 0;
      let pendingLeaveDays = 0;
      let approvedFlaggedCount = 0;
      let pendingFlaggedCount = 0;

      const typeBreakdown = {
        paid: 0,
        casual_sick: 0,
        floater: 0,
        first_half: 0,
        second_half: 0,
      };

      approvedLeaves.forEach((l) => {
        let days = 0;
        if (!l.start_date || !l.end_date) {
          if (selectedMonth === "all") {
            days = l.is_half_day ? 0.5 : 1.0;
          }
        } else if (selectedMonth === "all") {
          days = getWorkingDayCount(l.start_date, l.end_date, l.is_half_day);
        } else if (monthBoundary) {
          const { startDate: mStart, endDate: mEnd } = monthBoundary;
          // Check if leave overlaps selected month
          if (l.start_date <= mEnd && l.end_date >= mStart) {
            const overlapStart = l.start_date < mStart ? mStart : l.start_date;
            const overlapEnd = l.end_date > mEnd ? mEnd : l.end_date;
            days = getWorkingDayCount(overlapStart, overlapEnd, l.is_half_day);
          }
        }

        if (days > 0) {
          approvedLeaveDays += days;
          // Half days and older leave names count under the type they are taken from.
          const type = normalizeLeaveType(l.leave_type) || "other";
          typeBreakdown[type] = (typeBreakdown[type] || 0) + days;
          if (l.flagged) {
            approvedFlaggedCount++;
          }
        }
      });

      pendingLeaves.forEach((l) => {
        let days = 0;
        if (!l.start_date || !l.end_date) {
          if (selectedMonth === "all") {
            days = l.is_half_day ? 0.5 : 1.0;
          }
        } else if (selectedMonth === "all") {
          days = getWorkingDayCount(l.start_date, l.end_date, l.is_half_day);
        } else if (monthBoundary) {
          const { startDate: mStart, endDate: mEnd } = monthBoundary;
          // Check if leave overlaps selected month
          if (l.start_date <= mEnd && l.end_date >= mStart) {
            const overlapStart = l.start_date < mStart ? mStart : l.start_date;
            const overlapEnd = l.end_date > mEnd ? mEnd : l.end_date;
            days = getWorkingDayCount(overlapStart, overlapEnd, l.is_half_day);
          }
        }

        if (days > 0) {
          pendingLeaveDays += days;
          if (l.flagged) {
            pendingFlaggedCount++;
          }
        }
      });

      const totalFlaggedCount = approvedFlaggedCount + pendingFlaggedCount;

      // Find WFH requests for this employee in the selected month
      const empWfh = wfhRequests.filter((w) => w.employee_id === emp.id);
      let filteredWfh = empWfh;
      if (selectedMonth !== "all" && monthBoundary) {
        const { startDate: mStart, endDate: mEnd } = monthBoundary;
        filteredWfh = empWfh.filter(
          (w) => w.wfh_date >= mStart && w.wfh_date <= mEnd,
        );
      }

      const approvedWfhCount = filteredWfh.filter(
        (w) => w.status === "approved",
      ).length;
      const pendingWfhCount = filteredWfh.filter(
        (w) => w.status === "pending",
      ).length;

      // Calculate reliability score (starts at 100)
      // Deduction: -5% per approved leave day, -15% per approved flagged leave.
      // WFH does not penalize reliability since it is remote work, but is displayed as a usage metric.
      let reliabilityScore =
        100 - approvedLeaveDays * 5 - approvedFlaggedCount * 15;
      reliabilityScore = Math.max(
        0,
        Math.min(100, Math.round(reliabilityScore)),
      );

      // Categorize rating and insights
      let rating = "Excellent";
      let performanceAdvice =
        "Outstanding attendance. Perfect availability for critical deliverable paths.";

      if (reliabilityScore < 50) {
        rating = "Review Recommended";
        performanceAdvice =
          "High absenteeism has significantly impacted attendance. Review schedule alignment and check for policy compliance.";
      } else if (reliabilityScore < 75) {
        rating = "Moderate Presence";
        performanceAdvice =
          "Moderate leave count. Ensure project milestones have clear handovers and backups assigned.";
      } else if (reliabilityScore < 90) {
        rating = "Good Presence";
        performanceAdvice =
          "Healthy work attendance. Leave utilization is within expected parameters.";
      } else if (approvedLeaveDays > 0) {
        performanceAdvice =
          "Strong attendance record. Minimal leave interruptions.";
      }

      if (totalFlaggedCount > 0) {
        performanceAdvice = `${performanceAdvice} Note: Has leave requests exceeding limits. HR policy review recommended.`;
      }

      return {
        employee: emp,
        approvedLeaveDays,
        pendingLeaveDays,
        approvedWfhCount,
        pendingWfhCount,
        flaggedCount: totalFlaggedCount,
        approvedFlaggedCount,
        reliabilityScore,
        rating,
        performanceAdvice,
        typeBreakdown,
        allEmpLeaves: empLeaves,
        allEmpWfh: empWfh,
      };
    });
  }, [employees, leaves, wfhRequests, selectedMonth, monthBoundary]);

  // Overall team dashboard stats
  const overallStats = useMemo(() => {
    if (employeeStats.length === 0) {
      return { avgLeaves: 0, totalLeaves: 0, highAbsenteeism: 0, totalWfh: 0 };
    }
    const totalLeaves = employeeStats.reduce(
      (acc, s) => acc + s.approvedLeaveDays,
      0,
    );
    const totalWfh = employeeStats.reduce(
      (acc, s) => acc + s.approvedWfhCount,
      0,
    );
    const avgLeaves = (totalLeaves / employeeStats.length).toFixed(1);
    const highAbsenteeism = employeeStats.filter(
      (s) => s.reliabilityScore < 75,
    ).length;

    return {
      avgLeaves,
      totalLeaves: totalLeaves.toFixed(1).replace(/\.0$/, ""),
      highAbsenteeism,
      totalWfh,
    };
  }, [employeeStats]);

  // Sorting & Filtering
  const sortedAndFilteredStats = useMemo(() => {
    return employeeStats
      .filter((item) => {
        const q = searchQuery.toLowerCase();
        const name = item.employee.name.toLowerCase();
        const designation = (item.employee.designation || "").toLowerCase();
        const dept = (item.employee.department || "").toLowerCase();
        const matchesSearch =
          name.includes(q) || designation.includes(q) || dept.includes(q);
        if (!matchesSearch) return false;

        if (selectedType === "full-time") {
          return !isIntern(item.employee.employee_type);
        }
        if (selectedType === "intern") {
          return isIntern(item.employee.employee_type);
        }
        return true;
      })
      .sort((a, b) => {
        let valA, valB;
        if (sortBy === "name") {
          valA = a.employee.name.toLowerCase();
          valB = b.employee.name.toLowerCase();
          return sortOrder === "asc"
            ? valA.localeCompare(valB)
            : valB.localeCompare(valA);
        }

        if (sortBy === "leaves") {
          valA = a.approvedLeaveDays;
          valB = b.approvedLeaveDays;
        } else if (sortBy === "wfh") {
          valA = a.approvedWfhCount;
          valB = b.approvedWfhCount;
        } else {
          valA = a.reliabilityScore;
          valB = b.reliabilityScore;
        }

        if (valA === valB) {
          // Secondary sort alphabetically by name
          return a.employee.name
            .toLowerCase()
            .localeCompare(b.employee.name.toLowerCase());
        }

        return sortOrder === "asc" ? valA - valB : valB - valA;
      });
  }, [employeeStats, searchQuery, sortBy, sortOrder, selectedType]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortBy, sortOrder, selectedType, selectedMonth]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
  };

  const selectedEmployeeStats = useMemo(() => {
    if (!selectedEmployeeId) return null;
    return employeeStats.find((s) => s.employee.id === selectedEmployeeId);
  }, [employeeStats, selectedEmployeeId]);

  const showMost = (field) => {
    setSortBy(field);
    setSortOrder(field === "reliability" ? "asc" : "desc");
  };

  const sortable = (field, label) => {
    const on = sortBy === field;
    // The list opens sorted by reliability, so that arrow only shows once it is turned around.
    const isDefault = field === "reliability" && sortOrder === "desc";
    const Arrow = on && sortOrder === "asc" ? ArrowUp : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        title={`Sort by ${label.toLowerCase()}`}
        className="group/sort inline-flex cursor-pointer items-center gap-1 font-semibold"
      >
        {label}
        <Arrow
          className={`h-[11px] w-[11px] text-brand ${on && !isDefault ? "" : "opacity-0 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60"}`}
          strokeWidth={2.5}
          aria-hidden="true"
        />
      </button>
    );
  };

  const periodLabel = months.find((m) => m.value === selectedMonth)?.label;
  const inPeriod = selectedMonth === "all" ? "in all" : `in ${format(parseISO(`${selectedMonth}-01`), "MMMM")}`;
  const totalLeaves = Number(overallStats.totalLeaves);
  const { totalWfh, highAbsenteeism } = overallStats;
  const away = totalLeaves + totalWfh;
  const highShare = (highAbsenteeism / Math.max(1, employeeStats.length)) * 100;

  const handleExport = async () => {
    setIsExporting(true);
    try {
      await downloadExcel({
        rows: sortedAndFilteredStats.map((s) => ({
          Employee: formatDisplayName(s.employee.name),
          Designation: s.employee.designation || "",
          Type: s.employee.employee_type || "",
          "Leave days": s.approvedLeaveDays,
          "Leave days pending": s.pendingLeaveDays,
          "WFH days": s.approvedWfhCount,
          "WFH pending": s.pendingWfhCount,
          Status: s.rating,
          "Reliability %": s.reliabilityScore,
          Paid: s.typeBreakdown.paid || 0,
          Sick: s.typeBreakdown.casual_sick || 0,
          Floater: s.typeBreakdown.floater || 0,
          "Over limit": s.flaggedCount,
        })),
        widths: [26, 24, 14, 11, 18, 10, 12, 20, 13, 8, 8, 8, 11],
        sheetName: periodLabel,
        fileName: `employee_kpi_${selectedMonth}.xlsx`,
      });
      toast.success(`Downloaded ${sortedAndFilteredStats.length} employees`);
    } catch {
      toast.error("Could not download the list");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <KpiGrid>
        <KpiCard
          icon={Award}
          title="Average leave"
          value={overallStats.avgLeaves}
          unit="days"
          sub="per employee"
          loading={loading}
          onClick={() => showMost("leaves")}
          titleHint="Show who took the most leave"
          visual={
            <KpiTiles
              minWidth={78}
              tiles={[
                { label: "Leave days", value: overallStats.totalLeaves, icon: Calendar, tone: "brand" },
                { label: "People", value: employeeStats.length, icon: Users, tone: "blue" },
              ]}
            />
          }
          footer={
            <span>
              <Strong>{overallStats.totalLeaves}</Strong> days shared across <Strong>{employeeStats.length}</Strong> people
            </span>
          }
        />
        <KpiCard
          icon={BarChart3}
          tone="green"
          title="Total team leave"
          value={overallStats.totalLeaves}
          unit="days"
          sub={selectedMonth === "all" ? "taken in all" : `taken ${inPeriod}`}
          loading={loading}
          onClick={() => showMost("leaves")}
          titleHint="Show who took the most leave"
          visual={
            <KpiDots
              value={Math.round(totalLeaves)}
              total={Math.round(away)}
              tone="green"
              columns={15}
              max={90}
              label={`${plain(totalLeaves)} of ${plain(away)} days were leave`}
            />
          }
          footer={
            <span>
              <Strong className="text-[#08664F]">{percent(totalLeaves, away)}%</Strong> of leave and home days
            </span>
          }
        />
        <KpiCard
          icon={AlertCircle}
          tone="red"
          title="High leave use"
          value={highAbsenteeism}
          unit={highAbsenteeism === 1 ? "person" : "people"}
          sub="below 75% presence"
          danger={highAbsenteeism > 0}
          loading={loading}
          onClick={() => showMost("reliability")}
          titleHint="Show the lowest reliability first"
          visual={<KpiPeople groups={[{ count: highAbsenteeism, tone: "red" }]} max={5} />}
          footer={
            <span>
              <Strong className={highAbsenteeism > 0 ? "text-[#B01732]" : undefined}>
                {highShare > 0 && highShare < 1 ? "Under 1%" : `About ${Math.round(highShare)}%`}
              </Strong>{" "}
              of the team
            </span>
          }
        />
        <KpiCard
          icon={Home}
          tone="violet"
          title="Total work from home"
          value={totalWfh}
          unit={totalWfh === 1 ? "day" : "days"}
          sub={inPeriod}
          loading={loading}
          onClick={() => showMost("wfh")}
          titleHint="Show who worked from home the most"
          visual={
            <KpiDots
              value={totalWfh}
              total={Math.round(away)}
              tone="violet"
              columns={15}
              max={90}
              fromEnd
              label={`${totalWfh} of ${plain(away)} days were work from home`}
            />
          }
          footer={
            <span>
              <Strong>{away > 0 ? 100 - percent(totalLeaves, away) : 0}%</Strong> of leave and home days
            </span>
          }
        />
      </KpiGrid>

      <div className="flex flex-wrap items-center gap-[9px]">
        <SearchBar
          size="lg"
          width="w-64 max-w-full"
          clearable
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search employees..."
        />
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <ExportButton
            variant="icon"
            onClick={handleExport}
            isExporting={isExporting}
            disabled={loading || sortedAndFilteredStats.length === 0}
            title="Download this list as Excel (.xlsx)"
          />
          <ChoiceMenu
            icon={Users}
            name="Roles"
            options={ROLE_OPTIONS}
            value={selectedType}
            active={selectedType !== "all"}
            onChange={setSelectedType}
          />
          <ChoiceMenu icon={Calendar} name="Month" options={months} value={selectedMonth} onChange={setSelectedMonth} width={176} />
        </div>
      </div>

      <Table
        variant="dashboard"
        title="Employee presence and reliability"
        rowHeight="h-[50px]"
        minWidth={992}
        className="overflow-hidden"
        loading={loading}
        skeletonRows={PAGE_SIZE}
        data={sortedAndFilteredStats}
        getRowId={(s) => s.employee.id}
        currentPage={currentPage}
        pageSize={PAGE_SIZE}
        onPageChange={setCurrentPage}
        onRowClick={(s) => setSelectedEmployeeId(s.employee.id)}
        emptyState={{ title: "No employees found", description: "Try a different search or choose All roles." }}
        columns={[
          {
            key: "employee",
            label: sortable("name", "Employee"),
            width: "w-[26%]",
            render: (e) => (
              <div className="flex min-w-0 items-center gap-2.5">
                <UserAvatar src={e.avatar_url} name={formatDisplayName(e.name)} size="lg" />
                <div className="min-w-0 leading-[1.4]">
                  <p className="truncate text-[13px] font-semibold">{formatDisplayName(e.name)}</p>
                  <p className="truncate text-[11.5px] text-muted">{roleLine(e)}</p>
                </div>
              </div>
            ),
          },
          ...[
            ["leaves", "Leaves", "approvedLeaveDays", "pendingLeaveDays"],
            ["wfh", "WFH", "approvedWfhCount", "pendingWfhCount"],
          ].map(([field, label, taken, waiting]) => ({
            key: taken,
            label: sortable(field, label),
            width: "w-[9%]",
            render: (value, s) => (
              <div className="leading-[1.35]">
                {days(value)}
                {s[waiting] > 0 && <p className="text-[11px] text-[#8A5300]">{plain(s[waiting])} pending</p>}
              </div>
            ),
          })),
          {
            key: "rating",
            label: "Status",
            width: "w-[13%]",
            render: (value, s) => (
              <Badge tone={scoreTone(s.reliabilityScore).tone} className="!px-[11px] !text-[12px]">
                {value}
              </Badge>
            ),
          },
          {
            key: "reliabilityScore",
            label: sortable("reliability", "Reliability"),
            width: "w-[16%]",
            render: (score, s) => {
              const look = scoreTone(score);
              return (
                <div className="flex items-center gap-[9px]">
                  <strong className={`w-[38px] text-[13px] font-bold ${look.text}`}>{score}%</strong>
                  <div aria-hidden="true" className="h-1.5 w-[88px] rounded-full bg-surface-track">
                    <div className="h-full rounded-full" style={{ width: `${score}%`, background: look.bar }} />
                  </div>
                  {s.flaggedCount > 0 && (
                    <span
                      title={`${s.flaggedCount} over the limit`}
                      className="flex items-center gap-[3px] text-[11.5px] font-semibold text-[#B26A00]"
                    >
                      <AlertCircle className="h-[13px] w-[13px]" strokeWidth={2} aria-label="Over the limit:" />
                      {s.flaggedCount}
                    </span>
                  )}
                </div>
              );
            },
          },
          { key: "typeBreakdown", label: "Breakdown in days", width: "w-[21%]", render: (types) => <Breakdown types={types} /> },
          {
            key: "actions",
            label: "Actions",
            width: "w-[78px]",
            render: (_, s) => (
              <IconButton
                icon={ChevronRight}
                variant="brand"
                label={`Open ${formatDisplayName(s.employee.name)}`}
                title="Open details"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedEmployeeId(s.employee.id);
                }}
              />
            ),
          },
        ]}
      />

      {selectedEmployeeStats && (
        <EmployeeDetails
          stats={selectedEmployeeStats}
          month={selectedMonth}
          boundary={monthBoundary}
          periodLabel={periodLabel}
          onClose={() => setSelectedEmployeeId(null)}
        />
      )}
    </div>
  );
};

/** Days allowed per leave type, for the bars in the details drawer. */
const allowance = (type, isAllTime, intern) => {
  if (type === "paid") return isAllTime ? 12 : intern ? 1 : 2;
  if (intern) return 0;
  return type === "casual_sick" ? 6 : 2;
};

const EmployeeDetails = ({ stats, month, boundary, periodLabel, onClose }) => {
  const { employee, reliabilityScore: score, rating, typeBreakdown, performanceAdvice } = stats;
  const look = scoreTone(score);
  const isAllTime = month === "all";
  const intern = isIntern(employee.employee_type);

  const leaveList = stats.allEmpLeaves
    .filter((l) => l.start_date && l.end_date)
    .filter((l) => isAllTime || !boundary || (l.start_date <= boundary.endDate && l.end_date >= boundary.startDate))
    .sort((a, b) => b.start_date.localeCompare(a.start_date));
  const wfhList = stats.allEmpWfh
    .filter((w) => isAllTime || !boundary || (w.wfh_date >= boundary.startDate && w.wfh_date <= boundary.endDate))
    .sort((a, b) => b.wfh_date.localeCompare(a.wfh_date));

  // Working days that fall inside the chosen month, and in the whole leave.
  const leaveDays = (l) => {
    const whole = getWorkingDayCount(l.start_date, l.end_date, l.is_half_day);
    if (isAllTime || !boundary) return days(whole);
    const start = l.start_date < boundary.startDate ? boundary.startDate : l.start_date;
    const end = l.end_date > boundary.endDate ? boundary.endDate : l.end_date;
    const inside = getWorkingDayCount(start, end, l.is_half_day);
    return inside === whole ? days(whole) : `${plain(inside)} of ${days(whole)}`;
  };

  return (
    <Drawer
      isOpen
      onClose={onClose}
      width={640}
      title={
        <span className="flex items-center gap-2.5">
          <UserAvatar src={employee.avatar_url} name={formatDisplayName(employee.name)} size="lg" />
          <span className="leading-[1.35]">
            <span className="block text-[15px] font-bold">{formatDisplayName(employee.name)}</span>
            <span className="block text-[12px] font-normal text-muted">
              {roleLine(employee)}, {periodLabel}
            </span>
          </span>
        </span>
      }
    >
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[13px] border border-line bg-white p-4">
          <strong className={`text-[30px] font-bold leading-none tracking-[-0.02em] ${look.text}`}>{score}%</strong>
          <div className="min-w-[200px] flex-1">
            <Badge tone={look.tone}>{rating}</Badge>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{performanceAdvice}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="rounded-[13px] border border-line bg-white p-4">
            <p className="text-[12.5px] text-muted">Leave taken</p>
            <p className="mb-2.5 mt-0.5 text-[20px] font-bold text-ink">{days(stats.approvedLeaveDays)}</p>
            <Breakdown types={typeBreakdown} />
          </div>
          <div className="rounded-[13px] border border-line bg-white p-4">
            <p className="text-[12.5px] text-muted">Work from home</p>
            <p className="mb-2.5 mt-0.5 text-[20px] font-bold text-ink">{days(stats.approvedWfhCount)}</p>
            <p className="text-[12px] text-muted">
              {stats.pendingWfhCount > 0 ? `${stats.pendingWfhCount} waiting for approval` : "Nothing waiting for approval"}
            </p>
          </div>
        </div>

        <Panel title="Leave used against the limit">
          <div className="space-y-3 p-4">
            {["paid", "casual_sick", "floater"].map((type) => {
              const used = typeBreakdown[type] || 0;
              const limit = allowance(type, isAllTime, intern);
              const over = used > limit;
              return (
                <div key={type}>
                  <div className="mb-1 flex justify-between text-[12px]">
                    <span className="font-semibold text-ink">{getLeaveTypeLabel(type)}</span>
                    <span className={over ? "font-semibold text-[#A3142D]" : "text-muted"}>
                      {plain(used)} of {days(limit)}
                      {over ? ", over the limit" : ""}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-track">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${limit > 0 ? Math.min(100, (used / limit) * 100) : used > 0 ? 100 : 0}%`,
                        background: over ? "#D12F49" : { paid: "#3442D9", casual_sick: "#0B7D62", floater: "#6D45DB" }[type],
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel title="Leave requests" count={leaveList.length}>
          {leaveList.length === 0 && <p className="p-5 text-center text-[12.5px] text-muted">No leave in this period</p>}
          {leaveList.map((l) => (
            <div key={l.leave_id} className="flex items-center gap-3 border-b border-line-faint px-4 py-[10px] last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-ink">
                  {l.start_date === l.end_date ? longDate(l.start_date) : dateSpan(l.start_date, l.end_date)}
                  <LeaveTypeTag type={l.leave_type} />
                  <span className="font-normal text-muted">
                    {leaveDays(l)}
                    {l.is_half_day ? `, ${l.half_day_slot === "first_half" ? "1st" : "2nd"} half` : ""}
                  </span>
                </p>
                {l.reason && <p className="mt-0.5 break-words text-[12px] text-muted">{l.reason}</p>}
              </div>
              {LEAVE_STATUS_TEXT[l.status] || LEAVE_STATUS_TEXT.pending}
            </div>
          ))}
        </Panel>

        <Panel title="Work from home requests" count={wfhList.length}>
          {wfhList.length === 0 && <p className="p-5 text-center text-[12.5px] text-muted">No work from home in this period</p>}
          {wfhList.map((w) => (
            <div key={w.id} className="flex items-center gap-3 border-b border-line-faint px-4 py-[10px] last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-semibold text-ink">{longDate(w.wfh_date)}</p>
                {w.reason && <p className="mt-0.5 break-words text-[12px] text-muted">{w.reason}</p>}
              </div>
              {LEAVE_STATUS_TEXT[w.status] || LEAVE_STATUS_TEXT.pending}
            </div>
          ))}
        </Panel>
      </div>
    </Drawer>
  );
};

export default EmployeeKPIPanel;
