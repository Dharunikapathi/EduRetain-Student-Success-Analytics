import React, { useEffect, useState } from 'react';
import { TrendingUp, BarChart3, Activity, Users, Award, ShieldCheck, HeartHandshake, Eye } from 'lucide-react';
import { apiService } from '../services/api';
import { WeeklyTrendChart, EngagementChart, CoursePerformanceChart, RiskPieChart } from '../components/Charts';
import toast from 'react-hot-toast';

const AnalyticsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [weeklyTrend, setWeeklyTrend] = useState<any[]>([]);
  const [engagement, setEngagement] = useState<any[]>([]);
  const [coursePerf, setCoursePerf] = useState<any[]>([]);
  const [riskDist, setRiskDist] = useState<any[]>([]);
  const [courseFilter, setCourseFilter] = useState('All Modules');
  const [activeDrillDown, setActiveDrillDown] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [wt, eng, cp, rd] = await Promise.all([
          apiService.getWeeklyTrend(),
          apiService.getEngagementTrend(),
          apiService.getCoursePerformance(),
          apiService.getRiskDistribution(),
        ]);
        setWeeklyTrend(wt); setEngagement(eng); setCoursePerf(cp); setRiskDist(rd);
      } catch {
        toast.error('Failed to load analytics');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const sections = [
    {
      title: 'Risk Score Trend (7 Weeks)',
      subtitle: 'Average risk, active alerts, and interventions over time',
      icon: TrendingUp,
      chart: <WeeklyTrendChart data={weeklyTrend} />,
      span: 'lg:col-span-2',
      id: 'risk_trend'
    },
    {
      title: 'Risk Category Distribution',
      subtitle: 'Current semester snapshot',
      icon: BarChart3,
      chart: <RiskPieChart data={riskDist} />,
      span: '',
      id: 'risk_dist'
    },
    {
      title: 'Student Engagement (Clicks)',
      subtitle: 'VLE clicks and forum participation',
      icon: Activity,
      chart: <EngagementChart data={engagement} />,
      span: 'lg:col-span-2',
      id: 'engagement'
    },
    {
      title: 'Course Retention & Completion Rates',
      subtitle: 'Retention and pass rate by course',
      icon: Users,
      chart: <CoursePerformanceChart data={coursePerf} />,
      span: '',
      id: 'retention'
    },
  ];

  return (
    <div className="space-y-6 p-2">
      {/* Title */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-xl font-extrabold text-slate-800 tracking-tight">Executive Cohort Analytics</h2>
          <p className="text-xs text-slate-500 font-semibold mt-1">Cohort performance and engagement analytics</p>
        </div>

        {/* Dashboard Filters */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={courseFilter}
              onChange={e => setCourseFilter(e.target.value)}
              className="form-input text-xs font-semibold appearance-none cursor-pointer pr-8"
              style={{ height: '36px' }}
            >
              <option value="All Modules">All Course Modules</option>
              <option value="AAA">Module AAA Only</option>
              <option value="BBB">Module BBB Only</option>
              <option value="CCC">Module CCC Only</option>
            </select>
            <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 font-semibold text-[9px]">▼</span>
          </div>

          <div className="relative">
            <select
              className="form-input text-xs font-semibold appearance-none cursor-pointer pr-8"
              style={{ height: '36px' }}
              defaultValue="2026J"
            >
              <option value="2026J">Semester 2026J</option>
              <option value="2026B">Semester 2026B</option>
            </select>
            <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500 font-semibold text-[9px]">▼</span>
          </div>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            label: 'System Risk Trend',
            value: weeklyTrend.length > 1
              ? (weeklyTrend[weeklyTrend.length-1]?.avg_risk_score > weeklyTrend[0]?.avg_risk_score ? '↑ Increasing Risk' : '↓ Improving Trend')
              : '—',
            sub: 'Weighted average over 7 weeks',
            color: '#ef4444',
            icon: Award,
            bg: 'rgba(239,68,68,0.08)'
          },
          {
            label: 'Avg Intervention Velocity',
            value: weeklyTrend.length > 0
              ? `${((weeklyTrend.reduce((s, w) => s + (w.interventions_done ?? 0), 0) / weeklyTrend.length)).toFixed(1)} Actions/Wk`
              : '—',
            sub: 'Intervention execution rate',
            color: '#10b981',
            icon: ShieldCheck,
            bg: 'rgba(16,185,129,0.08)'
          },
          {
            label: 'VLE Engagement Rate',
            value: engagement.length > 0
              ? `${(engagement[engagement.length-1]?.active_students ?? 300)} Active`
              : '—',
            sub: 'Active clicks in past 7 days',
            color: '#4f46e5',
            icon: HeartHandshake,
            bg: 'rgba(79,70,229,0.08)'
          },
        ].map((item, i) => (
          <div key={i} className="glass p-5 flex items-center justify-between hover:border-indigo-200 transition-colors">
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{item.label}</div>
              <div className="text-xl font-extrabold text-slate-800" style={{ color: item.color }}>{item.value}</div>
              <div className="text-[10px] font-medium text-slate-500">{item.sub}</div>
            </div>
            <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background: item.bg }}>
              <item.icon size={20} style={{ color: item.color }} />
            </div>
          </div>
        ))}
      </div>

      {/* Grid Layout of Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {sections.map((sec, i) => (
          <div
            key={i}
            className={`glass p-6 md:p-8 flex flex-col justify-between cursor-pointer group ${sec.span} ${
              activeDrillDown === sec.id ? 'ring-2 ring-indigo-500/40 border-indigo-500/20' : ''
            }`}
            onClick={() => setActiveDrillDown(activeDrillDown === sec.id ? null : sec.id)}
          >
            <div>
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <sec.icon size={16} className="text-indigo-650" />
                  <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider">{sec.title}</h3>
                </div>
                <button className="opacity-0 group-hover:opacity-100 text-[10px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer">
                  <Eye size={12} /> {activeDrillDown === sec.id ? 'Collapse' : 'Drill Down'}
                </button>
              </div>
              <p className="text-xs text-slate-500 font-semibold mb-6">{sec.subtitle}</p>
            </div>
            
            <div className="w-full">
              {loading ? (
                <div className="skeleton h-60 w-full" />
              ) : (
                <div className="transition-all duration-300">
                  {sec.chart}
                </div>
              )}
            </div>

            {/* Drill Down details */}
            {activeDrillDown === sec.id && !loading && (
              <div className="mt-5 pt-4 border-t border-slate-100 bg-slate-50/50 p-3 rounded-lg border border-slate-200/60 animate-fade-in">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Drill Down Cohort Metrics</span>
                <div className="grid grid-cols-3 gap-4 text-xs font-semibold">
                  <div>
                    <span className="text-slate-500 block text-[9px]">Module AAA</span>
                    <span className="text-slate-800">88% pass rate</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[9px]">Module BBB</span>
                    <span className="text-slate-800">72% pass rate</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[9px]">Module CCC</span>
                    <span className="text-slate-800">65% pass rate</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default AnalyticsPage;
