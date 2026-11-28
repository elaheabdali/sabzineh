"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "../cn";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortable?: boolean;
}

export interface DataTableBulkAction {
  key: string;
  label: string;
}

export interface DataTableVirtual {
  /** Fixed row height in px — virtualization assumes uniform rows. */
  rowHeight: number;
  /** Viewport height in px. */
  height: number;
  overscan?: number;
}

/**
 * Pure windowing math for the virtualized mode: which slice of
 * `total` rows to render for a given scroll offset. Exported for
 * tests; the component is a thin wrapper around it.
 */
export function visibleRange(
  total: number,
  scrollTop: number,
  virtual: DataTableVirtual,
): { start: number; end: number } {
  const overscan = virtual.overscan ?? 5;
  const start = Math.max(0, Math.floor(scrollTop / virtual.rowHeight) - overscan);
  const end = Math.min(
    total,
    Math.ceil((scrollTop + virtual.height) / virtual.rowHeight) + overscan,
  );
  return { start, end: Math.max(end, start) };
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  selected?: string[];
  onSelectionChange?: (selected: string[]) => void;
  emptyMessage?: string;
  /** Phase 3: server-side sorting. When provided, sortable column
   * headers become buttons that report the requested sort; the
   * caller re-fetches (the table itself never sorts). */
  sort?: { key: string; dir: "asc" | "desc" };
  onSortChange?: (key: string, dir: "asc" | "desc") => void;
  /** Phase 6: bulk actions over the current selection. Rendered in
   * a bar above the table whenever at least one row is selected;
   * the callback receives the selected ids (the caller runs the
   * action and clears or keeps the selection). */
  bulkActions?: DataTableBulkAction[];
  onBulkAction?: (actionKey: string, selectedIds: string[]) => void;
  /** Phase 6: windowed rendering for long pages — only the rows in
   * the scroll viewport (plus overscan) hit the DOM. */
  virtual?: DataTableVirtual;
}

/**
 * Server-paginated data table (admin panel). Filtering is wired by
 * the caller; pagination, row selection, bulk actions and optional
 * virtualized rendering are built in, and sortable headers report
 * sort requests through onSortChange when the caller opts into
 * server-side sorting.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  page,
  pageSize,
  total,
  onPageChange,
  selected = [],
  onSelectionChange,
  emptyMessage = "No rows found.",
  sort,
  onSortChange,
  bulkActions,
  onBulkAction,
  virtual,
}: DataTableProps<T>) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const allSelected = rows.length > 0 && rows.every((row) => selected.includes(rowKey(row)));
  const [scrollTop, setScrollTop] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const range = virtual ? visibleRange(rows.length, scrollTop, virtual) : { start: 0, end: rows.length };
  const visibleRows = rows.slice(range.start, range.end);
  const colSpan = columns.length + (onSelectionChange ? 1 : 0);

  const toggleAll = () => {
    if (!onSelectionChange) return;
    onSelectionChange(
      allSelected ? selected.filter((id) => !rows.some((row) => rowKey(row) === id)) : [...new Set([...selected, ...rows.map(rowKey)])],
    );
  };

  const renderRow = (row: T) => (
    <tr key={rowKey(row)} className="border-b border-cream-100 last:border-0 hover:bg-cream-50">
      {onSelectionChange ? (
        <td className="px-3 py-3">
          <input
            type="checkbox"
            aria-label={`Select row ${rowKey(row)}`}
            checked={selected.includes(rowKey(row))}
            onChange={() => {
              const id = rowKey(row);
              onSelectionChange(
                selected.includes(id)
                  ? selected.filter((s) => s !== id)
                  : [...selected, id],
              );
            }}
          />
        </td>
      ) : null}
      {columns.map((column) => (
        <td key={column.key} className="px-3 py-3 text-ink-900">
          {column.render(row)}
        </td>
      ))}
    </tr>
  );

  const table = (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-cream-200 bg-cream-50 text-start">
          {onSelectionChange ? (
            <th className="w-10 px-3 py-3">
              <input
                type="checkbox"
                aria-label="Select all rows on this page"
                checked={allSelected}
                onChange={toggleAll}
              />
            </th>
          ) : null}
          {columns.map((column) => {
            const isSorted = sort?.key === column.key;
            return (
              <th
                key={column.key}
                scope="col"
                aria-sort={isSorted ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
                className="px-3 py-3 text-start font-semibold text-ink-900"
              >
                {column.sortable && onSortChange ? (
                  <button
                    type="button"
                    onClick={() =>
                      onSortChange(column.key, isSorted && sort.dir === "asc" ? "desc" : "asc")
                    }
                    className="cursor-pointer font-semibold hover:text-leaf-700"
                    aria-label={`Sort by ${column.header}`}
                  >
                    {column.header}
                    {isSorted ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                ) : (
                  column.header
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr>
            <td colSpan={colSpan} className="px-3 py-8 text-center text-neutral-600">
              {emptyMessage}
            </td>
          </tr>
        ) : virtual ? (
          <>
            {range.start > 0 ? (
              <tr aria-hidden="true">
                <td colSpan={colSpan} style={{ height: range.start * virtual.rowHeight, padding: 0 }} />
              </tr>
            ) : null}
            {visibleRows.map(renderRow)}
            {range.end < rows.length ? (
              <tr aria-hidden="true">
                <td
                  colSpan={colSpan}
                  style={{ height: (rows.length - range.end) * virtual.rowHeight, padding: 0 }}
                />
              </tr>
            ) : null}
          </>
        ) : (
          visibleRows.map(renderRow)
        )}
      </tbody>
    </table>
  );

  return (
    <div className="rounded-xl border border-cream-200 bg-white">
      {bulkActions && onBulkAction && selected.length > 0 ? (
        <div
          className="flex flex-wrap items-center gap-2 border-b border-cream-200 bg-leaf-50 px-3 py-2"
          data-testid="datatable-bulk-bar"
          role="region"
          aria-label="Bulk actions"
        >
          <span className="text-xs font-bold text-ink-900">{selected.length} selected</span>
          {bulkActions.map((action) => (
            <button
              key={action.key}
              type="button"
              onClick={() => onBulkAction(action.key, [...selected])}
              className="cursor-pointer rounded-full bg-leaf-600 px-3 py-1 text-xs font-bold text-white"
              data-testid={`bulk-action-${action.key}`}
            >
              {action.label}
            </button>
          ))}
          {onSelectionChange ? (
            <button
              type="button"
              onClick={() => onSelectionChange([])}
              className="cursor-pointer rounded-full bg-cream-100 px-3 py-1 text-xs font-bold text-ink-900"
              data-testid="bulk-action-clear"
            >
              Clear
            </button>
          ) : null}
        </div>
      ) : null}
      {virtual ? (
        <div
          ref={scrollRef}
          className="overflow-y-auto overflow-x-auto"
          style={{ maxHeight: virtual.height }}
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
          data-testid="datatable-virtual-scroll"
        >
          {table}
        </div>
      ) : (
        <div className="overflow-x-auto">{table}</div>
      )}
      <div className="flex items-center justify-between border-t border-cream-200 px-3 py-3">
        <p className="text-xs text-neutral-600" aria-live="polite">
          Page {page} of {pageCount} — {total} rows
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className={cn(
              "cursor-pointer rounded-lg border border-cream-200 px-3 py-1 text-xs",
              page <= 1 && "cursor-not-allowed opacity-50",
            )}
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= pageCount}
            onClick={() => onPageChange(page + 1)}
            className={cn(
              "cursor-pointer rounded-lg border border-cream-200 px-3 py-1 text-xs",
              page >= pageCount && "cursor-not-allowed opacity-50",
            )}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
