import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

// Page numbers to show: first, last, and a window around the current page.
function getPageItems(page, totalPages) {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = Array.from(pages)
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);
  const items = [];
  sorted.forEach((value, index) => {
    if (index && value - sorted[index - 1] > 1) items.push(`gap-${value}`);
    items.push(value);
  });
  return items;
}

/**
 * Footer for client-side paginated tables: rows-per-page selector, range text
 * and page buttons.
 */
function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange }) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);

  const buttonBase =
    "inline-flex h-9 min-w-[2.25rem] items-center justify-center rounded-xl border px-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="flex flex-col gap-3 border-t border-white/10 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="flex flex-wrap items-center gap-3 text-sm text-[color:var(--text-soft)]">
        <label className="flex items-center gap-2">
          Rows per page
          <select
            className="app-input !min-h-[2.25rem] !w-auto !py-0 !pr-8 text-sm"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <span>
          Showing <span className="font-semibold text-[color:var(--text-strong)]">{from}–{to}</span> of{" "}
          <span className="font-semibold text-[color:var(--text-strong)]">{total}</span>
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className={`${buttonBase} border-white/10 bg-white/[0.04] text-[color:var(--text-soft)] hover:bg-white/10`}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {getPageItems(page, totalPages).map((item) =>
          typeof item === "string" ? (
            <span key={item} className="px-1 text-[color:var(--text-soft)]">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className={`${buttonBase} ${
                item === page
                  ? "border-[color:var(--accent)] bg-[color:var(--accent)] text-[color:var(--accent-contrast)]"
                  : "border-white/10 bg-white/[0.04] text-[color:var(--text-soft)] hover:bg-white/10"
              }`}
              aria-current={item === page ? "page" : undefined}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          className={`${buttonBase} border-white/10 bg-white/[0.04] text-[color:var(--text-soft)] hover:bg-white/10`}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default Pagination;
