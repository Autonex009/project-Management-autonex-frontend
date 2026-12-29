import React, { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { checkinApi } from "../../services/api";
import UserAvatar from "../ui/UserAvatar";
import Dropdown from "../ui/Dropdown";
import SearchBar from "../ui/SearchBar";
import { formatDisplayName } from "../../utils/displayName";
import { isFixedHoliday, getFixedHolidayLabel } from "../../utils/leaveTypes";
import {
  Building2,
  Home,
  RotateCcw,
  SearchX,
  Clock,
  ArrowUp,
  ArrowDown,
  AlertCircle,
  ArrowLeftRight,
  SlidersHorizontal,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import DatePicker from "../ui/DatePicker";
import ExportButton from "../ui/ExportButton";
import Pagination from "../ui/Pagination";
import Toolbar from "../ui/Toolbar";

// Sub-components & pure utilities for Check-in Matrix
import MatrixColumnHeader from "./matrix/MatrixColumnHeader";
import {
  formatDateKey,
  matchesSearch,
  matchesDateFilter,
  sortMatrixRows,
  buildHistoryMatrixExportRows,
} from "./matrix/matrixUtils";

// Helper to get week start and end from YYYY-Www string
function getWeekRange(weekStr) {
  const [year, week] = weekStr.split("-W");
  const y = parseInt(year, 10);
  const w = parseInt(week, 10);
  const simple = new Date(y, 0, 1 + (w - 1) * 7);
  const dow = simple.getDay();
  const ISOweekStart = simple;
  if (dow <= 4)
    ISOweekStart.setDate(simple.getDate() - simple.getDay() + 1);
  else
    ISOweekStart.setDate(simple.getDate() + 8 - simple.getDay());
  
  const start = new Date(ISOweekStart);
  const end = new Date(ISOweekStart);
  end.setDate(start.getDate() + 6);
  return { start, end };
}

// Generate all YYYY-MM strings between two dates
function getMonthsBetween(start, end) {
  const months = [];
  let current = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);
  while (current <= last) {
    const y = current.getFullYear();
    const m = String(current.getMonth() + 1).padStart(2, '0');
    months.push(`${y}-${m}`);
    current.setMonth(current.getMonth() + 1);
  }
  return months;
}

// Generate array of date objects between start and end
function getDaysArray(start, end) {
  const arr = [];
  let dt = new Date(start);
  while (dt <= end) {
    arr.push(new Date(dt));
    dt.setDate(dt.getDate() + 1);
  }
  return arr;
}

const HistoryMatrix = ({ role = "admin" }) => {
  const today = new Date();
  
  // Timeframe states
  const [viewMode, setViewMode] = useState("month"); // 'month', 'week', 'custom'
  const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const [monthVal, setMonthVal] = useState(currentMonthStr);
  
  // Calculate current week string (e.g. 2026-W36)
  const d = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  const currentWeekStr = `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  
  const [weekVal, setWeekVal] = useState(currentWeekStr);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  // Interactive Search, Column Selection, Filter & Sort states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDateKey, setSelectedDateKey] = useState(null);
  const [dateFilter, setDateFilter] = useState({
    targetDateKey: null,
    type: "all",
    consecutiveDays: 2,
    skipWeekends: true,
    lateThreshold: "11:00",
  });
  const [sortConfig, setSortConfig] = useState({
    columnDateKey: null,
    direction: null,
  });
  const [activePopoverDateKey, setActivePopoverDateKey] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [hoveredCell, setHoveredCell] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Determine active date range
  const dateRange = useMemo(() => {
    if (viewMode === "month" && monthVal) {
      const [y, m] = monthVal.split("-").map(Number);
      const start = new Date(y, m - 1, 1);
      const end = new Date(y, m, 0); // last day of month
      return { start, end };
    }
    if (viewMode === "week" && weekVal) {
      return getWeekRange(weekVal);
    }
    if (viewMode === "custom" && customStart && customEnd) {
      const start = new Date(customStart);
      const end = new Date(customEnd);
      // Validate 90 days max
      const diffTime = Math.abs(end - start);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays > 90) {
        toast.error("Custom range cannot exceed 90 days for performance.");
        return null;
      }
      return { start, end };
    }
    return null;
  }, [viewMode, monthVal, weekVal, customStart, customEnd]);

  const targetMonths = useMemo(() => {
    if (!dateRange) return [];
    return getMonthsBetween(dateRange.start, dateRange.end);
  }, [dateRange]);

  const isColumnFilterActive = Boolean(
    dateFilter?.type && dateFilter.type !== "all" && dateFilter.targetDateKey
  );
  const isColumnSortActive = Boolean(sortConfig?.columnDateKey && sortConfig?.direction);
  const useServerPagination = !isColumnFilterActive && !isColumnSortActive;

  const fetchMatrix = async () => {
    if (!targetMonths.length) return { rows: [], total: 0, totalPages: 1 };
    const fetcher = role === "admin" ? checkinApi.getAdminMatrix : checkinApi.getTeamMatrix;
    const params = useServerPagination
      ? { page: currentPage, limit: pageSize, search: debouncedSearch || undefined }
      : { page: 1, limit: 200, search: debouncedSearch || undefined };

    // Fetch all required months concurrently
    const promises = targetMonths.map((m) => fetcher(m, params));
    const results = await Promise.all(promises);

    // Merge results
    const empMap = {};
    let serverTotal = 0;
    let serverTotalPages = 1;
    results.forEach((res, idx) => {
      if (idx === 0) {
        serverTotal = res.total ?? res.rows?.length ?? 0;
        serverTotalPages = Math.max(1, res.total_pages ?? Math.ceil(serverTotal / pageSize));
      }
      (res.rows || []).forEach((row) => {
        if (!empMap[row.employee_id]) {
          empMap[row.employee_id] = { ...row, checkinsByDate: {} };
        }
        // Map day strings to YYYY-MM-DD
        Object.keys(row.checkins || {}).forEach((dayStr) => {
          const paddedDay = dayStr.padStart(2, '0');
          const fullDate = `${res.month_year}-${paddedDay}`;
          empMap[row.employee_id].checkinsByDate[fullDate] = row.checkins[dayStr];
        });
      });
    });

    const rows = Object.values(empMap).sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    return { rows, total: serverTotal, totalPages: serverTotalPages };
  };

  const { data: matrixResponse, isLoading, isError } = useQuery({
    queryKey: [
      "matrix-history",
      role,
      targetMonths.join(","),
      useServerPagination ? currentPage : "all",
      useServerPagination ? pageSize : 200,
      debouncedSearch,
    ],
    queryFn: fetchMatrix,
    enabled: targetMonths.length > 0,
    staleTime: 60 * 1000,
    placeholderData: (prev) => prev,
  });

  const matrixData = matrixResponse?.rows || [];

  const displayDays = useMemo(() => {
    if (!dateRange) return [];
    return getDaysArray(dateRange.start, dateRange.end);
  }, [dateRange]);

  const holidayNameByDate = useMemo(() => {
    const map = new Map();
    for (const d of displayDays) {
      const key = formatDateKey(d);
      if (isFixedHoliday(key)) {
        map.set(key, getFixedHolidayLabel(key) || "Public Holiday");
      }
    }
    for (const row of matrixData?.rows || []) {
      const byDate = row?.checkinsByDate || {};
      for (const [key, cell] of Object.entries(byDate)) {
        if (cell?.holiday_name) {
          map.set(key, cell.holiday_name);
        } else if (cell?.status === "holiday" && !map.has(key)) {
          map.set(key, "Public Holiday");
        }
      }
    }
    return map;
  }, [displayDays, matrixData]);

  // Options for selecting date column from dropdown
  const dateOptions = useMemo(() => {
    return displayDays.map((d) => {
      const key = formatDateKey(d);
      const label = d.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
      return { value: key, label };
    });
  }, [displayDays]);

  // Reset popovers and invalid date selections when dateRange changes
  useEffect(() => {
    setActivePopoverDateKey(null);
  }, [monthVal, weekVal, customStart, customEnd, viewMode]);

  // Handlers for sorting & filtering
  const handleTogglePopover = (dateKey) => {
    setActivePopoverDateKey((prev) => (prev === dateKey ? null : dateKey));
    setSelectedDateKey(dateKey);
  };

  const handleClosePopover = () => {
    setActivePopoverDateKey(null);
  };

  const handleApplySort = (newSort) => {
    setSortConfig(newSort);
    if (newSort.columnDateKey) {
      setSelectedDateKey(newSort.columnDateKey);
    }
  };

  const handleApplyFilter = (newFilter) => {
    setDateFilter(newFilter);
    if (newFilter.targetDateKey) {
      setSelectedDateKey(newFilter.targetDateKey);
    }
  };

  const handleResetColumn = (dateKey) => {
    if (sortConfig.columnDateKey === dateKey) {
      setSortConfig({ columnDateKey: null, direction: null });
    }
    if (dateFilter.targetDateKey === dateKey) {
      setDateFilter({
        targetDateKey: null,
        type: "all",
        consecutiveDays: 2,
        skipWeekends: true,
        lateThreshold: "11:00",
      });
    }
  };

  const handleResetAll = () => {
    setSearchQuery("");
    setSelectedDateKey(null);
    setDateFilter({
      targetDateKey: null,
      type: "all",
      consecutiveDays: 2,
      skipWeekends: true,
      lateThreshold: "11:00",
    });
    setSortConfig({ columnDateKey: null, direction: null });
    setActivePopoverDateKey(null);
  };

  const handleClearFilter = () => {
    setDateFilter({
      targetDateKey: null,
      type: "all",
      consecutiveDays: 2,
      skipWeekends: true,
      lateThreshold: "11:00",
    });
  };

  const handleClearSort = () => {
    setSortConfig({ columnDateKey: null, direction: null });
  };

  // High performance memoized search, filter, and sorting pipeline
  const processedRows = useMemo(() => {
    if (!matrixData || !Array.isArray(matrixData)) return [];

    let rows = matrixData;

    // 1. Search Query Filter
    if (searchQuery && searchQuery.trim()) {
      rows = rows.filter((row) => matchesSearch(row, searchQuery));
    }

    // 2. Date Column Status Filter
    if (dateFilter?.targetDateKey && dateFilter.type && dateFilter.type !== "all") {
      rows = rows.filter((row) =>
        matchesDateFilter(row, dateFilter.targetDateKey, dateFilter)
      );
    }

    // 3. Date Column Time Sorter (Ascending, Descending, or default A-Z)
    rows = sortMatrixRows(rows, sortConfig);

    return rows;
  }, [matrixData, searchQuery, dateFilter, sortConfig]);

  // Which column should receive active vertical highlight glow?
  const highlightedColumnKey =
    dateFilter?.targetDateKey || sortConfig?.columnDateKey || selectedDateKey;

  const totalRows = useServerPagination
    ? (matrixResponse?.total ?? processedRows.length)
    : processedRows.length;
  const totalPages = useServerPagination
    ? Math.max(1, matrixResponse?.totalPages ?? Math.ceil(totalRows / pageSize))
    : Math.max(1, Math.ceil(totalRows / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedRows = useMemo(
    () => (useServerPagination ? processedRows : processedRows.slice(startIdx, startIdx + pageSize)),
    [useServerPagination, processedRows, startIdx, pageSize]
  );

  // Reset to page 1 when filters, search, sort, timeframe, or pageSize change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, dateFilter, sortConfig, viewMode, monthVal, weekVal, customStart, customEnd, pageSize]);

  // Active filter state calculations
  const isSearchActive = Boolean(searchQuery && searchQuery.trim());
  const isFilterActive = Boolean(
    dateFilter?.type && dateFilter.type !== "all" && dateFilter.targetDateKey
  );
  const isSortActive = Boolean(sortConfig?.columnDateKey && sortConfig?.direction);
  const hasAnyActiveFilters = isSearchActive || isFilterActive || isSortActive;

  const activeDateObj = dateFilter?.targetDateKey
    ? new Date(`${dateFilter.targetDateKey}T00:00:00`)
    : selectedDateKey
    ? new Date(`${selectedDateKey}T00:00:00`)
    : null;

  const activeDateFormatted = activeDateObj && !isNaN(activeDateObj.getTime())
    ? activeDateObj.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
    : "";

  const handleExportExcel = async () => {
    if (isExporting || !processedRows.length || !displayDays.length) return;
    setIsExporting(true);
    try {
      const XLSX = await import("xlsx");
      const { data, cols } = buildHistoryMatrixExportRows(
        processedRows,
        displayDays,
        formatDisplayName
      );
      const ws = XLSX.utils.json_to_sheet(data);
      ws["!cols"] = cols;
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Check-ins Matrix");

      const rangeSuffix =
        viewMode === "month"
          ? monthVal
          : viewMode === "week"
          ? weekVal
          : `${customStart}_to_${customEnd}`;
      XLSX.writeFile(wb, `checkins_matrix_${rangeSuffix || formatDateKey(new Date())}.xlsx`);
      toast.success("Excel exported successfully");
    } catch (err) {
      toast.error(err?.message || "Failed to export Excel");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-3.5" onClick={handleClosePopover}>
      {/* Top Toolbar */}
      <Toolbar
        right={
          <>
            {hasAnyActiveFilters && (
              <button
                type="button"
                onClick={handleResetAll}
                className="inline-flex h-[37px] items-center gap-1.5 px-3 text-xs font-semibold text-rose-600 hover:text-rose-700 bg-white hover:bg-rose-50 rounded-control border border-rose-200 transition-colors cursor-pointer whitespace-nowrap"
                title="Reset search, column filters, and sorting"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
                <span>Reset</span>
              </button>
            )}

            <ExportButton
              variant="icon"
              size="md"
              onClick={handleExportExcel}
              isExporting={isExporting}
              disabled={isLoading || processedRows.length === 0 || displayDays.length === 0}
              title="Download visible check-in matrix as Excel (.xlsx)"
            />

            <Dropdown
              icon={Clock}
              value={viewMode}
              onChange={(v) => setViewMode(v)}
              placeholder="Timeframe"
              className="w-[128px]"
              options={[
                { value: "month", label: "Monthly" },
                { value: "week", label: "Weekly" },
                { value: "custom", label: "Custom Range" },
              ]}
            />

            {viewMode === "month" && (
              <div className="w-[175px]">
                <DatePicker
                  type="month"
                  value={monthVal}
                  onChange={(e) => setMonthVal(e.target.value)}
                  accentColor="indigo"
                />
              </div>
            )}

            {viewMode === "week" && (
              <div className="w-[175px]">
                <DatePicker
                  type="week"
                  value={weekVal}
                  onChange={(e) => setWeekVal(e.target.value)}
                  accentColor="indigo"
                />
              </div>
            )}

            {viewMode === "custom" && (
              <div className="w-[230px]">
                <DatePicker
                  type="range"
                  startDate={customStart}
                  endDate={customEnd}
                  onRangeChange={(range) => {
                    if (range.startDate) setCustomStart(range.startDate);
                    if (range.endDate) setCustomEnd(range.endDate);
                  }}
                  accentColor="indigo"
                />
              </div>
            )}

            {!isLoading && !isError && dateRange && (
              <Dropdown
                icon={SlidersHorizontal}
                value={selectedDateKey || ""}
                onChange={(val) => {
                  setSelectedDateKey(val || null);
                  if (val) {
                    setActivePopoverDateKey(val);
                  }
                }}
                placeholder="All dates"
                className="w-[138px]"
                options={[
                  { value: "", label: "All dates" },
                  ...dateOptions,
                ]}
                searchable={dateOptions.length > 7}
                searchPlaceholder="Find date"
              />
            )}
          </>
        }
      >
        <SearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search employees..."
          width="w-full sm:w-[250px]"
          clearable={true}
        />
      </Toolbar>

      {/* Active Filter Chips Bar */}
      {hasAnyActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-xs font-medium text-muted">Active:</span>

          {isSearchActive && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-ink font-medium border border-line">
              <span>Search: "{searchQuery}"</span>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="p-0.5 hover:bg-surface-head rounded-full text-muted hover:text-ink"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {isFilterActive && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 text-brand-dark font-medium border border-indigo-200">
              {dateFilter.type === "late" && (
                <>
                  <Clock className="w-3 h-3 text-amber-600" />
                  <span>Late Check-in ({activeDateFormatted})</span>
                </>
              )}
              {dateFilter.type === "no_checkin" && (
                <>
                  <AlertCircle className="w-3 h-3 text-rose-600" />
                  <span>No Check-in ({activeDateFormatted})</span>
                </>
              )}
              {dateFilter.type === "wfo" && (
                <>
                  <Building2 className="w-3 h-3 text-brand" />
                  <span>WFO ({activeDateFormatted})</span>
                </>
              )}
              {dateFilter.type === "wfh" && (
                <>
                  <Home className="w-3 h-3 text-violet-600" />
                  <span>WFH ({activeDateFormatted})</span>
                </>
              )}
              {dateFilter.type === "consecutive" && (
                <>
                  <AlertCircle className="w-3 h-3 text-rose-600" />
                  <span>
                    {dateFilter.consecutiveDays}d Consecutive Absent (up to {activeDateFormatted})
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={handleClearFilter}
                className="p-0.5 hover:bg-indigo-100 rounded-full text-brand hover:text-brand-dark"
                title="Remove filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {isSortActive && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-[#1558A8] font-medium border border-blue-200">
              {sortConfig.direction === "asc" ? (
                <ArrowUp className="w-3 h-3" />
              ) : (
                <ArrowDown className="w-3 h-3" />
              )}
              <span>
                Sorted: {sortConfig.direction === "asc" ? "Early to Late" : "Late to Early"}{" "}
                ({sortConfig.columnDateKey})
              </span>
              <button
                type="button"
                onClick={handleClearSort}
                className="p-0.5 hover:bg-blue-100 rounded-full"
                title="Reset sort to A-Z"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>
      )}

      {/* Matrix Grid Card */}
      <div className="bg-white rounded-2xl border border-line overflow-hidden">
        {isLoading ? (
          <div className="p-16 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-medium">Loading attendance matrix</span>
          </div>
        ) : isError ? (
          <div className="p-12 text-center text-rose-600 text-sm font-medium">
            Failed to load matrix data. Please try again.
          </div>
        ) : !dateRange ? (
          <div className="p-12 text-center text-slate-500 text-sm font-medium">
            Please select a valid date range.
          </div>
        ) : (
          <>
          {/* Status Legend */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 bg-white border-b border-line text-[12px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] border border-line bg-white inline-block" />
              <span>Office</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] border border-violet-200 bg-violet-50 text-[#5230B0] inline-grid place-items-center">
                <Home className="w-2.5 h-2.5" strokeWidth={2} />
              </span>
              <span>Home</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] border border-emerald-200 bg-emerald-100 inline-block" />
              <span>Leave approved</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] border border-amber-300 bg-amber-50 inline-block" />
              <span>Leave pending</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] bg-[#D12F49] inline-block" />
              <span>Missed check-in</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] border border-amber-300 bg-amber-100 text-[#6B4100] inline-grid place-items-center">
                <AlertCircle className="w-2.5 h-2.5" strokeWidth={2} />
              </span>
              <span>Checked in on leave</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] border border-indigo-200 bg-indigo-50 text-indigo-700 inline-grid place-items-center">
                <ArrowLeftRight className="w-2.5 h-2.5" strokeWidth={2} />
              </span>
              <span>Office on WFH request</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] border border-teal-200 bg-teal-100 inline-block" />
              <span>Holiday</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] border border-line bg-surface-head inline-block" />
              <span>Weekend</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap border-collapse">
              <thead className="bg-surface-head border-b border-line">
                <tr>
                  {/* Sticky Employee Column */}
                  <th className="sticky left-0 bg-surface-head z-20 px-4 py-2.5 text-[13px] font-semibold text-ink border-r border-line-soft">
                    Employee
                  </th>

                  {/* Interactive Date Column Headers */}
                  {displayDays.map((d) => {
                    const dateKey = formatDateKey(d);
                    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                    const holidayName = holidayNameByDate.get(dateKey) || null;
                    const isHoliday = Boolean(holidayName);
                    const isActiveColumn = highlightedColumnKey === dateKey;

                    return (
                      <MatrixColumnHeader
                        key={dateKey}
                        dateObj={d}
                        dateKey={dateKey}
                        isWeekend={isWeekend}
                        isHoliday={isHoliday}
                        holidayName={holidayName}
                        isActiveColumn={isActiveColumn}
                        currentSort={sortConfig}
                        currentFilter={dateFilter}
                        isPopoverOpen={activePopoverDateKey === dateKey}
                        onTogglePopover={handleTogglePopover}
                        onClosePopover={handleClosePopover}
                        onApplySort={handleApplySort}
                        onApplyFilter={handleApplyFilter}
                        onResetColumn={handleResetColumn}
                      />
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {paginatedRows.map((row) => {
                  const displayName = formatDisplayName(row.name);
                  return (
                  <tr key={row.employee_id} className="h-[46px] hover:bg-surface/80 transition-colors group">
                    {/* Sticky Employee Name & Avatar */}
                    <td className="sticky left-0 bg-white group-hover:bg-surface z-10 px-4 py-1.5 border-r border-line-soft">
                      <div className="flex items-center gap-2.5 min-w-0 max-w-[220px]" title={displayName}>
                        <UserAvatar src={row.avatar_url} name={row.name} size="w-7 h-7 text-[11px]" />
                        <span className="font-semibold text-ink text-[13px] truncate">
                          {displayName}
                        </span>
                      </div>
                    </td>

                    {/* Attendance Day Cells with Full Column Highlighting */}
                    {displayDays.map((d) => {
                      const dateKey = formatDateKey(d);
                      const cell = row.checkinsByDate[dateKey];
                      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                      const isHoliday = holidayNameByDate.has(dateKey);
                      const isHighlightedColumn = highlightedColumnKey === dateKey;

                      return (
                        <td
                          key={dateKey}
                          className={`px-1.5 py-1.5 text-center transition-colors ${
                            isHighlightedColumn
                              ? "bg-indigo-50/40 group-hover:bg-indigo-50/70 border-x border-x-indigo-200"
                              : isHoliday
                              ? "bg-teal-50/70"
                              : isWeekend
                              ? "bg-surface-head/70"
                              : ""
                          }`}
                        >
                          {cell && cell.status !== "holiday" ? (
                            <div
                              onMouseEnter={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setHoveredCell({
                                  cell,
                                  employeeName: displayName,
                                  dateKey,
                                  rect,
                                });
                              }}
                              onMouseLeave={() => setHoveredCell(null)}
                              className={`inline-flex items-center justify-center gap-1 px-2 py-0.5 rounded-md text-[12px] font-semibold tabular-nums cursor-default ${
                                cell.status === "checked_in_on_leave"
                                  ? "bg-amber-100 text-[#6B4100] border border-amber-300"
                                  : cell.status === "wfo_on_wfh_request"
                                  ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                  : cell.status === "leave_approved"
                                  ? "bg-emerald-100 text-emerald-800 border border-emerald-200 px-2.5"
                                  : cell.status === "leave_pending"
                                  ? "bg-amber-100 text-[#6B4100] border border-amber-200"
                                  : cell.status === "missed_checkin"
                                  ? "bg-[#D12F49] text-white px-2.5"
                                  : cell.status === "wfh_approved" || cell.status === "wfh_pending"
                                  ? "bg-violet-50/60 text-[#5230B0] border border-dashed border-violet-200"
                                  : cell.mode === "WFH"
                                  ? "bg-violet-50 text-[#5230B0] border border-violet-200"
                                  : "bg-surface text-ink border border-line"
                              }`}
                            >
                              {cell.status === "checked_in_on_leave" ? (
                                <>
                                  <AlertCircle className="w-3 h-3 shrink-0" strokeWidth={2} />
                                  <span>{cell.time}</span>
                                </>
                              ) : cell.status === "wfo_on_wfh_request" ? (
                                <>
                                  <ArrowLeftRight className="w-3 h-3 shrink-0" strokeWidth={2} />
                                  <span>{cell.time}</span>
                                </>
                              ) : cell.status === "leave_approved" ? (
                                <span>Leave</span>
                              ) : cell.status === "leave_pending" ? (
                                <span>Pending</span>
                              ) : cell.status === "missed_checkin" ? (
                                <span>Missed</span>
                              ) : cell.status === "wfh_approved" || cell.status === "wfh_pending" ? (
                                <>
                                  <Home className="w-3 h-3 shrink-0" strokeWidth={2} />
                                  <span>WFH</span>
                                </>
                              ) : cell.mode === "WFH" ? (
                                <>
                                  <Home className="w-3 h-3 shrink-0" strokeWidth={2} />
                                  <span>{cell.time}</span>
                                </>
                              ) : (
                                <span>{cell.time}</span>
                              )}
                            </div>
                          ) : cell?.status === "holiday" ? (
                            <span
                              onMouseEnter={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setHoveredCell({
                                  cell,
                                  employeeName: displayName,
                                  dateKey,
                                  rect,
                                });
                              }}
                              onMouseLeave={() => setHoveredCell(null)}
                              className={`text-xs select-none cursor-default ${
                                isHighlightedColumn ? "text-indigo-400 font-medium" : "text-teal-500/80"
                              }`}
                            >
                              -
                            </span>
                          ) : (
                            <span
                              className={
                                isHighlightedColumn
                                  ? "text-indigo-400 font-medium text-xs select-none"
                                  : isHoliday
                                  ? "text-teal-500/80 text-xs select-none"
                                  : "text-slate-300 text-xs select-none"
                              }
                            >
                              -
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  );
                })}

                {/* Empty State when no employees match filters */}
                {processedRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={displayDays.length + 1}
                      className="p-10 text-center text-slate-500"
                    >
                      <div className="flex flex-col items-center justify-center gap-2 max-w-sm mx-auto">
                        <div className="p-2.5 bg-slate-100 rounded-full text-slate-400">
                          <SearchX className="w-5 h-5" strokeWidth={1.5} />
                        </div>
                        <h4 className="font-medium text-slate-800 text-sm">
                          No employees match criteria
                        </h4>
                        <p className="text-xs text-slate-400">
                          Adjust your search or clear active column filters.
                        </p>
                        <button
                          type="button"
                          onClick={handleResetAll}
                          className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Reset filters</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          {totalRows > 0 && (
            <Pagination
              page={safePage}
              pageSize={pageSize}
              total={totalRows}
              onChange={setCurrentPage}
              rowsPerPage={[10, 20, 50]}
              onRowsPerPageChange={setPageSize}
              className="border-t border-line bg-white"
            />
          )}
          </>
        )}
      </div>

      {/* Floating Detailed Hover Tooltip */}
      {hoveredCell && (
        <div
          className="fixed z-50 pointer-events-none max-w-xs rounded-lg bg-white text-slate-800 border border-slate-200 px-3 py-2 shadow-lg text-xs space-y-1"
          style={{
            left: Math.min(window.innerWidth - 280, Math.max(12, hoveredCell.rect.left + hoveredCell.rect.width / 2 - 120)),
            top: hoveredCell.rect.top > 120 ? hoveredCell.rect.top - 8 : hoveredCell.rect.bottom + 8,
            transform: hoveredCell.rect.top > 120 ? "translateY(-100%)" : "none",
          }}
        >
          <div className="font-semibold text-slate-900 flex items-center justify-between gap-3">
            <span>{hoveredCell.employeeName}</span>
            <span className="text-[11px] text-slate-500 font-normal">{hoveredCell.dateKey}</span>
          </div>
          <p className="text-slate-700 leading-snug">
            {hoveredCell.cell.detail || (hoveredCell.cell.time ? `${hoveredCell.cell.mode} at ${hoveredCell.cell.time}` : "")}
          </p>
          {(hoveredCell.cell.leave_type_label || hoveredCell.cell.wfh_status || hoveredCell.cell.holiday_name) && (
            <div className="pt-1 border-t border-slate-100 text-[11px] text-slate-600 space-y-0.5">
              {hoveredCell.cell.leave_type_label && (
                <div>
                  Leave: <span className="font-medium text-slate-900">{hoveredCell.cell.leave_type_label}</span>{" "}
                  ({hoveredCell.cell.leave_status})
                  {hoveredCell.cell.is_half_day ? ` • ${hoveredCell.cell.half_day_slot || "Half-Day"}` : ""}
                </div>
              )}
              {hoveredCell.cell.leave_reason && (
                <div className="text-slate-500 truncate">Reason: {hoveredCell.cell.leave_reason}</div>
              )}
              {hoveredCell.cell.wfh_status && (
                <div>
                  WFH Request: <span className="font-medium text-slate-900 capitalize">{hoveredCell.cell.wfh_status}</span>
                </div>
              )}
              {hoveredCell.cell.wfh_reason && (
                <div className="text-slate-500 truncate">Reason: {hoveredCell.cell.wfh_reason}</div>
              )}
              {hoveredCell.cell.holiday_name && (
                <div>
                  Holiday: <span className="font-medium text-slate-900">{hoveredCell.cell.holiday_name}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default HistoryMatrix;
