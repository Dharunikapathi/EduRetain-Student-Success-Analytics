import React, { useEffect, useState } from 'react';
import { Users, TrendingUp, Activity, HelpCircle, Layers, Cpu, Compass } from 'lucide-react';
import { apiService } from '../services/api';
import DataTable, { Column } from '../components/Tables/DataTable';
import toast from 'react-hot-toast';

const PeerGroupsPage: React.FC = () => {
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const resp = await apiService.getPeerGroups({ page: 1, page_size: 50 });
        const items = resp.items ?? [];
        setGroups(items);
        if (items.length > 0) setSelected(items[0]);
      } catch {
        toast.error('Failed to load peer groups');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const columns: Column[] = [
    {
      key: 'group_name', label: 'Cluster Cohort Name',
      render: (v, row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Layers size={15} />
          </div>
          <div>
            <div className="font-bold text-slate-800 leading-normal">{v || `Cohort Cluster #${row.id}`}</div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">{row.course_code}</div>
          </div>
        </div>
      )
    },
    {
      key: 'member_count', label: 'Size', width: '100px',
      render: (v) => <span className="font-bold text-slate-600">{v ?? 0} students</span>
    },
    {
      key: 'avg_risk_score', label: 'Cluster Risk', width: '130px',
      render: (v) => {
        if (v == null) return '—';
        const pct = Math.round(v * 100);
        const color = pct >= 75 ? '#ef4444' : pct >= 50 ? '#f97316' : pct >= 25 ? '#f59e0b' : '#10b981';
        return <span className="font-bold text-sm" style={{ color }}>{pct}% Risk</span>;
      }
    },
    {
      key: 'avg_engagement', label: 'Average Engagement', width: '180px',
      render: (v) => v != null ? (
        <div className="flex items-center gap-3">
          <div className="progress-track w-20">
            <div className="progress-fill" style={{ width: `${Math.round(v*100)}%`, background: '#4f46e5' }} />
          </div>
          <span className="text-xs font-bold text-slate-500">{Math.round(v*100)}%</span>
        </div>
      ) : '—'
    },
    {
      key: 'clustering_algorithm', label: 'Algorithm', width: '120px',
      render: (v) => <span className="text-[10px] text-slate-600 uppercase font-mono font-bold bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">{v ?? 'K-Means'}</span>
    },
  ];

  return (
    <div className="space-y-6 p-2">
      {/* Title */}
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">AI Cohort Peer Groups</h2>
        <p className="text-xs text-slate-500 font-semibold mt-1">Multi-dimensional clustering analysis for similarity comparisons</p>
      </div>

      {/* Info banner */}
      <div className="glass p-5 flex items-start gap-4 bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-slate-300 transition-colors">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-indigo-50 flex-shrink-0 text-indigo-600">
          <Compass size={18} />
        </div>
        <div>
          <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Unsupervised Clustering Intelligence</h3>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed font-semibold">
            Students are automatically grouped using unsupervised clustering models (K-Means/DBSCAN) based on their interaction counts, alert severity vectors, and average scores.
            These cluster metrics identify cohort subdivisions and group-specific intervention planning.
          </p>
        </div>
      </div>

      {/* Summary KPI row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-slate-300 transition-colors">
          <div>
            <div className="text-2xl font-extrabold text-indigo-600">{groups.length}</div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">Total Clusters</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
            <Layers size={16} />
          </div>
        </div>
        
        <div className="glass p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-slate-300 transition-colors">
          <div>
            <div className="text-2xl font-extrabold text-blue-600">
              {groups.reduce((s, g) => s + (g.member_count ?? 0), 0)}
            </div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">Students Grouped</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center text-blue-600">
            <Users size={16} />
          </div>
        </div>
        
        <div className="glass p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-slate-300 transition-colors">
          <div>
            <div className="text-2xl font-extrabold text-emerald-600">
              {groups.length > 0
                ? `${(groups.reduce((s, g) => s + (g.avg_engagement ?? 0), 0) / groups.length * 100).toFixed(0)}%`
                : '—'}
            </div>
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">Average Engagement</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <Activity size={16} />
          </div>
        </div>
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="glass overflow-hidden bg-white border border-slate-200 rounded-2xl shadow-xs">
            <DataTable
              columns={columns}
              data={groups}
              loading={loading}
              onRowClick={setSelected}
              emptyMessage="No peer groups calculated. Please upload student activity datasets."
            />
          </div>
        </div>

        {/* Selected Cluster Details Panel */}
        <div className="glass p-6 md:p-8 space-y-6 bg-white border border-slate-200 rounded-2xl shadow-xs">
          {selected ? (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">Cluster Analysis Details</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Cohort Characteristics Profile</p>
              </div>

              <div className="space-y-3.5 text-xs font-semibold">
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-500 uppercase tracking-wider text-[10px] font-bold">Group Label</span>
                  <span className="text-slate-800 font-bold">{selected.group_name || `Cluster #${selected.id}`}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-500 uppercase tracking-wider text-[10px] font-bold">Total Members</span>
                  <span className="text-slate-800 font-bold">{selected.member_count ?? 0} Students</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-500 uppercase tracking-wider text-[10px] font-bold">Course Module</span>
                  <span className="text-slate-800 font-bold">{selected.course_code ?? '—'}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-500 uppercase tracking-wider text-[10px] font-bold">Avg Risk Score</span>
                  <span className="text-slate-850 font-bold">
                    {selected.avg_risk_score != null ? `${(selected.avg_risk_score * 100).toFixed(0)}%` : '—'}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-500 uppercase tracking-wider text-[10px] font-bold">Avg Engagement</span>
                  <span className="text-slate-800 font-bold">
                    {selected.avg_engagement != null ? `${(selected.avg_engagement * 100).toFixed(0)}%` : '—'}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-slate-500 uppercase tracking-wider text-[10px] font-bold">Clustering Model</span>
                  <span className="text-indigo-600 font-mono text-[10px] uppercase font-bold">{selected.clustering_algorithm ?? 'K-Means'}</span>
                </div>
              </div>

              {selected.characteristics && (
                <div className="space-y-3">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Centroid Coordinates</span>
                  <div className="space-y-2">
                    {Object.entries(selected.characteristics).map(([k, v]: any) => (
                      <div key={k} className="text-xs p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center">
                        <span className="text-slate-500 font-bold capitalize text-[10px]">{k.replace(/_/g, ' ')}</span>
                        <span className="text-slate-700 font-bold font-mono">{typeof v === 'number' ? v.toFixed(3) : String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-slate-500 text-sm text-center py-16">
              <div className="space-y-3">
                <Users size={36} className="mx-auto text-slate-400 opacity-60" />
                <p className="font-semibold text-slate-500">Select a peer group row to inspect clustering coefficients</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PeerGroupsPage;
