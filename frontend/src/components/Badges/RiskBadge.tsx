import React from 'react';
import clsx from 'clsx';

type Risk = 'Critical' | 'High' | 'Medium' | 'Low';

interface RiskBadgeProps {
  risk: Risk | string;
  size?: 'sm' | 'md';
}

const badgeClass: Record<string, string> = {
  Critical: 'badge-critical',
  High:     'badge-high',
  Medium:   'badge-medium',
  Low:      'badge-low',
};

const dotColor: Record<string, string> = {
  Critical: 'bg-red-400',
  High:     'bg-orange-400',
  Medium:   'bg-yellow-400',
  Low:      'bg-green-400',
};

const RiskBadge: React.FC<RiskBadgeProps> = ({ risk, size = 'md' }) => {
  const key = risk as Risk;
  return (
    <span className={clsx(
      'inline-flex items-center gap-1.5 font-medium rounded-full',
      badgeClass[key] ?? 'badge-low',
      size === 'sm' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-2.5 py-1'
    )}>
      <span className={clsx('w-1.5 h-1.5 rounded-full', dotColor[key] ?? 'bg-slate-400')} />
      {risk}
    </span>
  );
};

export default RiskBadge;
