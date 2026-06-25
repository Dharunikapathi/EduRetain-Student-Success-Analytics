import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, SlidersHorizontal, UserPlus } from 'lucide-react';
import { apiService } from '../services/api';
import DataTable, { Column } from '../components/Tables/DataTable';
import RiskBadge from '../components/Badges/RiskBadge';
import toast from 'react-hot-toast';

const StudentsPage: React.FC = () => {
  const navigate = useNavigate();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const pageSize = 20;

  // Debounce search updates to prevent network request flooding on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await apiService.getStudents({
        page, page_size: pageSize,
        search: search || undefined,
        risk_category: riskFilter || undefined,
        course_code: courseFilter || undefined,
      });
      setStudents(resp.items ?? []);
      setTotal(resp.total ?? 0);
    } catch {
      toast.error('Failed to load students');
    } finally {
      setLoading(false);
    }
  }, [page, search, riskFilter, courseFilter]);

  useEffect(() => { fetchStudents(); }, [fetchStudents]);

  const columns: Column[] = [
    {
      key: 'student_id', label: 'ID', sortable: true, width: '100px',
      render: (v) => <span className="font-mono text-xs font-semibold text-slate-500">{v}</span>
    },
    {
      key: 'full_name', label: 'Student', sortable: true,
      render: (v, row) => (
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #4f46e5, #6366f1)' }}>
            {v?.[0] ?? 'S'}
          </div>
          <div>
            <div className="font-bold text-slate-800 leading-normal hover:text-indigo-600 transition-colors">{v}</div>
            <div className="text-[11px] font-medium text-slate-500 mt-0.5">{row.email || `${v.toLowerCase().replace(/\s/g, '')}@university.edu`}</div>
          </div>
        </div>
      )
    },
    {
      key: 'course_code', label: 'Course', sortable: true, width: '120px',
      render: (v) => <span className="font-semibold text-slate-600">{v}</span>
    },
    {
      key: 'risk_category', label: 'Risk Level', sortable: true, width: '130px',
      render: (v) => <RiskBadge risk={v} size="sm" />
    },
    {
      key: 'risk_score', label: 'Risk Score', sortable: true, width: '150px',
      render: (v) => {
        const pct = v != null ? Math.max(0, Math.min(100, Math.round(v * 100))) : null;
        const color = pct != null && pct >= 75 ? '#ef4444' : pct != null && pct >= 50 ? '#f97316' : pct != null && pct >= 25 ? '#f59e0b' : '#10b981';
        return pct != null ? (
          <div className="flex items-center gap-3">
            <div className="progress-track w-20">
              <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
            </div>
            <span className="text-xs font-bold" style={{ color }}>{pct}%</span>
          </div>
        ) : <span className="text-slate-500 text-xs">—</span>;
      }
    },
    {
      key: 'engagement_score', label: 'Engagement', sortable: true, width: '150px',
      render: (v) => {
        const pct = v != null ? Math.max(0, Math.min(100, Math.round(v * 100))) : null;
        return pct != null ? (
          <div className="flex items-center gap-3">
            <div className="progress-track w-20">
              <div className="progress-fill" style={{ width: `${pct}%`, background: '#4f46e5' }} />
            </div>
            <span className="text-xs font-bold text-slate-500">{pct}%</span>
          </div>
        ) : <span className="text-slate-500 text-xs">—</span>;
      }
    },
    {
      key: 'final_result', label: 'Result', width: '110px',
      render: (v) => {
        const map: Record<string, string> = {
          Pass: 'text-emerald-700 bg-emerald-50 border border-emerald-100',
          Fail: 'text-red-700 bg-red-50 border border-red-100',
          Withdrawn: 'text-slate-600 bg-slate-50 border border-slate-200',
          active: 'text-indigo-700 bg-indigo-50 border border-indigo-100',
        };
        const status = v ?? 'Active';
        return (
          <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${map[status] ?? 'text-slate-600 bg-slate-50'}`}>{status}</span>
        );
      }
    },
  ];

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6 p-2">
      {/* Page Title & Counter */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">Student Directory</h2>
          <p className="text-xs text-slate-500 font-semibold mt-1">Browse, filter, and access details of all students</p>
        </div>
        
        <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-slate-100 border border-slate-250 text-xs font-bold text-slate-600">

          <UsersIcon size={14} className="text-indigo-400" />
          <span>{total} Total Students</span>
        </div>
      </div>

      {/* Modern Filter Dashboard */}
      <div className="glass p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-4">
          {/* Search bar */}
          <div className="relative flex-1 min-w-[280px]">
            <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search by name, ID or email address..."
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              className="form-input pl-11 w-full text-xs font-semibold"
              style={{ height: '44px' }}
            />
          </div>
          
          {/* Dropdown 1: Risk */}
          <div className="relative w-full sm:w-48">
            <select
              value={riskFilter}
              onChange={e => { setRiskFilter(e.target.value); setPage(1); }}
              className="form-input w-full text-xs font-semibold appearance-none cursor-pointer"
              style={{ height: '44px' }}
            >
              <option value="">All Risk Levels</option>
              <option value="Critical">Critical Risk</option>
              <option value="High">High Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="Low">Low Risk</option>
            </select>
            <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 font-semibold text-[10px]">▼</span>
          </div>

          {/* Dropdown 2: Courses */}
          <div className="relative w-full sm:w-48">
            <select
              value={courseFilter}
              onChange={e => { setCourseFilter(e.target.value); setPage(1); }}
              className="form-input w-full text-xs font-semibold appearance-none cursor-pointer"
              style={{ height: '44px' }}
            >
              <option value="">All Courses</option>
              <option value="AAA">Module AAA</option>
              <option value="BBB">Module BBB</option>
              <option value="CCC">Module CCC</option>
            </select>
            <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 font-semibold text-[10px]">▼</span>
          </div>
        </div>
      </div>

      {/* Directory Table */}
      <div className="glass overflow-hidden">
        <DataTable
          columns={columns}
          data={students}
          loading={loading}
          onRowClick={(row) => navigate(`/students/${row.id}`)}
          emptyMessage="No students match your selected filters"
        />

        {/* Pagination bar */}
        {!loading && totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-slate-100 bg-slate-50/30">
            <span className="text-xs text-slate-500 font-semibold">
              Showing page {page} of {totalPages} ({total} students found)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200 bg-white text-slate-500
                  hover:text-indigo-600 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-400
                  disabled:cursor-not-allowed transition-all duration-200"
              >
                ‹
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const p = Math.max(1, Math.min(page - 2, totalPages - 4)) + i;
                if (p < 1 || p > totalPages) return null;
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`w-9 h-9 text-xs font-bold rounded-xl transition-all duration-200 ${
                      page === p
                        ? 'bg-gradient-to-r from-indigo-500 to-indigo-600 text-white shadow-md shadow-indigo-500/25'
                        : 'border border-slate-200 bg-white text-slate-600 hover:text-indigo-600 hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200 bg-white text-slate-500
                  hover:text-indigo-600 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-400
                  disabled:cursor-not-allowed transition-all duration-200"
              >
                ›
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Fix missing Lucide Icons
const UsersIcon = ({ size, className }: { size?: number; className?: string }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size || 24} height={size || 24} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
    className={className}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);

export default StudentsPage;
