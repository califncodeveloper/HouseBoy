import React from 'react';

export interface DonutSlice {
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface DonutBreakdownChartProps {
  slices: DonutSlice[];
  totalLabel?: string;
  size?: number;
}

export const DonutBreakdownChart: React.FC<DonutBreakdownChartProps> = ({
  slices,
  totalLabel = 'Total',
  size = 200,
}) => {
  const totalCount = slices.reduce((acc, s) => acc + s.count, 0);

  if (totalCount === 0 || slices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center text-slate-400">
        <div className="h-24 w-24 rounded-full border-4 border-dashed border-slate-200 flex items-center justify-center text-xs">
          0 records
        </div>
        <p className="mt-2 text-xs">No distribution data for selected period</p>
      </div>
    );
  }

  const radius = 70;
  const strokeWidth = 24;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;

  // Compute slice offsets
  let accumulatedOffset = 0;
  const renderedSlices = slices
    .filter((s) => s.count > 0)
    .map((slice) => {
      const sliceStroke = (slice.count / totalCount) * circumference;
      const strokeDashoffset = -accumulatedOffset;
      accumulatedOffset += sliceStroke;
      return {
        ...slice,
        strokeDasharray: `${sliceStroke.toFixed(2)} ${circumference.toFixed(2)}`,
        strokeDashoffset: strokeDashoffset.toFixed(2),
      };
    });

  return (
    <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-2">
      {/* SVG Donut */}
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke="#F1F5F9"
            strokeWidth={strokeWidth}
          />
          {renderedSlices.map((s, idx) => (
            <circle
              key={idx}
              cx={center}
              cy={center}
              r={radius}
              fill="transparent"
              stroke={s.color}
              strokeWidth={strokeWidth}
              strokeDasharray={s.strokeDasharray}
              strokeDashoffset={s.strokeDashoffset}
              strokeLinecap="round"
              className="transition-all duration-300"
            />
          ))}
        </svg>

        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold font-heading text-[#182230]">
            {totalCount.toLocaleString()}
          </span>
          <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            {totalLabel}
          </span>
        </div>
      </div>

      {/* Legend & Breakdown */}
      <div className="flex-1 w-full max-w-xs space-y-2">
        {slices.map((slice, idx) => (
          <div key={idx} className="flex items-center justify-between text-xs py-1 border-b border-slate-50 last:border-0">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: slice.color }} />
              <span className="text-slate-700 font-medium">{slice.label}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-semibold text-slate-900 font-mono">{slice.count.toLocaleString()}</span>
              <span className="text-slate-400 font-mono text-[11px] w-12 text-right">
                ({slice.percentage}%)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
