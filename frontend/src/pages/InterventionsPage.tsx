import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Filter, ArrowRight, Clock, CheckCircle, XCircle, Calendar, MessageSquare } from 'lucide-react';
import { apiService } from '../services/api';
import DataTable, { Column } from '../components/Tables/DataTable';
import toast from 'react-hot-toast';

const STATUS_STYLE: Record<string, string> = {
  scheduled: 'text-indigo-700 bg-indigo-50 border border-indigo-200/60',
  in_progress: 'text-amber-700 bg-amber-50 border border-amber-200/60',
  completed: 'text-emerald-700 bg-emerald-50 border border-emerald-200/60',
  cancelled: 'text-slate-600 bg-slate-55 border border-slate-200/60',
};

const InterventionsPage: React.FC = () => {
  const navigate = useNavigate();
  const [interventions, setInterventions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchInterventions = async () => {
    setLoading(true);
    try {
      const resp = await apiService.getInterventions({
        page, page_size: 20,
        status: statusFilter || undefined,
        intervention_type: typeFilter || undefined,
      });
      setInterventions(resp.items ?? []);
      setTotal(resp.total ?? 0);
    } catch {
      toast.error('Failed to load interventions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchInterventions(); }, [page, statusFilter, typeFilter]);

  const handleStatusChange = async (id: string, newStatus: string) => {
    try {
      await apiService.updateIntervention(id, { status: newStatus });
      toast.success(`Intervention marked as ${newStatus}`);
      fetchInterventions();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const columns: Column[] = [
    {
      key: 'student_name', label: 'Student',
      render: (v, row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-extrabold text-white flex-shrink-0"
            style={{ background: 'linear-gradient(135deg, #6366f1, #3b82f6)' }}>
            {v?.[0] ?? 'S'}
          </div>
          <div>
            <button
              onClick={() => navigate(`/students/${row.student_id}`)}
              className="text-left font-bold text-slate-800 hover:text-indigo-600 transition-colors block cursor-pointer"
            >
              {v}
            </button>
            <span className="text-[10px] font-mono text-slate-500 block mt-0.5">ID: {row.student_id}</span>
          </div>
        </div>
      )
    },
    {
      key: 'intervention_type', label: 'Outreach Type',
      render: (v) => <span className="capitalize font-semibold text-slate-700">{v?.replace(/_/g, ' ')}</span>
    },
    {
      key: 'status', label: 'Status', width: '130px',
      render: (v) => (
        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider text-[10px] ${STATUS_STYLE[v] ?? 'text-slate-400 bg-slate-500/10'}`}>
          {v?.replace(/_/g, ' ')}
        </span>
      )
    },
    {
      key: 'scheduled_at', label: 'Due/Created Date', width: '160px',
      render: (v) => v ? (
        <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
          <Calendar size={13} className="text-indigo-500" />
          <span>{new Date(v).toLocaleDateString()}</span>
        </span>
      ) : '—'
    },
    {
      key: 'notes', label: 'Discussion Summary & Notes',
      render: (v) => (
        <div className="flex items-center gap-1.5 max-w-[280px]">
          <MessageSquare size={13} className="text-slate-400 flex-shrink-0" />
          <span className="text-xs text-slate-600 truncate leading-normal">{v ?? 'No details logged'}</span>
        </div>
      )
    },
    {
      key: 'id', label: 'Actions', width: '160px',
      render: (id, row) => (
        <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
          {row.status === 'scheduled' && (
            <button onClick={() => handleStatusChange(id, 'completed')}
              className="p-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer" title="Mark Complete">
              <CheckCircle size={14} />
            </button>
          )}
          {row.status !== 'cancelled' && row.status !== 'completed' && (
            <button onClick={() => handleStatusChange(id, 'cancelled')}
              className="p-2 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 hover:text-red-800 transition-colors cursor-pointer" title="Cancel">
              <XCircle size={14} />
            </button>
          )}
          <button onClick={() => navigate(`/students/${row.student_id}`)}
            className="p-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 hover:text-indigo-850 transition-colors cursor-pointer" title="Analyze Profile">
            <ArrowRight size={14} />
          </button>
        </div>
      )
    },
  ];

  const statusCounts = {
    total: total,
    completed: interventions.filter(i => i.status === 'completed').length,
    scheduled: interventions.filter(i => i.status === 'scheduled').length,
    in_progress: interventions.filter(i => i.status === 'in_progress').length,
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6 p-2">
      {/* Title */}
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">Academic Interventions</h2>
        <p className="text-xs text-slate-500 font-semibold mt-1">Manage, update, and track wellness logs and student outcomes</p>
      </div>

      {/* Stats Summary Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {[
          { label: 'Outreaches Tracked', value: total, color: '#4f46e5', bg: 'rgba(79,70,229,0.08)' },
          { label: 'Completed Actions', value: statusCounts.completed, color: '#10b981', bg: 'rgba(16,185,129,0.08)' },
          { label: 'Pending Scheduled', value: statusCounts.scheduled, color: '#3b82f6', bg: 'rgba(59,130,246,0.08)' },
          { label: 'Actions In-Progress', value: statusCounts.in_progress, color: '#f59e0b', bg: 'rgba(245,158,11,0.08)' },
        ].map((s, i) => (
          <div key={i} className="glass p-5 flex items-center justify-between hover:border-indigo-200 transition-colors">
            <div>
              <div className="text-2xl font-extrabold" style={{ color: s.color }}>{s.value}</div>
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">{s.label}</div>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: s.bg }}>
              <Clock size={16} style={{ color: s.color }} />
            </div>
          </div>
        ))}
      </div>

      {/* Filters Dashboard */}
      <div className="glass p-5 md:p-6 flex flex-wrap gap-4 items-center">
        {/* Filter 1 */}
        <div className="relative w-full sm:w-48">
          <select
            value={statusFilter}
            onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="form-input w-full text-xs font-semibold appearance-none cursor-pointer"
            style={{ height: '40px' }}
          >
            <option value="">All Statuses</option>
            <option value="scheduled">Scheduled Only</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 font-semibold text-[10px]">▼</span>
        </div>

        {/* Filter 2 */}
        <div className="relative w-full sm:w-48">
          <select
            value={typeFilter}
            onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
            className="form-input w-full text-xs font-semibold appearance-none cursor-pointer"
            style={{ height: '40px' }}
          >
            <option value="">All Outreach Types</option>
            <option value="email_outreach">Email Outreach</option>
            <option value="one_on_one">One-on-One Meetings</option>
            <option value="academic_support">Academic Support</option>
            <option value="counseling">Counseling Referrals</option>
            <option value="peer_mentoring">Peer Mentoring</option>
          </select>
          <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 font-semibold text-[10px]">▼</span>
        </div>

        {/* Refresh button */}
        <button onClick={fetchInterventions} className="btn-ghost flex items-center gap-2 ml-auto">
          <Clock size={13} />
          <span>{total} Interventions</span>
        </button>
      </div>

      {/* Directory Table */}
      <div className="glass overflow-hidden">
        <DataTable
          columns={columns}
          data={interventions}
          loading={loading}
          emptyMessage="No academic interventions found matching filters"
        />

        {/* Custom Pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-slate-100 bg-slate-50/20">
            <span className="text-xs text-slate-400 font-semibold">
              Showing page {page} of {totalPages} ({total} records total)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200 bg-white text-slate-600
                  hover:text-indigo-650 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-400
                  disabled:cursor-not-allowed transition-all duration-200 cursor-pointer"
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
                    className={`w-9 h-9 text-xs font-bold rounded-xl transition-all duration-200 cursor-pointer ${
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
                className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-200 bg-white text-slate-600
                  hover:text-indigo-650 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-slate-400
                  disabled:cursor-not-allowed transition-all duration-200 cursor-pointer"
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

export default InterventionsPage;
