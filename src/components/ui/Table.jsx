import React, { useRef } from "react";
import { Edit, Trash2 } from "lucide-react";
import Pagination from "./Pagination";

const shimmer =
  "bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 bg-[length:200%_100%] animate-shimmer";

export const Table = ({
  columns,
  data,
  currentPage = 1,
  pageSize = 10,
  onPageChange,
  totalItems = null, // when set, pagination is server-side: `data` is the current page only
  onEdit,
  onDelete,
  loading = false,
  skeletonRows = 5,
  emptyState,
  variant = "default", // 'default' | 'compact' | 'striped' | 'borderless' | 'v1'
  onRowClick,
  rowClassName, // (row, index) => string — for conditional row styles
  className = "",
  title, // optional card-header title (v1)
  count, // optional count badge shown next to the title
  headerAction, // optional node rendered on the right of the header
  // NEW
  expandedRowId,
  getRowId = (row) => row.id,
  renderExpandedRow,
  tableLayout = "fixed", // "fixed" or "auto"
  showFillerRows = false, // maintain consistent table height with empty filler rows
  scrollToTopOnPageChange = false, // scroll container to top when page changes
  cellPadding, // optional custom cell padding override
  rowHeight, // optional custom row height override
  minWidth, // e.g. 1100: below this width the table scrolls sideways inside its card
  rowsPerPage, // e.g. [10, 20, 50]: shows the rows-per-page choice in the footer
  onRowsPerPageChange,
  footer, // optional node rendered under the rows, above the pagination
}) => {
  const serverSide = totalItems != null;
  const itemCount = serverSide ? totalItems : data?.length || 0;
  const totalPages = Math.ceil(itemCount / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  // Server-side: `data` already holds only the current page, so render it as-is.
  const paginatedData = serverSide
    ? data || []
    : data?.slice(startIndex, startIndex + pageSize) || [];

  const isCompact = variant === "compact";
  const isStriped = variant === "striped";
  const isBorderless = variant === "borderless";
  const isV1 = variant === "v1"; // compact card table w/ header (dashboard)
  const isDashboard = variant === "dashboard" || isV1;

  // One look for every variant: tinted 13px header, 15px rows, hairline dividers.
  // "dashboard" and "compact" only tighten the row height.
  const effectiveCellPad = cellPadding || "px-3 py-[7px]";
  const effectiveRowHeight =
    rowHeight || (isDashboard ? "h-[44px]" : isCompact ? "h-[52px]" : "h-[50px]");
  const cellText = "text-[12.5px] text-ink";

  const context = { onEdit, onDelete };

  const containerRef = useRef(null);


  const scrollToTop = () => {
    if (!scrollToTopOnPageChange) return;
    const scrollTarget = containerRef.current?.closest("main") || window;
    if (scrollTarget && typeof scrollTarget.scrollTo === "function") {
      scrollTarget.scrollTo({ top: 0, behavior: "smooth" });
    } else if (containerRef.current?.scrollIntoView) {
      containerRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handlePageChange = (newPage) => {
    if (newPage === currentPage) return;
    onPageChange?.(newPage);
    if (scrollToTopOnPageChange) {
      scrollToTop();
    }
  };

  const hasHeader = Boolean(title || headerAction);
  const outerClass = isBorderless
    ? `${className}`
    : `bg-white rounded-2xl border border-line ${isDashboard ? "flex flex-col justify-between" : ""} ${className}`;

  return (
    <div ref={containerRef} className={outerClass}>
      {(title || headerAction) && (
        <div className={`flex flex-wrap items-center justify-between gap-3 ${
          isDashboard ? "px-4 py-[13px] sm:px-[20px] shrink-0" : "px-4 py-[13px] sm:px-[20px]"
        }`}>
          <div className="flex min-w-0 items-center gap-2">
            {typeof title === "string" ? (
              <h3 className="truncate text-[14px] font-semibold text-ink">{title}</h3>
            ) : (
              title
            )}
            {count != null && (
              <span className="shrink-0 rounded-xl border border-line bg-white px-[7px] py-px text-[11px] font-semibold text-ink">
                {count}
              </span>
            )}
            {!title && headerAction && (
              <div className="flex-1 flex items-center justify-end">{headerAction}</div>
            )}
          </div>
          {title && headerAction && <div className="shrink-0 flex items-center whitespace-nowrap">{headerAction}</div>}
        </div>
      )}
      <div className={`${minWidth ? "overflow-x-auto" : "overflow-visible"} ${hasHeader ? "" : "rounded-t-2xl"} ${isDashboard ? "flex-1" : ""}`}>
        <table
          className={`w-full border-separate border-spacing-0 ${tableLayout === "auto" ? "table-auto" : "table-fixed"}`}
          style={minWidth ? { minWidth } : undefined}
        >
          <thead
            className="bg-surface-head"
          >
            <tr className={isDashboard ? "h-[30px]" : "h-[38px]"}>
              {columns.map((col, cIdx) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`bg-surface-head px-3 ${isDashboard ? "py-1" : "py-[7px]"} text-[11px] font-semibold text-ink whitespace-nowrap ${
                    hasHeader ? "border-y border-t-line border-b-line-soft" : "border-b border-line-soft"
                  } ${cIdx === 0 ? `pl-[20px] ${hasHeader ? "" : "rounded-tl-[12px]"}` : ""} ${
                    cIdx === columns.length - 1 ? `pr-[20px] ${hasHeader ? "" : "rounded-tr-[12px]"}` : ""
                  } ${col.align === "center"
                    ? "text-center"
                    : col.align === "right"
                      ? "text-right"
                      : "text-left"
                  } ${col.width ? (col.width.startsWith("w-") ? col.width : `w-${col.width}`) : ""} ${col.sticky === "right" ? `sticky ${col.stickyOffset || "right-0"} z-[1]` : ""}`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {loading ? (
              Array.from({ length: skeletonRows || pageSize }).map((_, i) => (
                <tr key={i} className={`bg-white ${effectiveRowHeight}`}>
                  {columns.map((col, cIdx) => (
                    <td
                      key={col.key}
                      className={`${effectiveCellPad} border-b border-line-soft ${cIdx === 0 ? "pl-[20px]" : ""} ${cIdx === columns.length - 1 ? "pr-[20px]" : ""}`}
                    >
                      {col.key === "name" || col.key === "employee" || col.key === "user" || col.key === "actor" ? (
                        <div className="flex items-center gap-3">
                          <div className={`w-[35px] h-[35px] rounded-full flex-shrink-0 ${shimmer}`} />
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className={`h-3.5 w-28 rounded ${shimmer}`} />
                            <div className={`h-2.5 w-36 rounded ${shimmer}`} />
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`h-4 rounded ${shimmer} ${col.align === "center"
                            ? "mx-auto w-2/3"
                            : col.align === "right"
                              ? "ml-auto w-1/2"
                              : "w-3/4"
                            }`}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))
            ) : paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className={isDashboard ? "px-4 py-8 text-center" : "px-5 py-16 text-center"}>
                  {React.isValidElement(emptyState) ? (
                    emptyState
                  ) : (
                    <div className="text-muted">
                      <p className="mb-0.5 text-[13px] font-semibold text-ink">
                        {emptyState?.title || "No data found"}
                      </p>
                      <p className="text-[12.5px]">
                        {emptyState?.description ||
                          "Try adjusting your search query"}
                      </p>
                    </div>
                  )}
                </td>
              </tr>
            ) : (
              <>
                {paginatedData.map((row, idx) => {
                  const rowBg =
                    isStriped && idx % 2 !== 0 ? "bg-page " : "bg-white ";
                  const extraClass = rowClassName ? rowClassName(row, idx) : "";
                  const hasPagination = (totalPages > 1 || (serverSide && loading)) && Boolean(onPageChange);
                  const isLast = !hasPagination && !showFillerRows && idx === paginatedData.length - 1;
                  return (
                    <React.Fragment key={getRowId(row) ?? idx}>
                      <tr
                        onClick={
                          onRowClick ? () => onRowClick(row, idx) : undefined
                        }
                        className={`${rowBg} ${effectiveRowHeight} hover:bg-[#FAFAFE] transition-colors ${onRowClick ? "cursor-pointer group" : ""
                          } ${extraClass}`}
                      >
                        {columns.map((col, cIdx) => (
                          <td
                            key={col.key}
                            className={`${effectiveCellPad} ${cellText} align-middle whitespace-nowrap ${
                              !isLast && !isBorderless ? "border-b border-line-soft" : ""
                            } ${cIdx === 0 ? "pl-[20px]" : ""} ${cIdx === columns.length - 1 ? "pr-[20px]" : ""} ${isLast && cIdx === 0
                              ? "rounded-bl-[12px]"
                              : isLast && cIdx === columns.length - 1
                                ? "rounded-br-[12px]"
                                : ""
                              } ${col.align === "center"
                                ? "text-center"
                                : col.align === "right"
                                  ? "text-right"
                                  : "text-left"
                              } ${col.sticky === "right"
                                ? `sticky ${col.stickyOffset || "right-0"} ${rowBg} ${col.stickyShadow ?? "shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.1)]"}`
                                : ""
                              }`}
                          >
                            {col.render
                              ? col.render(row[col.key], row, context)
                              : (row[col.key] ?? "—")}
                          </td>
                        ))}
                      </tr>
                      {renderExpandedRow && expandedRowId === getRowId(row) && (
                        <tr>
                          <td colSpan={columns.length} className="p-0">
                            {renderExpandedRow(row)}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {/* Filler rows to maintain a consistent table height across all pages */}
                {showFillerRows && paginatedData.length > 0 && paginatedData.length < pageSize && (
                  Array.from({ length: pageSize - paginatedData.length }).map((_, fIdx) => (
                    <tr key={`filler-${fIdx}`} className={effectiveRowHeight}>
                      {columns.map((col) => (
                        <td key={col.key} className={`${effectiveCellPad} ${cellText} align-middle whitespace-nowrap text-transparent pointer-events-none select-none`}>
                          &nbsp;
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </>
            )}
          </tbody>
        </table>
      </div>

      {footer}

      {(totalPages > 1 || (serverSide && loading) || rowsPerPage) && onPageChange && (
        <Pagination
          page={currentPage}
          pageSize={pageSize}
          total={itemCount}
          onChange={handlePageChange}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={onRowsPerPageChange}
        />
      )}
    </div>
  );
};

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

export const formatDateDeterministic = (v) => {
  if (!v) return "—";
  const datePart = String(v).split(/[T\s]/)[0];
  const parts = datePart.split("-");
  if (parts.length === 3) {
    const year = parts[0];
    const monthIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (!isNaN(day) && monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
    }
  }
  try {
    const d = new Date(v);
    if (isNaN(d.getTime())) return v;
    const day = d.getUTCDate();
    const monthIdx = d.getUTCMonth();
    const year = d.getUTCFullYear();
    if (monthIdx >= 0 && monthIdx < 12) {
      return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
    }
    return v;
  } catch {
    return v;
  }
};

export const ColumnTemplates = {
  // Name + avatar initial + optional subtitle row
  avatarInfo: (key, label, subtitleKey, opts = {}) => ({
    key,
    label,
    render: (value, row) => (
      <div className="flex items-center gap-3">
        <div
          className={`w-[37px] h-[37px] rounded-[8px] flex items-center justify-center flex-shrink-0 text-[12.5px] font-bold ${opts.avatarClass || "border border-brand-line bg-brand-soft text-brand-dark"}`}
        >
          {String(value || "?")[0].toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-ink truncate">{value}</div>
          {subtitleKey && (
            <div className="text-[11.5px] text-muted truncate">
              {row[subtitleKey]}
            </div>
          )}
        </div>
      </div>
    ),
  }),

  // Dot + label status pill
  status: (key, label, colorMap = {}) => ({
    key,
    label,
    align: "center",
    render: (value) => {
      const colors = {
        active: { dot: "bg-emerald-500", text: "text-emerald-600" },
        pending: { dot: "bg-amber-500", text: "text-amber-600" },
        inactive: { dot: "bg-slate-400", text: "text-slate-500" },
        completed: { dot: "bg-blue-500", text: "text-blue-600" },
        archived: { dot: "bg-slate-300", text: "text-slate-400" },
        rejected: { dot: "bg-red-400", text: "text-red-600" },
        approved: { dot: "bg-emerald-500", text: "text-emerald-600" },
        ...colorMap,
      };
      const color = colors[value?.toLowerCase()] || colors.inactive;
      return (
        <div className="flex items-center justify-center gap-2">
          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${color.dot}`} />
          <span className={`text-[12.5px] font-semibold ${color.text} capitalize`}>
            {value || "—"}
          </span>
        </div>
      );
    },
  }),

  // Pill badge (employee type, priority, etc.)
  badge: (key, label, colorMap = {}) => ({
    key,
    label,
    render: (value) => {
      const colors = {
        "Full-time": "bg-emerald-50 text-emerald-700 border-emerald-200",
        "Part-time": "bg-blue-50 text-blue-700 border-blue-200",
        Intern: "bg-amber-50 text-amber-700 border-amber-200",
        Contractor: "bg-slate-100 text-slate-700 border-slate-200",
        ...colorMap,
      };
      const colorClass =
        colors[value] || "bg-slate-100 text-slate-700 border-slate-200";
      return value ? (
        <span
          className={`inline-flex px-[9px] py-[3px] rounded-full text-[11.5px] font-semibold border ${colorClass}`}
        >
          {value}
        </span>
      ) : (
        <span className="text-slate-400">—</span>
      );
    },
  }),

  // Plain text column
  text: (key, label, align = "left") => ({
    key,
    label,
    align,
  }),

  // Right-aligned numeric value with optional formatter
  number: (key, label, fmt = (v) => v) => ({
    key,
    label,
    align: "right",
    render: (value) => (
      <span className="tabular-nums text-slate-700">{fmt(value) ?? "—"}</span>
    ),
  }),

  // Date with optional format function
  date: (key, label, fmt = (v) => formatDateDeterministic(v)) => ({
    key,
    label,
    render: (value) => (
      <span className="text-slate-600 tabular-nums">{fmt(value)}</span>
    ),
  }),

  // Array of string tags as chips
  tags: (key, label) => ({
    key,
    label,
    render: (value) => {
      const items = Array.isArray(value) ? value : [];
      if (items.length === 0) return <span className="text-slate-400">—</span>;
      return (
        <div className="flex flex-wrap gap-1">
          {items.map((tag, i) => (
            <span
              key={i}
              className="inline-flex px-[9px] py-[3px] rounded-md text-[11.5px] bg-surface-sunken text-ink border border-line"
            >
              {tag}
            </span>
          ))}
        </div>
      );
    },
  }),

  // Currency value (right-aligned, formatted)
  currency: (key, label, symbol = "₹") => ({
    key,
    label,
    align: "right",
    render: (value) => (
      <span className="font-medium text-slate-800 tabular-nums">
        {symbol}
        {Number(value || 0).toLocaleString("en-IN")}
      </span>
    ),
  }),

  // Edit + Delete action buttons — uses onEdit/onDelete from Table props via context
  actions: (opts = {}) => ({
    key: opts.key || "_actions",
    label: opts.label || "Actions",
    align: "right",
    sticky: opts.sticky,
    stickyOffset: opts.stickyOffset,
    render: (_, row, ctx) => (
      <div className="flex items-center justify-end gap-2">
        {ctx?.onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              ctx.onEdit(row);
            }}
            className="grid h-10 w-10 place-items-center rounded-control border border-line bg-white text-brand transition-colors hover:bg-indigo-50"
            title="Edit"
          >
            <Edit className="w-[14px] h-[14px]" />
          </button>
        )}
        {ctx?.onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              ctx.onDelete(row);
            }}
            className="grid h-10 w-10 place-items-center rounded-control border border-rose-200 bg-rose-50 text-[#A3142D] transition-colors hover:bg-[#F9D9DE]"
            title="Delete"
          >
            <Trash2 className="w-[14px] h-[14px]" />
          </button>
        )}
        {opts.extra && opts.extra(row, ctx)}
      </div>
    ),
  }),
};

export default Table;
