import React from 'react';
import clsx from 'clsx';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  iconColor?: string;
  iconBg?: string;
  change?: { value: number; label: string };
  subtitle?: string;
  className?: string;
}

const StatCard: React.FC<StatCardProps> = ({
  title, value, icon: Icon, iconColor = '#6366f1', iconBg = 'rgba(99, 102, 241, 0.12)',
  change, subtitle, className
}) => {
  const isPositive = change && change.value > 0;
  const isNegative = change && change.value < 0;

  // Set visual indicators depending on the KPI title
  const isRiskCard = title.toLowerCase().includes('risk') || title.toLowerCase().includes('alert');
  const isCriticalCard = title.toLowerCase().includes('critical');

  let pulseColorClass = 'green';
  if (isCriticalCard) {
    pulseColorClass = 'red';
  } else if (isRiskCard) {
    pulseColorClass = 'amber';
  }

  return (
    <div className={clsx('stat-card p-6 flex flex-col justify-between h-full relative group', className)}>
      {/* Small top accent line for risk cards */}
      {isRiskCard && (
        <span className={clsx(
          'absolute top-0 left-0 w-full h-[3px]',
          isCriticalCard ? 'bg-red-500' : 'bg-orange-500'
        )} />
      )}

      <div>
        <div className="flex items-start justify-between mb-4">
          <div className="rounded-xl p-3 flex-shrink-0 transition-transform duration-300 group-hover:scale-110" style={{ background: iconBg }}>
            <Icon size={20} style={{ color: iconColor }} />
          </div>
          
          <div className="flex items-center gap-2">
            {change !== undefined && (
              <span className={clsx(
                'text-xs font-semibold px-2.5 py-0.5 rounded-full select-none',
                isPositive && !isRiskCard && 'text-emerald-600 bg-emerald-50 border border-emerald-200/50',
                isPositive && isRiskCard && 'text-red-600 bg-red-50 border border-red-200/50',
                isNegative && !isRiskCard && 'text-red-600 bg-red-50 border border-red-200/50',
                isNegative && isRiskCard && 'text-emerald-600 bg-emerald-50 border border-emerald-200/50',
                !isPositive && !isNegative && 'text-slate-600 bg-slate-50 border border-slate-200/50'
              )}>
                {change.value > 0 ? '+' : ''}{change.value}%
              </span>
            )}
            
            {/* Color-coded pulse dot indicator */}
            <span className={clsx('pulse-dot', pulseColorClass)} />
          </div>
        </div>

        <div>
          <div className="text-3xl font-extrabold text-slate-900 tracking-tight leading-none mb-2">{value}</div>
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{title}</div>
        </div>
      </div>

      {/* Footer Info */}
      {(subtitle || (change && change.label)) && (
        <div className="text-[11px] text-slate-500 font-semibold tracking-normal mt-4 border-t border-slate-100 pt-3 flex items-center justify-between">
          <span>{subtitle ?? ''}</span>
          {change && <span className="text-slate-400 font-medium">{change.label}</span>}
        </div>
      )}
    </div>
  );
};

export default StatCard;
