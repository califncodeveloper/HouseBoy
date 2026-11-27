import React from 'react';

export interface BarItem {
  label: string;
  count: number;
  percentage?: number;
  sublabel?: string;
  color?: string;
}

export interface BarDistributionChartProps {
  items: BarItem[];
  maxCount?: number;
  valueFormatter?: (count: number) => string;
}

export const BarDistributionChart: React.FC<BarDistributionChartProps> = ({
  items,
  maxCount,
  valueFormatter = (c) => c.toLocaleString(),
}) => {
  const computedMax = maxCount ?? Math.max(...items.map((i) => i.count), 1);

  if (!items || items.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-slate-200 text-xs text-slate-400">
        No distribution records found
      </div>
    );
  }

  return (
    <div className="space-y-3 w-full">
      {items.map((item, idx) => {
        const pct = Math.min(100, Math.round((item.count / computedMax) * 100));
        const barColor = item.color || '#1746A2';

        return (
          <div key={idx} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 truncate">{item.label}</span>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900 font-mono">
                  {valueFormatter(item.count)}
                </span>
                {item.percentage !== undefined && (
                  <span className="text-[11px] text-slate-400 font-mono">
                    ({item.percentage}%)
                  </span>
                )}
              </div>
            </div>

            {/* Track and Progress Bar */}
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${pct}%`,
                  backgroundColor: barColor,
                }}
              />
            </div>

            {item.sublabel && (
              <p className="text-[10px] text-slate-400">{item.sublabel}</p>
            )}
          </div>
        );
      })}
    </div>
  );
};
