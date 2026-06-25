import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle, Clock, Filter, RefreshCw, ArrowRight, ShieldCheck, HelpCircle } from 'lucide-react';
import { apiService } from '../services/api';
import RiskBadge from '../components/Badges/RiskBadge';
import toast from 'react-hot-toast';

const SEVERITY_CARD_STYLE: Record<string, { border: string; glow: string; text: string; bg: string }> = {
  critical: {
    border: 'border-l-red-500 hover:border-red-500/30',
    glow: 'hover:shadow-red-500/5',
    text: 'text-red-400',
    bg: 'bg-red-500/5'
  },
  high: {
    border: 'border-l-orange-500 hover:border-orange-500/30',
    glow: 'hover:shadow-orange-500/5',
    text: 'text-orange-400',
    bg: 'bg-orange-500/5'
  },
  medium: {
    border: 'border-l-yellow-500 hover:border-yellow-500/30',
    glow: 'hover:shadow-yellow-500/5',
    text: 'text-yellow-400',
    bg: 'bg-yellow-500/5'
  },
  low: {
    border: 'border-l-green-500 hover:border-green-500/30',
    glow: 'hover:shadow-green-500/5',
    text: 'text-green-400',
    bg: 'bg-green-500/5'
  },
};

const AlertsPage: React.FC = () => {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'resolved'>('active');
  const [severityFilter, setSeverityFilter] = useState('');
  const [resolving, setResolving] = useState<string | null>(null);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const resp = await apiService.getAlerts({
        page: 1, page_size: 50,
        active_only: filter === 'active',
        severity: severityFilter || undefined,
      });
      setAlerts(resp.items ?? []);
    } catch {
      toast.error('Failed to load alerts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAlerts(); }, [filter, severityFilter]);

  const handleResolve = async (alertId: string) => {
    setResolving(alertId);
    try {
      await apiService.resolveAlert(alertId);
      toast.success('Alert resolved');
      setAlerts(prev => prev.filter(a => a.id !== alertId));
    } catch {
      toast.error('Failed to resolve alert');
    } finally {
      setResolving(null);
    }
  };

  const criticalCount = alerts.filter(a => a.severity === 'critical').length;
  const highCount = alerts.filter(a => a.severity === 'high').length;

  return (
    <div className="space-y-6 p-2">
      {/* Title */}
      <div className="border-b border-slate-200 pb-5">
        <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">Early Warning Alerts</h2>
        <p className="text-xs text-slate-500 font-semibold mt-1">Real-time model generated alerts requiring academic advisor resolution</p>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {[
          { label: 'Active Warnings', value: alerts.length, color: '#4f46e5', bg: 'rgba(79,70,229,0.08)' },
          { label: 'Critical Severity', value: criticalCount, color: '#ef4444', bg: 'rgba(239,68,68,0.08)' },
          { label: 'High Severity', value: highCount, color: '#f97316', bg: 'rgba(249,115,22,0.08)' },
          { label: 'Resolved Today', value: 0, color: '#10b981', bg: 'rgba(16,185,129,0.08)' },
        ].map((s, i) => (
          <div key={i} className="glass p-5 flex items-center justify-between bg-white border border-slate-200 rounded-2xl shadow-xs hover:border-slate-300 transition-colors">
            <div>
              <div className="text-2xl font-extrabold" style={{ color: s.color }}>{s.value}</div>
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">{s.label}</div>
            </div>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: s.bg }}>
              <AlertTriangle size={16} style={{ color: s.color }} />
            </div>
          </div>
        ))}
      </div>

      {/* Filters Area */}
      <div className="glass p-5 md:p-6 flex flex-wrap gap-4 items-center bg-white border border-slate-200 rounded-2xl shadow-xs">
        {/* Toggle switches */}
        <div className="flex gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1">
          {(['all', 'active', 'resolved'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-2 text-xs font-bold rounded-lg capitalize transition-all duration-200 cursor-pointer
                ${filter === f ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-800'}`}>
              {f} Warnings
            </button>
          ))}
        </div>

        {/* Dropdown filter */}
        <div className="relative w-48">
          <select
            value={severityFilter}
            onChange={e => setSeverityFilter(e.target.value)}
            className="form-input w-full text-xs font-semibold appearance-none cursor-pointer bg-white border-slate-200"
            style={{ height: '40px' }}
          >
            <option value="">All Severities</option>
            <option value="critical">Critical Only</option>
            <option value="high">High & Above</option>
            <option value="medium">Medium Only</option>
          </select>
          <span className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 font-semibold text-[10px]">▼</span>
        </div>

        {/* Refresh button */}
        <button onClick={fetchAlerts} className="btn-ghost flex items-center gap-2 ml-auto bg-white border-slate-200">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Warnings</span>
        </button>
      </div>

      {/* Warnings List */}
      <div className="space-y-3">
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-20 w-full" />)}
          </div>
        ) : alerts.length === 0 ? (
          <div className="glass p-12 text-center text-slate-500 font-medium bg-white border border-slate-200 rounded-2xl shadow-xs">
            <CheckCircle size={44} className="mx-auto mb-4 text-emerald-500/40" />
            <p className="text-base text-slate-700 font-semibold">All warning alerts resolved</p>
            <p className="text-xs text-slate-400 mt-1 font-semibold">Cohort success vectors are completely clear.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {alerts.map((alert) => {
              const styles = SEVERITY_CARD_STYLE[alert.severity] ?? {
                border: 'border-l-slate-500', glow: '', text: 'text-slate-400', bg: 'bg-slate-500/5'
              };
              return (
                <div
                  key={alert.id}
                  className={`glass flex items-center justify-between gap-6 p-5 border-l-4 ${styles.border} ${styles.glow} bg-white border-slate-200 rounded-2xl shadow-xs hover:border-slate-300 transition-all duration-200`}
                >
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center gap-3 flex-wrap">
                      <button
                        onClick={() => navigate(`/students/${alert.student_id}`)}
                        className="text-sm font-extrabold text-slate-800 hover:text-indigo-600 transition-colors cursor-pointer"
                      >
                        {alert.student_name}
                      </button>
                      <RiskBadge
                        risk={alert.severity === 'critical' ? 'Critical' : alert.severity === 'high' ? 'High' : 'Medium'}
                        size="sm"
                      />
                      {!alert.is_active && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 border border-emerald-100 rounded-full">Resolved</span>
                      )}
                    </div>
                    
                    <div className="text-xs font-semibold text-slate-600 capitalize">
                      <span className="text-slate-800 font-bold">{alert.alert_type?.replace(/_/g, ' ')}</span>: {alert.message}
                    </div>
                    
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pt-1">
                      <Clock size={11} className="text-slate-400" />
                      <span>Generated {new Date(alert.created_at).toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    <button
                      onClick={() => navigate(`/students/${alert.student_id}`)}
                      className="btn-ghost text-xs px-3.5 py-2 font-bold flex items-center gap-1.5"
                    >
                      <span>Analyze Profile</span>
                      <ArrowRight size={13} />
                    </button>
                    {alert.is_active && (
                      <button
                        onClick={() => handleResolve(alert.id)}
                        disabled={resolving === alert.id}
                        className="btn-secondary text-xs px-4 py-2 font-bold"
                      >
                        {resolving === alert.id ? 'Resolving...' : 'Mark Resolved'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default AlertsPage;
