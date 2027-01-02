import React, { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Lightbulb,
  Search,
  X,
} from 'lucide-react';
import { ResponsiveContainer, LineChart, Line } from 'recharts';
import { InfoTip } from './InfoTip';
import { getPageTipForPath } from '../../data/pageTips';

export function PageHeader({
  title,
  description,
  actions,
  meta,
}: {
  title: string;
  description: string;
  actions?: React.ReactNode;
  meta?: string;
}) {
  const { pathname } = useLocation();
  const [showTip, setShowTip] = useState(false);
  const pageTip = useMemo(() => getPageTipForPath(pathname), [pathname]);

  return (
    <div className="mb-6 border-b border-[var(--border-hairline)] pb-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          {meta && (
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-ink)]">
              {meta}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-[1.625rem]">
              {title}
            </h1>
            <button
              type="button"
              onClick={() => setShowTip((v) => !v)}
              aria-expanded={showTip}
              className="no-print inline-flex h-6 items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 transition-colors hover:border-[#006747]/40 hover:text-[#006747] dark:hover:border-[#38A377]/50 dark:hover:text-[#70BF9C]"
            >
              <HelpCircle className="h-3 w-3 shrink-0" />
              {showTip ? 'Hide tip' : 'Quick tip'}
            </button>
          </div>
          <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[var(--ink-secondary)]">
            {description}
          </p>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
        )}
      </div>

      {showTip && (
        <div className="no-print group-fade mt-4 rounded-lg border border-[#006747]/25 bg-[#006747]/5 px-4 py-3 text-xs dark:border-[#38A377]/35 dark:bg-[#38A377]/10">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#006747] dark:text-[#70BF9C]" />
              <div className="min-w-0">
                <div className="font-semibold text-[#004D36] dark:text-[#A6D9C2]">
                  {pageTip.title} — In plain terms
                </div>
                <p className="mt-0.5 leading-relaxed text-[var(--ink-secondary)]">
                  {pageTip.plainSummary}{' '}
                  <strong className="font-semibold text-[var(--ink-primary)]">
                    Why it matters:
                  </strong>{' '}
                  {pageTip.whyItMatters}
                </p>
                {pageTip.tips.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                    {pageTip.tips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowTip(false)}
              aria-label="Hide quick tip"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--ink-secondary)] hover:bg-[var(--surface-card)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  actions,
  children,
  className = '',
  noPadding = false,
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}) {
  return (
    <section
      className={`min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-surface ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-3.5">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm font-semibold tracking-tight text-[var(--ink-primary)]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-0.5 text-xs leading-snug text-[var(--ink-muted)]">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

export function StatCard({
  label,
  value,
  delta,
  deltaPositiveGood = true,
  icon: Icon,
  tooltip,
  sparkline,
  onClick,
  subtext,
}: {
  label: string;
  value: string;
  delta?: string;
  deltaPositiveGood?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  tooltip?: string;
  sparkline?: number[];
  onClick?: () => void;
  subtext?: string;
}) {
  const isUp = delta ? delta.trim().startsWith('+') : false;
  const isDown = delta ? delta.trim().startsWith('-') : false;
  const isGood = (isUp && deltaPositiveGood) || (isDown && !deltaPositiveGood);
  const deltaColor = !delta
    ? 'text-[var(--ink-muted)]'
    : isGood
    ? 'text-[var(--accent-ink)]'
    : 'text-[#B91C1C] dark:text-rose-400';

  const sparkData = sparkline?.map((v, idx) => ({ idx, v }));

  return (
    <div
      className={`group relative flex min-w-0 flex-col justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 py-3.5 text-left shadow-surface ${
        onClick
          ? 'hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)]/50'
          : ''
      }`}
    >
      {onClick && (
        <button
          type="button"
          onClick={onClick}
          aria-label={`${label}: ${value}`}
          className="absolute inset-0 z-0 cursor-pointer rounded-lg"
        />
      )}

      <div className="pointer-events-none relative z-10 flex items-start justify-between gap-2">
        <span className="line-clamp-1 text-xs font-medium text-[var(--ink-secondary)]">
          {label}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {tooltip && (
            <span className="pointer-events-auto relative z-20 inline-flex items-center">
              <InfoTip text={tooltip} title={label} />
            </span>
          )}
          {Icon && <Icon className="h-4 w-4 text-[var(--accent-ink)] opacity-90 group-hover:opacity-100" />}
        </div>
      </div>

      <div className="pointer-events-none relative z-10 mt-2.5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-[1.35rem] font-semibold leading-tight tracking-tight text-[var(--ink-primary)] slashed-zero">
            {value}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs">
            {delta && <span className={`font-semibold tabular-nums ${deltaColor}`}>{delta}</span>}
            {subtext && (
              <span className="truncate text-[var(--ink-muted)]">{subtext}</span>
            )}
          </div>
        </div>
        {sparkData && sparkData.length > 2 && (
          <div className="h-8 w-16 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkData}>
                <Line
                  type="monotone"
                  dataKey="v"
                  stroke={isGood ? '#148559' : '#006747'}
                  strokeWidth={1.75}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

// Clean unboxed semantic text status (zero-pill discipline)
export function StatusText({ status }: { status: string }) {
  const s = status.toLowerCase();
  let color = 'text-[var(--ink-muted)]';
  if (
    ['verified', 'completed', 'approved', 'very high', 'commercialised', 'published', 'done', 'low risk', 'commercially proven', 'validated', 'converted'].some((k) =>
      s.includes(k),
    )
  ) {
    color = 'text-[#006747] dark:text-[#70BF9C]';
  } else if (
    ['ongoing', 'high', 'in progress', 'pilot', 'submitted', 'moderate', 'licensing', 'executive review', 'medium'].some((k) =>
      s.includes(k),
    )
  ) {
    color = 'text-[#1D4ED8] dark:text-sky-400';
  } else if (
    ['pending', 'warning', 'delayed', 'draft', 'unverified', 'lab validated'].some((k) =>
      s.includes(k),
    )
  ) {
    color = 'text-[#996E0B] dark:text-[#EBC85F]';
  } else if (
    ['critical', 'rejected', 'flagged', 'suspended', 'failed', 'very low', 'missing'].some((k) =>
      s.includes(k),
    )
  ) {
    color = 'text-[#B91C1C] dark:text-rose-400';
  }

  return (
    <span className={`inline-flex items-center whitespace-nowrap text-xs font-semibold ${color}`}>
      {status}
    </span>
  );
}

export function PrimaryButton({
  children,
  onClick,
  icon: Icon,
  type = 'button',
  disabled = false,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  icon?: React.ComponentType<{ className?: string }>;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-md bg-[#006747] px-4 text-xs font-semibold text-white hover:bg-[#004D36] hover:shadow-emerald active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  onClick,
  icon: Icon,
  type = 'button',
  disabled = false,
  className = '',
}: {
  children: React.ReactNode;
  onClick?: () => void;
  icon?: React.ComponentType<{ className?: string }>;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />}
      {children}
    </button>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="group-fade fixed inset-0 z-50 flex items-center justify-center bg-[#0A1320]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`modal-enter w-full ${maxWidth} max-h-[90svh] flex flex-col rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-overlay`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[var(--ink-primary)]">{title}</h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

// Advanced TanStack Table wrapper
export function DataTable<T extends object>({
  data,
  columns,
  searchPlaceholder = 'Filter records…',
  pageSize = 12,
  onExportExcel,
  onExportCSV,
  onExportPDF,
  toolbarExtra,
  onRowClick,
  emptyMessage = 'No matching records found.',
}: {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  searchPlaceholder?: string;
  pageSize?: number;
  onExportExcel?: () => void;
  onExportCSV?: () => void;
  onExportPDF?: () => void;
  toolbarExtra?: React.ReactNode;
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [showColPicker, setShowColPicker] = useState(false);

  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter, columnVisibility },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });

  const rows = table.getRowModel().rows;
  const totalFiltered = table.getFilteredRowModel().rows.length;
  const colList = useMemo(() => table.getAllLeafColumns(), [table]);

  return (
    <div className="min-w-0 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-surface">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-4 py-3">
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={globalFilter ?? ''}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-8 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] pl-8 pr-3 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[#006747] focus:bg-[var(--surface-card)]"
            />
          </div>
          {toolbarExtra}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="whitespace-nowrap text-xs font-medium text-[var(--ink-muted)] slashed-zero">
            {totalFiltered.toLocaleString()} records
          </span>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowColPicker((s) => !s)}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <Columns3 className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              Columns
            </button>
            {showColPicker && (
              <div className="group-fade absolute right-0 z-30 mt-1 w-52 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] p-2 shadow-elevated">
                <div className="mb-1 flex items-center justify-between px-1.5 py-1 text-xs font-semibold text-[var(--ink-secondary)]">
                  <span>Visible columns</span>
                  <button type="button" onClick={() => setShowColPicker(false)} aria-label="Close column picker" className="hover:text-[var(--ink-primary)]">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-0.5">
                  {colList.map((col) => (
                    <label
                      key={col.id}
                      className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                    >
                      <input
                        type="checkbox"
                        checked={col.getIsVisible()}
                        onChange={col.getToggleVisibilityHandler()}
                        className="accent-[#006747]"
                      />
                      <span className="truncate">
                        {typeof col.columnDef.header === 'string' ? col.columnDef.header : col.id}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {onExportCSV && (
            <button
              type="button"
              onClick={onExportCSV}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <Download className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
              CSV
            </button>
          )}
          {onExportExcel && (
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#006747] dark:text-[#70BF9C]" />
              Excel
            </button>
          )}
          {onExportPDF && (
            <button
              type="button"
              onClick={onExportPDF}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
            >
              <FileText className="h-3.5 w-3.5 text-[#223A54] dark:text-[#AABAC9]" />
              PDF
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="table-scroll">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr
                key={hg.id}
                className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]"
              >
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const alignRight = (header.column.columnDef.meta as { align?: string } | undefined)?.align === 'right';
                  return (
                    <th
                      key={header.id}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      className={`whitespace-nowrap px-3.5 py-2.5 font-semibold text-[var(--ink-secondary)] ${
                        canSort ? 'cursor-pointer select-none hover:text-[var(--ink-primary)]' : ''
                      } ${alignRight ? 'text-right' : 'text-left'}`}
                    >
                      <span className={`inline-flex items-center gap-1 ${alignRight ? 'justify-end' : ''}`}>
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort &&
                          (sorted === 'asc' ? (
                            <ArrowUp className="h-3 w-3 text-[#006747] dark:text-[#70BF9C]" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="h-3 w-3 text-[#006747] dark:text-[#70BF9C]" />
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-50" />
                          ))}
                      </span>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-sm text-[var(--ink-muted)]"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={`${
                    onRowClick
                      ? 'cursor-pointer hover:bg-[var(--surface-hover)]'
                      : 'hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {row.getVisibleCells().map((cell) => {
                    const alignRight =
                      (cell.column.columnDef.meta as { align?: string } | undefined)?.align === 'right';
                    return (
                      <td
                        key={cell.id}
                        className={`px-3.5 py-2.5 text-[var(--ink-primary)] ${
                          alignRight ? 'text-right tabular-nums' : 'text-left'
                        }`}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] px-4 py-2.5 text-xs text-[var(--ink-muted)]">
        <div className="font-medium slashed-zero">
          Page {table.getState().pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={table.getState().pagination.pageSize}
            onChange={(e) => table.setPageSize(Number(e.target.value))}
            aria-label="Rows per page"
            className="h-8 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2 text-xs font-medium text-[var(--ink-primary)]"
          >
            {[10, 12, 25, 50, 100].map((s) => (
              <option key={s} value={s}>
                {s} / page
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Previous page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Next page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
