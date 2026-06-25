import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  ReferenceLine, Cell
} from 'recharts';

interface ShapFeature {
  feature: string;
  shap_value: number;
  feature_value?: number | string;
}

interface ShapChartProps {
  features: ShapFeature[];
  baseValue?: number;
}

const ShapChart: React.FC<ShapChartProps> = ({ features, baseValue = 0.5 }) => {
  const sorted = [...features].sort((a, b) => Math.abs(b.shap_value) - Math.abs(a.shap_value)).slice(0, 10);

  const formatFeatureName = (name: string) =>
    name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
      <div className="glass-bright px-3 py-2 text-xs max-w-xs">
        <div className="font-semibold text-white mb-1">{formatFeatureName(d.feature)}</div>
        <div className="text-slate-400">SHAP Value: <span className={d.shap_value > 0 ? 'text-red-400' : 'text-green-400'}>
          {d.shap_value > 0 ? '+' : ''}{d.shap_value.toFixed(3)}
        </span></div>
        {d.feature_value !== undefined && (
          <div className="text-slate-400 mt-0.5">Feature Value: <span className="text-white">{d.feature_value}</span></div>
        )}
        <div className="text-slate-500 mt-1 text-[10px]">
          {d.shap_value > 0 ? '↑ Increases risk' : '↓ Decreases risk'}
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="flex items-center gap-4 mb-4 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-red-500/70 inline-block" /> Increases risk
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-green-500/70 inline-block" /> Decreases risk
        </div>
      </div>
      <ResponsiveContainer width="100%" height={Math.max(200, sorted.length * 36)}>
        <BarChart data={sorted} layout="vertical" barSize={20} margin={{ left: 140, right: 40, top: 4, bottom: 4 }}>
          <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={v => v.toFixed(2)}
            domain={['dataMin', 'dataMax']} />
          <YAxis type="category" dataKey="feature" width={135} tick={{ fontSize: 11, fill: '#94a3b8' }}
            tickFormatter={formatFeatureName} />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine x={0} stroke="rgba(255,255,255,0.15)" strokeWidth={1} />
          <Bar dataKey="shap_value" radius={[0, 4, 4, 0]}>
            {sorted.map((entry, index) => (
              <Cell key={index} fill={entry.shap_value > 0 ? 'rgba(239,68,68,0.75)' : 'rgba(34,197,94,0.75)'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default ShapChart;
