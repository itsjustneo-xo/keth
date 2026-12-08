"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Inbox,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

export interface TableColumn {
  key: string;
  label: string | React.ReactNode;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  sticky?: "left" | "right";
  width?: string;
  render?: (value: unknown, row: Record<string, unknown>) => React.ReactNode;
}

interface DataTableProps {
  columns: TableColumn[];
  rows: Record<string, unknown>[];
  currentPage: number;
  pageSize: number;
  totalRecords: number;
  sortColumn?: string;
  sortOrder?: "asc" | "desc";
  onSort?: (column: string) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  hidePagination?: boolean;
  dense?: boolean;
  /** Optional extras (all backwards compatible) */
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  loading?: boolean;
  maxHeight?: string | number;
  emptyMessage?: string;
  onRowClick?: (row: Record<string, unknown>, index: number) => void;
  rowKey?: (row: Record<string, unknown>, index: number) => string | number;
}

const PAGE_SIZES = [5, 10, 20];

function nestedValue(row: Record<string, unknown>, key: string): unknown {
  return key.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object" && part in acc) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, row);
}

function getStickyLeft(columns: TableColumn[], currentIndex: number): string {
  let offset = 0;

  for (let i = 0; i < currentIndex; i++) {
    if (columns[i].sticky === "left") {
      offset += parseInt(columns[i].width || "150", 10);
    }
  }

  return `${offset}px`;
}

function getStickyRight(columns: TableColumn[], currentIndex: number): string {
  let offset = 0;

  for (let i = columns.length - 1; i > currentIndex; i--) {
    if (columns[i].sticky === "right") {
      offset += parseInt(columns[i].width || "150", 10);
    }
  }

  return `${offset}px`;
}

/** Builds a compact page list like: 1 … 4 5 6 … 20 */
function getPageItems(current: number, total: number): (number | "gap")[] {
  const set = new Set<number>([1, total, current, current - 1, current + 1]);
  const pages = [...set]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

const alignText = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const;
const alignFlex = {
  left: "justify-start",
  center: "justify-center",
  right: "justify-end",
} as const;

const SKELETON_WIDTHS = ["w-24", "w-32", "w-16", "w-28", "w-20", "w-36"];

export default function DataTable({
  columns,
  rows,
  currentPage,
  pageSize,
  totalRecords,
  sortColumn,
  sortOrder,
  onSort,
  onPageChange,
  onPageSizeChange,
  hidePagination = false,
  dense = false,
  title,
  description,
  actions,
  loading = false,
  maxHeight,
  emptyMessage = "No records found",
  onRowClick,
  rowKey,
}: DataTableProps) {
  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(totalRecords / Math.max(1, pageSize))),
    [totalRecords, pageSize],
  );
  const [goToPage, setGoToPage] = useState(String(currentPage));

  useEffect(() => {
    setGoToPage(String(currentPage));
  }, [currentPage]);

  function handleGoToPage() {
    const parsed = Number(goToPage);
    if (!Number.isFinite(parsed)) {
      setGoToPage(String(currentPage));
      return;
    }
    const target = Math.min(totalPages, Math.max(1, Math.floor(parsed)));
    setGoToPage(String(target));
    if (target !== currentPage) onPageChange(target);
  }

  const isAll =
    totalRecords > 0 &&
    pageSize === totalRecords &&
    !PAGE_SIZES.includes(pageSize);
  const extraSize = !isAll && !PAGE_SIZES.includes(pageSize) ? pageSize : null;
  const sizeOptions = extraSize
    ? [...PAGE_SIZES, extraSize].sort((a, b) => a - b)
    : PAGE_SIZES;

  const from = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, totalRecords);
  const progress =
    totalRecords === 0 ? 0 : Math.round((to / totalRecords) * 100);

  const cellY = dense ? "py-1.5" : "py-2.5";
  const pageItems = getPageItems(currentPage, totalPages);
  const hasToolbar = Boolean(title || description || actions);
  const showSkeleton = loading && rows.length === 0;

  // Vertical scrolling only exists when a maxHeight is set. Otherwise the
  // container only scrolls sideways and never shows a vertical scrollbar.
  const scrollClass = maxHeight
    ? "overflow-auto"
    : "overflow-x-auto overflow-y-hidden";
  // Sticky header only matters inside a height-limited scroll area.
  const stickyClass = maxHeight ? "sticky top-0 z-20" : "";

  const navBtn =
    "inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition " +
    "hover:bg-[#0b286e]/10 hover:text-[#0b286e] active:scale-95 " +
    "disabled:pointer-events-none disabled:opacity-30 " +
    "dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(11,40,110,0.04),0_16px_40px_-16px_rgba(11,40,110,0.22)] dark:border-white/[0.07] dark:bg-slate-900 dark:shadow-[0_16px_48px_-16px_rgba(0,0,0,0.7)]">
      <style>{`
        @keyframes dt-in{from{opacity:0}to{opacity:1}}
        @keyframes dt-bar{0%{transform:translateX(-120%)}100%{transform:translateX(320%)}}
        @keyframes dt-shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
        .dt-row{animation:dt-in .3s ease-out both}
        .dt-bar{animation:dt-bar 1.1s ease-in-out infinite}
        .dt-skel{background-size:200% 100%;animation:dt-shimmer 1.4s linear infinite;
          background-image:linear-gradient(90deg,rgba(148,163,184,.18) 25%,rgba(148,163,184,.38) 50%,rgba(148,163,184,.18) 75%)}
        @media (prefers-reduced-motion:reduce){.dt-row,.dt-bar,.dt-skel{animation:none}}
      `}</style>

      {/* Loading bar */}
      {loading && (
        <div className="absolute inset-x-0 top-0 z-30 h-[3px] overflow-hidden bg-blue-500/10">
          <div className="dt-bar h-full w-1/3 rounded-full bg-gradient-to-r from-transparent via-sky-400 to-blue-500" />
        </div>
      )}

      {/* Optional title bar */}
      {hasToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-white to-slate-50/60 px-4 py-3 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900/60">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {title && (
                <h3 className="truncate text-sm font-semibold tracking-tight text-[#0b286e] dark:text-white">
                  {title}
                </h3>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0b286e]/[0.07] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#0b286e] ring-1 ring-inset ring-[#0b286e]/10 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/20">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                {totalRecords.toLocaleString()} records
              </span>
            </div>
            {description && (
              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                {description}
              </p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}

      <div
        style={maxHeight ? { maxHeight } : undefined}
        className={scrollClass}
      >
        <table className="w-full border-separate border-spacing-0">
          <thead>
            <tr>
              {columns.map((column, index) => {
                const align = column.align || "left";
                const active = sortColumn === column.key;
                const ariaSort = !column.sortable
                  ? undefined
                  : active
                    ? sortOrder === "asc"
                      ? "ascending"
                      : "descending"
                    : "none";
                const stickyHeaderClasses = [];
                if (column.sticky === "left") {
                  stickyHeaderClasses.push(
                    "sticky z-30 left-0",
                    active
                      ? "bg-gradient-to-b from-[#1340a8] to-[#0f3490]"
                      : "bg-gradient-to-b from-[#0e3189] to-[#0b286e]",
                    "shadow-[2px_0_0_rgba(255,255,255,0.08)]",
                  );
                }
                if (column.sticky === "right") {
                  stickyHeaderClasses.push(
                    "sticky z-30 right-0",
                    active
                      ? "bg-gradient-to-b from-[#1340a8] to-[#0f3490]"
                      : "bg-gradient-to-b from-[#0e3189] to-[#0b286e]",
                    "shadow-[-2px_0_0_rgba(255,255,255,0.08)]",
                  );
                }
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={ariaSort}
                    style={{
                      ...(column.width ? { width: column.width } : {}),
                    }}
                    className={`${stickyClass} ${stickyHeaderClasses.join(" ")} px-3.5 py-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-blue-100/80 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),inset_0_-2px_0_0_rgba(56,189,248,0.45)] transition-colors ${alignText[align]} ${
                      active
                        ? "bg-gradient-to-b from-[#1340a8] to-[#0f3490] dark:from-[#0a1b5c] dark:to-[#06123f]"
                        : "bg-gradient-to-b from-[#0e3189] to-[#0b286e] dark:from-[#050f38] dark:to-[#01061c]"
                    }`}
                  >
                    {column.sortable ? (
                      <button
                        type="button"
                        onClick={() => onSort?.(column.key)}
                        className={`group/sort flex w-full items-center gap-1.5 whitespace-nowrap uppercase tracking-[0.08em] transition hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-sky-300 ${alignFlex[align]} ${
                          active ? "text-white" : ""
                        }`}
                      >
                        {column.label}
                        <span
                          className={`inline-flex h-4 w-4 items-center justify-center rounded-md transition ${
                            active
                              ? "bg-sky-400/25 text-sky-200"
                              : "text-blue-200/40 group-hover/sort:text-blue-100"
                          }`}
                        >
                          {!active && <ArrowUpDown className="h-3 w-3" />}
                          {active && sortOrder === "asc" && (
                            <ArrowUp className="h-3 w-3" />
                          )}
                          {active && sortOrder === "desc" && (
                            <ArrowDown className="h-3 w-3" />
                          )}
                        </span>
                      </button>
                    ) : (
                      <span
                        className={`flex w-full items-center gap-1.5 whitespace-nowrap ${alignFlex[align]}`}
                      >
                        {column.label}
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody
            key={`${currentPage}-${pageSize}-${sortColumn ?? ""}-${sortOrder ?? ""}`}
            className={`[&>tr:last-child>td]:border-b-0 ${loading && rows.length > 0 ? "opacity-50 transition-opacity" : "transition-opacity"}`}
          >
            {/* Skeleton */}
            {showSkeleton &&
              Array.from({ length: Math.min(Math.max(pageSize, 3), 8) }).map(
                (_, r) => (
                  <tr key={`sk-${r}`}>
                    {columns.map((column, c) => (
                      <td
                        key={column.key}
                        className={`border-b border-slate-100 px-3.5 ${cellY} dark:border-slate-800/70`}
                      >
                        <div
                          className={`dt-skel h-3 rounded-full ${SKELETON_WIDTHS[(r + c) % SKELETON_WIDTHS.length]} ${
                            column.align === "right"
                              ? "ml-auto"
                              : column.align === "center"
                                ? "mx-auto"
                                : ""
                          }`}
                        />
                      </td>
                    ))}
                  </tr>
                ),
              )}

            {/* Empty */}
            {!showSkeleton && rows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-10">
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0b286e]/10 to-sky-400/10 text-[#0b286e] ring-1 ring-inset ring-[#0b286e]/10 dark:text-sky-300 dark:ring-sky-400/20">
                      <Inbox className="h-5 w-5" strokeWidth={1.6} />
                    </div>
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {emptyMessage}
                    </span>
                  </div>
                </td>
              </tr>
            )}

            {/* Rows */}
            {rows.map((row, index) => (
              <tr
                key={rowKey ? rowKey(row, index) : index}
                onClick={onRowClick ? () => onRowClick(row, index) : undefined}
                style={{ animationDelay: `${Math.min(index, 14) * 20}ms` }}
                className={`dt-row group z-20 transition-colors even:bg-slate-50/70 hover:bg-blue-50 dark:even:bg-slate-800 dark:hover:bg-sky-400/[0.08] ${
                  onRowClick ? "cursor-pointer" : ""
                }`}
              >
                {columns.map((column, colIndex) => {
                  const value = nestedValue(row, column.key);
                  const align = column.align || "left";
                  const sorted = sortColumn === column.key;
                  const stickyClasses = [];
                  if (column.sticky === "left") {
                    stickyClasses.push(
                      "sticky z-10 left-0",
                      "bg-white dark:bg-slate-900",
                      "shadow-[2px_0_0_rgba(226,232,240,0.9)]",
                      "dark:shadow-[2px_0_0_rgba(30,41,59,1)]",
                    );
                  }
                  if (column.sticky === "right") {
                    stickyClasses.push(
                      "sticky z-10 right-0",
                      "bg-white dark:bg-slate-900",
                      "shadow-[-2px_0_0_rgba(226,232,240,0.9)]",
                      "dark:shadow-[-2px_0_0_rgba(30,41,59,1)]",
                    );
                  }
                  if (column.sticky === "left" || column.sticky === "right") {
                    stickyClasses.push(
                      "bg-white",
                      "dark:bg-slate-900",
                      "group-even:bg-slate-50",
                      "dark:group-even:bg-slate-800",
                    );
                  }
                  return (
                    <td
                      key={`${index}-${column.key}`}
                      className={`border-b border-slate-100 px-3.5 ${cellY} text-[13px] leading-snug tabular-nums text-slate-700 transition-shadow dark:border-slate-800/70 dark:text-slate-300 ${alignText[align]} ${
                        sorted
                          ? "bg-slate-50 font-medium text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                          : ""
                      } ${colIndex === 0 ? "group-hover:shadow-[inset_3px_0_0_0_#0b286e] dark:group-hover:shadow-[inset_3px_0_0_0_#38bdf8]" : ""} ${stickyClasses.join(" ")}`}
                    >
                      {column.render ? (
                        column.render(value, row)
                      ) : value === null ||
                        value === undefined ||
                        value === "" ? (
                        <span className="text-slate-300 dark:text-slate-600">
                          —
                        </span>
                      ) : (
                        String(value)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!hidePagination && (
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-slate-100 bg-gradient-to-b from-slate-50/80 to-white px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900 dark:text-slate-400">
          {/* Left: range, progress, page size */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2.5">
              <span className="tabular-nums">
                <span className="font-semibold text-[#0b286e] dark:text-white">
                  {from.toLocaleString()}–{to.toLocaleString()}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {totalRecords.toLocaleString()}
                </span>
              </span>
              <div
                className="hidden h-1 w-16 overflow-hidden rounded-full bg-slate-200 sm:block dark:bg-slate-700"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Records viewed"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#0b286e] to-sky-400 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden sm:inline">Rows</span>
              <div
                role="group"
                aria-label="Rows per page"
                className="inline-flex rounded-lg bg-slate-200/60 p-0.5 dark:bg-slate-800"
              >
                {sizeOptions.map((s) => {
                  const on = !isAll && pageSize === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onPageSizeChange?.(s)}
                      aria-pressed={on}
                      className={`h-6 min-w-7 rounded-md px-2 text-[11px] font-semibold tabular-nums transition ${
                        on
                          ? "bg-white text-[#0b286e] shadow-sm dark:bg-slate-600 dark:text-white"
                          : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onPageSizeChange?.(Math.max(totalRecords, 1))}
                  aria-pressed={isAll}
                  className={`h-6 rounded-md px-2 text-[11px] font-semibold transition ${
                    isAll
                      ? "bg-white text-[#0b286e] shadow-sm dark:bg-slate-600 dark:text-white"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  All
                </button>
              </div>
            </div>
          </div>

          {/* Right: go-to + pager */}
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 md:flex">
              <span>Go to</span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={goToPage}
                onChange={(e) => setGoToPage(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleGoToPage()}
                onBlur={handleGoToPage}
                aria-label="Go to page"
                className="h-7 w-12 rounded-lg border border-slate-200 bg-white px-1.5 text-center text-[11px] font-semibold text-slate-700 [appearance:textfield] transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
            </div>

            <nav
              className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-800/60"
              aria-label="Pagination"
            >
              <button
                className={navBtn}
                onClick={() => onPageChange(1)}
                disabled={currentPage === 1}
                aria-label="First page"
              >
                <ChevronsLeft className="h-3.5 w-3.5" />
              </button>
              <button
                className={navBtn}
                onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>

              <div className="mx-0.5 hidden items-center gap-0.5 sm:flex">
                {pageItems.map((item, i) =>
                  item === "gap" ? (
                    <span
                      key={`gap-${i}`}
                      className="px-1 text-slate-300 dark:text-slate-600"
                    >
                      ···
                    </span>
                  ) : (
                    <button
                      key={item}
                      onClick={() => onPageChange(item)}
                      aria-current={item === currentPage ? "page" : undefined}
                      className={`h-7 min-w-7 rounded-lg px-1.5 text-[11px] font-semibold tabular-nums transition active:scale-95 ${
                        item === currentPage
                          ? "bg-gradient-to-br from-[#0b286e] to-blue-600 text-white shadow-[0_4px_12px_-2px_rgba(11,40,110,0.55)] dark:from-blue-600 dark:to-sky-500 dark:shadow-[0_4px_14px_-2px_rgba(56,189,248,0.45)]"
                          : "text-slate-600 hover:bg-[#0b286e]/10 hover:text-[#0b286e] dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>
              <span className="mx-1.5 text-[11px] font-semibold tabular-nums sm:hidden">
                {currentPage}/{totalPages}
              </span>

              <button
                className={navBtn}
                onClick={() =>
                  onPageChange(Math.min(totalPages, currentPage + 1))
                }
                disabled={currentPage === totalPages}
                aria-label="Next page"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button
                className={navBtn}
                onClick={() => onPageChange(totalPages)}
                disabled={currentPage === totalPages}
                aria-label="Last page"
              >
                <ChevronsRight className="h-3.5 w-3.5" />
              </button>
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
