import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, Legend
} from 'recharts';

// ─── Shared Tooltip ─────────────────────────────────────────
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass-bright px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg shadow-sm">
      {label && <div className="text-slate-400 mb-1 font-semibold">{label}</div>}
      {payload.map((p: any, i: number) => (
        <div key={i} className="flex items-center gap-2 my-0.5">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-600">{p.name}:</span>
          <span className="font-semibold text-slate-900">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

// ─── Risk Distribution Bar Chart ─────────────────────────────
export const RiskDistributionChart: React.FC<{ data: any[] }> = ({ data }) => (
  <ResponsiveContainer width="100%" height={200}>
    <BarChart data={data} barSize={32}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} />
      <XAxis dataKey="risk" tick={{ fontSize: 11 }} />
      <YAxis tick={{ fontSize: 11 }} />
      <Tooltip content={<CustomTooltip />} />
      <Bar dataKey="count" radius={[4, 4, 0, 0]}>
        {data.map((entry: any, index: number) => {
          const colors: Record<string, string> = {
            Critical: '#ef4444', High: '#f97316', Medium: '#f59e0b', Low: '#10b981'
          };
          return <Cell key={index} fill={colors[entry.risk] ?? '#4f46e5'} />;
        })}
      </Bar>
    </BarChart>
  </ResponsiveContainer>
);

// ─── Weekly Trend Line Chart ─────────────────────────────────
export const WeeklyTrendChart: React.FC<{ data: any[] }> = ({ data }) => (
  <ResponsiveContainer width="100%" height={220}>
    <LineChart data={data}>
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="week" tick={{ fontSize: 11 }} />
      <YAxis tick={{ fontSize: 11 }} />
      <Tooltip content={<CustomTooltip />} />
      <Legend wrapperStyle={{ fontSize: 11, color: '#475569' }} />
      <Line type="monotone" dataKey="avg_risk_score" name="Avg Risk Score" stroke="#ef4444" strokeWidth={2.5} dot={false} />
      <Line type="monotone" dataKey="active_alerts" name="Active Alerts" stroke="#f59e0b" strokeWidth={2.5} dot={false} />
      <Line type="monotone" dataKey="interventions_done" name="Interventions" stroke="#10b981" strokeWidth={2.5} dot={false} />
    </LineChart>
  </ResponsiveContainer>
);

// ─── Engagement Area Chart ────────────────────────────────────
export const EngagementChart: React.FC<{ data: any[] }> = ({ data }) => (
  <ResponsiveContainer width="100%" height={220}>
    <AreaChart data={data}>
      <defs>
        <linearGradient id="vle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2} />
          <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="forum" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
        </linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="week" tick={{ fontSize: 11 }} />
      <YAxis tick={{ fontSize: 11 }} />
      <Tooltip content={<CustomTooltip />} />
      <Legend wrapperStyle={{ fontSize: 11, color: '#475569' }} />
      <Area type="monotone" dataKey="avg_vle_clicks" name="VLE Clicks" stroke="#4f46e5" fill="url(#vle)" strokeWidth={2} />
      <Area type="monotone" dataKey="avg_forum_posts" name="Forum Posts" stroke="#10b981" fill="url(#forum)" strokeWidth={2} />
    </AreaChart>
  </ResponsiveContainer>
);

// ─── Course Performance Bar ───────────────────────────────────
export const CoursePerformanceChart: React.FC<{ data: any[] }> = ({ data }) => (
  <ResponsiveContainer width="100%" height={220}>
    <BarChart data={data} layout="vertical" barSize={16}>
      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
      <XAxis type="number" tick={{ fontSize: 11 }} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
      <YAxis type="category" dataKey="course_code" width={80} tick={{ fontSize: 11 }} />
      <Tooltip content={<CustomTooltip />} formatter={(v: any) => `${v}%`} />
      <Bar dataKey="retention_rate" name="Retention Rate" radius={[0, 4, 4, 0]} fill="#4f46e5" />
    </BarChart>
  </ResponsiveContainer>
);

// ─── Pie / Donut ─────────────────────────────────────────────
export const RiskPieChart: React.FC<{ data: any[] }> = ({ data }) => {
  const COLORS = ['#ef4444', '#f97316', '#f59e0b', '#10b981'];
  return (
    <ResponsiveContainer width="100%" height={200}>
      <PieChart>
        <Pie data={data} cx="50%" cy="50%" innerRadius={50} outerRadius={80}
          dataKey="count" nameKey="risk" paddingAngle={3}>
          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Pie>
        <Tooltip content={<CustomTooltip />} />
        <Legend wrapperStyle={{ fontSize: 11, color: '#475569' }} />
      </PieChart>
    </ResponsiveContainer>
  );
};

// ─── Student Engagement Area Chart ───────────────────────────
export const StudentEngagementChart: React.FC<{ data: any[] }> = ({ data }) => (
  <ResponsiveContainer width="100%" height={220}>
    <AreaChart data={data}>
      <defs>
        <linearGradient id="totalClicks" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2} />
          <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="loginCount" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
        </linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="week" tick={{ fontSize: 11 }} tickFormatter={(w) => `Wk ${w}`} />
      <YAxis tick={{ fontSize: 11 }} />
      <Tooltip content={<CustomTooltip />} />
      <Legend wrapperStyle={{ fontSize: 11, color: '#475569' }} />
      <Area type="monotone" dataKey="total_clicks" name="VLE Clicks" stroke="#4f46e5" fill="url(#totalClicks)" strokeWidth={2} />
      <Area type="monotone" dataKey="login_count" name="Logins" stroke="#10b981" fill="url(#loginCount)" strokeWidth={2} />
    </AreaChart>
  </ResponsiveContainer>
);

// ─── Student Attendance Area Chart ───────────────────────────
export const StudentAttendanceChart: React.FC<{ data: any[] }> = ({ data }) => (
  <ResponsiveContainer width="100%" height={220}>
    <AreaChart data={data}>
      <defs>
        <linearGradient id="activeDays" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
        </linearGradient>
      </defs>
      <CartesianGrid strokeDasharray="3 3" />
      <XAxis dataKey="week" tick={{ fontSize: 11 }} tickFormatter={(w) => `Wk ${w}`} />
      <YAxis domain={[0, 7]} tick={{ fontSize: 11 }} />
      <Tooltip content={<CustomTooltip />} />
      <Legend wrapperStyle={{ fontSize: 11, color: '#475569' }} />
      <Area type="monotone" dataKey="active_days" name="Active Days (out of 7)" stroke="#10b981" fill="url(#activeDays)" strokeWidth={2} />
    </AreaChart>
  </ResponsiveContainer>
);
