import React, { useState } from 'react';

export interface ChartSeries {
  key: string;
  label: string;
  stroke: string;
  fill?: string;
}

export interface TrendLineChartProps {
  data: Array<{ date: string } & Record<string, any>>;
  series: ChartSeries[];
  height?: number;
  valueFormatter?: (val: number) => string;
}

export const TrendLineChart: React.FC<TrendLineChartProps> = ({
  data,
  series,
  height = 240,
  valueFormatter = (v) => v.toLocaleString(),
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-400"
      >
        No trend data recorded for this date range
      </div>
    );
  }

  // Calculate maximum value across all series
  let maxValue = 0;
  for (const item of data) {
    for (const s of series) {
      const val = Number(item[s.key]) || 0;
      if (val > maxValue) {
        maxValue = val;
      }
    }
  }

  // Ensure non-zero ceiling for scaling
  if (maxValue === 0) {
    maxValue = 10;
  } else {
    // Add 10% headroom
    maxValue = Math.ceil(maxValue * 1.1);
  }

  const paddingLeft = 45;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 35;
  const chartWidth = 700;
  const chartHeight = height;

  const innerWidth = chartWidth - paddingLeft - paddingRight;
  const innerHeight = chartHeight - paddingTop - paddingBottom;

  const getX = (index: number): number => {
    if (data.length <= 1) return paddingLeft + innerWidth / 2;
    return paddingLeft + (index / (data.length - 1)) * innerWidth;
  };

  const getY = (val: number): number => {
    return paddingTop + innerHeight - (val / maxValue) * innerHeight;
  };

  // Generate SVG path for a series
  const generatePath = (key: string): string => {
    if (data.length === 0) return '';
    return data
      .map((item, idx) => {
        const val = Number(item[key]) || 0;
        const x = getX(idx);
        const y = getY(val);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  // Y-axis ticks (4 intervals)
  const yTicks = [0, 0.33, 0.66, 1].map((pct) => Math.round(maxValue * pct));

  // Determine label step for X axis so they don't overlap
  const xLabelStep = Math.max(1, Math.ceil(data.length / 7));

  // Format date: '2026-11-27' -> '27 Nov'
  const formatDateLabel = (d: string): string => {
    if (!d) return '';
    const parts = d.split('-');
    if (parts.length !== 3) return d;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[parseInt(parts[1] || '1', 10) - 1] || '';
    return `${parseInt(parts[2] || '1', 10)} ${month}`;
  };

  return (
    <div className="w-full">
      {/* Legend */}
      <div className="mb-3 flex flex-wrap items-center justify-end gap-4 text-xs">
        {series.map((s) => (
          <div key={s.key} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.stroke }} />
            <span className="text-slate-600 font-medium">{s.label}</span>
          </div>
        ))}
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full h-auto overflow-visible select-none"
        >
          {/* Y Axis Grid lines */}
          {yTicks.map((tickVal, idx) => {
            const y = getY(tickVal);
            return (
              <g key={idx}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={chartWidth - paddingRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {valueFormatter(tickVal)}
                </text>
              </g>
            );
          })}

          {/* Lines for each series */}
          {series.map((s) => (
            <path
              key={s.key}
              d={generatePath(s.key)}
              fill="none"
              stroke={s.stroke}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* Interactive Hover Indicators */}
          {data.map((item, idx) => {
            const x = getX(idx);
            const isHovered = hoveredIndex === idx;

            return (
              <g key={idx}>
                {/* Invisible hover capture rect */}
                <rect
                  x={x - (innerWidth / data.length / 2 || 10)}
                  y={paddingTop}
                  width={innerWidth / data.length || 20}
                  height={innerHeight}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />

                {/* Vertical hover guide */}
                {isHovered && (
                  <line
                    x1={x}
                    y1={paddingTop}
                    x2={x}
                    y2={paddingTop + innerHeight}
                    stroke="#94A3B8"
                    strokeWidth={1}
                    strokeDasharray="2 2"
                  />
                )}

                {/* Circles on vertices */}
                {series.map((s) => {
                  const val = Number(item[s.key]) || 0;
                  const y = getY(val);
                  return (
                    <circle
                      key={s.key}
                      cx={x}
                      cy={y}
                      r={isHovered ? 4.5 : 2.5}
                      fill={s.stroke}
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                      className="transition-all duration-150 pointer-events-none"
                    />
                  );
                })}
              </g>
            );
          })}

          {/* X Axis Date labels */}
          {data.map((item, idx) => {
            if (idx % xLabelStep !== 0 && idx !== data.length - 1) return null;
            const x = getX(idx);
            return (
              <text
                key={idx}
                x={x}
                y={chartHeight - 8}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-sans"
              >
                {formatDateLabel(item.date)}
              </text>
            );
          })}
        </svg>

        {/* Hover Tooltip Overlay */}
        {hoveredIndex !== null && data[hoveredIndex] && (
          <div
            className="pointer-events-none absolute z-10 rounded-md border border-slate-200 bg-white/95 px-2.5 py-1.5 shadow-md backdrop-blur-sm text-xs transition-transform"
            style={{
              left: `${(getX(hoveredIndex) / chartWidth) * 100}%`,
              top: '10px',
              transform:
                hoveredIndex > data.length / 2
                  ? 'translateX(-110%)'
                  : 'translateX(10%)',
            }}
          >
            <div className="font-semibold text-slate-800 border-b border-slate-100 pb-1 mb-1">
              {formatDateLabel(data[hoveredIndex].date)}
            </div>
            {series.map((s) => (
              <div key={s.key} className="flex items-center justify-between gap-3 text-[11px]">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.stroke }} />
                  {s.label}:
                </span>
                <span className="font-semibold text-slate-900 font-mono">
                  {valueFormatter(Number(data[hoveredIndex]![s.key]) || 0)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
