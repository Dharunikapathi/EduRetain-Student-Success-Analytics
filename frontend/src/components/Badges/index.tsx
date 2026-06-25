import React from 'react';
import clsx from 'clsx';

type BadgeVariant = 'low' | 'medium' | 'high' | 'critical' | 'success' | 'warning' | 'info' | 'neutral';

interface BadgeProps {
  variant: BadgeVariant;
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  low: 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30',
  medium: 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30',
  high: 'bg-orange-500/15 text-orange-400 ring-1 ring-orange-500/30',
  critical: 'bg-red-500/15 text-red-400 ring-1 ring-red-500/30',
  success: 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30',
  warning: 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30',
  info: 'bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/30',
  neutral: 'bg-slate-500/15 text-slate-400 ring-1 ring-slate-500/30',
};

const dotColors: Record<BadgeVariant, string> = {
  low: 'bg-emerald-400',
  medium: 'bg-amber-400',
  high: 'bg-orange-400',
  critical: 'bg-red-400',
  success: 'bg-emerald-400',
  warning: 'bg-amber-400',
  info: 'bg-blue-400',
  neutral: 'bg-slate-400',
};

export const RiskBadge: React.FC<BadgeProps> = ({ variant, children, className, dot = false }) => {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider',
        variantStyles[variant],
        className
      )}
    >
      {dot && (
        <span className={clsx('w-1.5 h-1.5 rounded-full animate-pulse', dotColors[variant])} />
      )}
      {children}
    </span>
  );
};

export const riskVariant = (category?: string | null): BadgeVariant => {
  if (!category) return 'neutral';
  const c = category.toLowerCase();
  if (c === 'critical') return 'critical';
  if (c === 'high') return 'high';
  if (c === 'medium') return 'medium';
  if (c === 'low') return 'low';
  return 'neutral';
};

export const StatusBadge: React.FC<{ status: string; className?: string }> = ({ status, className }) => {
  const s = status.toLowerCase();
  let variant: BadgeVariant = 'neutral';
  if (s === 'completed' || s === 'active' || s === 'pass') variant = 'success';
  else if (s === 'scheduled' || s === 'pending') variant = 'info';
  else if (s === 'cancelled' || s === 'withdrawn' || s === 'fail') variant = 'critical';
  else if (s === 'at risk') variant = 'warning';
  return (
    <RiskBadge variant={variant} className={className}>
      {status}
    </RiskBadge>
  );
};

export default RiskBadge;
