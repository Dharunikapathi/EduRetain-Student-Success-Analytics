import React, { useState } from 'react';
import { ChevronUp, ChevronDown, ChevronsUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import clsx from 'clsx';

export interface Column<T = any> {
  key: string;
  label?: string;
  header?: string; // alias for label
  sortable?: boolean;
  render?: (value: any, row: T, index?: number) => React.ReactNode;
  width?: string;
  className?: string;
  headerClassName?: string;
  align?: 'left' | 'center' | 'right';
}

interface DataTableProps<T = any> {
  columns: Column<T>[];
  data: T[];
  loading?: boolean;
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
}

function DataTable<T extends Record<string, any>>({
  columns, data, loading, onRowClick, emptyMessage = 'No data found'
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const handleSort = (key: string) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
  };

  const sorted = sortKey
    ? [...data].sort((a, b) => {
        let av = a[sortKey]; let bv = b[sortKey];
        if (av == null) return 1; if (bv == null) return -1;
        
        // Case-insensitive sorting for strings
        if (typeof av === 'string' && typeof bv === 'string') {
          av = av.toLowerCase();
          bv = bv.toLowerCase();
        }
        
        const cmp = av < bv ? -1 : av > bv ? 1 : 0;
        return sortDir === 'asc' ? cmp : -cmp;
      })
    : data;

  if (loading) {
    return (
      <div className="space-y-4 p-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton h-14 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="data-table-container">
      <div className="data-table-wrapper">
        <table className="data-table">
          <thead>
            <tr>
              {columns.map(col => {
                const alignClass = col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
                return (
                  <th
                    key={col.key}
                    style={{ width: col.width }}
                    className={clsx(
                      'select-none font-bold text-[10px] uppercase tracking-wider text-slate-500',
                      alignClass,
                      col.headerClassName
                    )}
                  >
                    {col.sortable ? (
                      <button
                        onClick={() => handleSort(col.key)}
                        className={clsx(
                          'flex items-center gap-1.5 hover:text-slate-200 transition-colors focus:outline-none w-full whitespace-nowrap',
                          col.align === 'right' ? 'justify-end' : col.align === 'center' ? 'justify-center' : 'justify-start'
                        )}
                      >
                        <span>{col.header || col.label}</span>
                        {sortKey === col.key
                          ? sortDir === 'asc' ? <ChevronUp size={13} className="text-indigo-400 flex-shrink-0" /> : <ChevronDown size={13} className="text-indigo-400 flex-shrink-0" />
                          : <ChevronsUpDown size={13} className="opacity-30 flex-shrink-0" />}
                      </button>
                    ) : (
                      <div className="non-sortable-header">{col.header || col.label}</div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="text-center py-16 text-slate-500 font-medium">
                  {emptyMessage}
                </td>
              </tr>
            ) : sorted.map((row, i) => (
              <tr
                key={i}
                onClick={() => onRowClick?.(row)}
                className={clsx(
                  'hover:bg-indigo-50/40 transition-colors',
                  onRowClick ? 'cursor-pointer' : '',
                  i % 2 === 0 ? 'bg-slate-50/20' : 'bg-transparent'
                )}
              >
                {columns.map(col => {
                  const alignClass = col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
                  return (
                    <td
                      key={col.key}
                      className={clsx(
                        'border-b border-slate-100 text-slate-700 font-semibold',
                        alignClass,
                        col.className
                      )}
                    >
                      {col.render ? col.render(row[col.key], row, i) : (row[col.key] ?? '—')}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default DataTable;

// ─── Pagination ──────────────────────────────────────────────────────────────
export interface PaginationProps {
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ page, pages, total, pageSize, onChange }) => {
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-slate-100 bg-slate-50/30">
      <p className="text-xs text-slate-500 font-semibold">
        Showing <span className="text-slate-800 font-bold">{from}–{to}</span> of{' '}
        <span className="text-slate-800 font-bold">{total}</span> records
      </p>
      
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200 bg-white text-slate-500
            hover:text-indigo-600 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-400
            disabled:cursor-not-allowed transition-all duration-200"
        >
          <ChevronLeft size={16} />
        </button>

        {Array.from({ length: Math.min(pages, 5) }, (_, i) => {
          const p = page <= 3 ? i + 1 : page - 2 + i;
          if (p < 1 || p > pages) return null;
          return (
            <button
              key={p}
              onClick={() => onChange(p)}
              className={clsx(
                'w-9 h-9 text-xs font-bold rounded-xl transition-all duration-250',
                p === page
                  ? 'bg-gradient-to-r from-indigo-500 to-indigo-600 text-white shadow-md shadow-indigo-500/25'
                  : 'border border-slate-200 bg-white text-slate-600 hover:text-indigo-600 hover:bg-slate-50'
              )}
            >
              {p}
            </button>
          );
        })}

        <button
          onClick={() => onChange(page + 1)}
          disabled={page >= pages}
          className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200 bg-white text-slate-500
            hover:text-indigo-600 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-400
            disabled:cursor-not-allowed transition-all duration-200"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

