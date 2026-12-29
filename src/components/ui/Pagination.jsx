/* eslint-disable react/prop-types */
import { ChevronLeft, ChevronRight } from "lucide-react";

const step =
  "inline-flex h-8 min-w-8 items-center justify-center gap-[6px] rounded-control-sm border border-line bg-white px-[11px] text-[13px] font-medium text-ink transition-colors hover:bg-surface-head disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:text-[#6B7290]";

const pageList = (current, total) =>
  Array.from({ length: total }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === total || Math.abs(p - current) <= 1)
    .reduce((acc, p, i, arr) => {
      if (i > 0 && p - arr[i - 1] > 1) acc.push(`gap-${p}`);
      acc.push(p);
      return acc;
    }, []);

/** Previous, numbered pages, Next. Renders the buttons only. */
export function PageButtons({ page, totalPages, onChange, disabled = false }) {
  const last = Math.max(1, totalPages);
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center gap-[5px]">
      <button type="button" className={step} disabled={disabled || page <= 1} onClick={() => onChange(Math.max(1, page - 1))}>
        <ChevronLeft className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
        Previous
      </button>
      {pageList(page, last).map((p) =>
        typeof p === "string" ? (
          <span key={p} className="w-[18px] text-center text-muted">
            ...
          </span>
        ) : (
          <button
            key={p}
            type="button"
            aria-label={`Page ${p}`}
            aria-current={p === page ? "page" : undefined}
            disabled={disabled}
            onClick={() => onChange(p)}
            className={`h-8 min-w-8 rounded-control-sm border px-1.5 text-[13px] transition-colors ${
              p === page
                ? "border-brand bg-brand font-semibold text-white"
                : "border-line bg-white font-medium text-ink hover:bg-surface-head"
            }`}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className={step} disabled={disabled || page >= last} onClick={() => onChange(Math.min(last, page + 1))}>
        Next
        <ChevronRight className="h-[14px] w-[14px]" strokeWidth={2} aria-hidden="true" />
      </button>
    </nav>
  );
}

/**
 * Table footer: "Showing 1-10 of 371" and the page buttons. `rowsPerPage` with
 * `onRowsPerPageChange` adds the 10 / 20 / 50 choice.
 */
export default function Pagination({
  page = 1,
  pageSize = 10,
  total = 0,
  onChange,
  rowsPerPage,
  onRowsPerPageChange,
  disabled = false,
  className = "",
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 px-[13px] py-[11px] sm:px-[20px] ${className}`}>
      <div className="flex flex-wrap items-center gap-x-[14px] gap-y-1.5 text-[13px] text-muted">
        <span>
          Showing {from === to ? to : `${from.toLocaleString("en-US")}-${to.toLocaleString("en-US")}`} of {total.toLocaleString("en-US")}
        </span>
        {rowsPerPage && onRowsPerPageChange && (
          <span className="flex items-center gap-1">
            <span className="mr-[5px]">Rows</span>
            {rowsPerPage.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={n === pageSize}
                onClick={() => onRowsPerPageChange(n)}
                className={`h-[29px] min-w-8 rounded-control-sm px-1.5 text-[13px] transition-colors ${
                  n === pageSize ? "bg-brand font-semibold text-white" : "text-ink hover:bg-surface-head"
                }`}
              >
                {n}
              </button>
            ))}
          </span>
        )}
      </div>
      {onChange && <PageButtons page={page} totalPages={totalPages} onChange={onChange} disabled={disabled} />}
    </div>
  );
}
