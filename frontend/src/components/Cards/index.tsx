import React from 'react';
import clsx from 'clsx';

// ─── Stat Card ──────────────────────────────────────────────────────────────
interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  trend?: { value: number; label?: string };
  color?: 'blue' | 'emerald' | 'amber' | 'red' | 'violet' | 'cyan';
  className?: string;
}

const colorMap = {
  blue: {
    icon: 'bg-blue-500/20 text-blue-400',
    glow: 'shadow-blue-500/10',
    trend_up: 'text-red-400',
    trend_down: 'text-emerald-400',
  },
  emerald: {
    icon: 'bg-emerald-500/20 text-emerald-400',
    glow: 'shadow-emerald-500/10',
    trend_up: 'text-emerald-400',
    trend_down: 'text-red-400',
  },
  amber: {
    icon: 'bg-amber-500/20 text-amber-400',
    glow: 'shadow-amber-500/10',
    trend_up: 'text-amber-400',
    trend_down: 'text-emerald-400',
  },
  red: {
    icon: 'bg-red-500/20 text-red-400',
    glow: 'shadow-red-500/10',
    trend_up: 'text-red-400',
    trend_down: 'text-emerald-400',
  },
  violet: {
    icon: 'bg-violet-500/20 text-violet-400',
    glow: 'shadow-violet-500/10',
    trend_up: 'text-violet-400',
    trend_down: 'text-emerald-400',
  },
  cyan: {
    icon: 'bg-cyan-500/20 text-cyan-400',
    glow: 'shadow-cyan-500/10',
    trend_up: 'text-cyan-400',
    trend_down: 'text-emerald-400',
  },
};

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  color = 'blue',
  className,
}) => {
  const c = colorMap[color];
  const isPositiveTrend = trend && trend.value >= 0;
  const trendColor = color === 'emerald' ? (isPositiveTrend ? c.trend_up : c.trend_down)
    : (isPositiveTrend ? 'text-red-400' : 'text-emerald-400');

  return (
    <div
      className={clsx(
        'relative overflow-hidden rounded-2xl bg-slate-800/60 border border-slate-700/50 p-6',
        'shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-0.5 backdrop-blur-sm',
        c.glow,
        className
      )}
    >
      {/* Background glow */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-700/20 to-transparent pointer-events-none" />

      <div className="relative flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-400 truncate">{title}</p>
          <p className="mt-2 text-3xl font-bold text-white tracking-tight">{value}</p>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>
          )}
          {trend && (
            <div className={clsx('mt-3 flex items-center gap-1 text-xs font-medium', trendColor)}>
              <span>{trend.value >= 0 ? '↑' : '↓'}</span>
              <span>{Math.abs(trend.value)}%</span>
              {trend.label && <span className="text-slate-500 ml-1">{trend.label}</span>}
            </div>
          )}
        </div>
        {icon && (
          <div className={clsx('flex-shrink-0 p-3 rounded-xl', c.icon)}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Glass Card ─────────────────────────────────────────────────────────────
interface GlassCardProps {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  headerAction?: React.ReactNode;
  noPadding?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  title,
  subtitle,
  children,
  className,
  headerAction,
  noPadding = false,
}) => {
  return (
    <div
      className={clsx(
        'rounded-2xl bg-slate-800/60 border border-slate-700/50 shadow-xl backdrop-blur-sm',
        'transition-all duration-300',
        className
      )}
    >
      {(title || headerAction) && (
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/50">
          <div>
            {title && <h3 className="text-base font-semibold text-white">{title}</h3>}
            {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          {headerAction && <div className="flex-shrink-0">{headerAction}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-6'}>{children}</div>
    </div>
  );
};

// ─── Empty State ─────────────────────────────────────────────────────────────
interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      {icon && (
        <div className="w-14 h-14 rounded-2xl bg-slate-700/50 flex items-center justify-center mb-4 text-slate-500">
          {icon}
        </div>
      )}
      <p className="text-base font-semibold text-slate-300">{title}</p>
      {description && <p className="mt-1 text-sm text-slate-500 max-w-xs">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
};

export default StatCard;
