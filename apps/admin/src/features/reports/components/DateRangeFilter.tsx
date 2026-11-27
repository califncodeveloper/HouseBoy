import React, { useState } from 'react';
import {
  Calendar,
  Download,
  RefreshCw,
  FileSpreadsheet,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { ReportDatePreset, ReportDateRange, ReportExportType } from '@house-boy/shared';

export interface DateRangeFilterProps {
  preset: ReportDatePreset;
  startDate: string;
  endDate: string;
  onPresetChange: (preset: ReportDatePreset) => void;
  onCustomRangeChange: (startDate: string, endDate: string) => void;
  onRefresh: () => void;
  isFetching: boolean;
  onExport: (type: ReportExportType) => void;
  isExporting: boolean;
  resolvedRange?: ReportDateRange;
}

export const DateRangeFilter: React.FC<DateRangeFilterProps> = ({
  preset,
  startDate,
  endDate,
  onPresetChange,
  onCustomRangeChange,
  onRefresh,
  isFetching,
  onExport,
  isExporting,
  resolvedRange,
}) => {
  const [customStart, setCustomStart] = useState(startDate);
  const [customEnd, setCustomEnd] = useState(endDate);
  const [customError, setCustomError] = useState<string | null>(null);

  const presetLabels: Record<ReportDatePreset, string> = {
    today: 'Today',
    last_7_days: 'Last 7 Days',
    last_30_days: 'Last 30 Days',
    this_month: 'This Month',
    previous_month: 'Previous Month',
    custom: 'Custom Range',
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customStart || !customEnd) {
      setCustomError('Please choose both start and end dates.');
      return;
    }
    if (customStart > customEnd) {
      setCustomError('Start date must not be later than end date.');
      return;
    }
    setCustomError(null);
    onCustomRangeChange(customStart, customEnd);
  };

  return (
    <div className="space-y-3 rounded-lg border border-[#E1E5EA] bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Preset Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              'today',
              'last_7_days',
              'last_30_days',
              'this_month',
              'previous_month',
              'custom',
            ] as ReportDatePreset[]
          ).map((p) => {
            const isActive = preset === p;
            return (
              <Button
                key={p}
                type="button"
                variant={isActive ? 'default' : 'outline'}
                size="sm"
                onClick={() => onPresetChange(p)}
                className={`h-8 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#1746A2] text-white hover:bg-[#123680]'
                    : 'text-slate-600 hover:text-slate-900 border-slate-200'
                }`}
              >
                {presetLabels[p]}
              </Button>
            );
          })}
        </div>

        {/* Action Controls: Refresh & Export */}
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isFetching}
            className="h-8 gap-1.5 text-xs text-slate-600 hover:text-slate-900"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          {/* Export Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                disabled={isExporting}
                className="h-8 gap-1.5 bg-[#1746A2] hover:bg-[#123680] text-xs text-white"
              >
                <Download className={`h-3.5 w-3.5 ${isExporting ? 'animate-bounce' : ''}`} />
                <span>Export CSV</span>
                <ChevronDown className="h-3 w-3 opacity-80" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => onExport('bookings')} className="gap-2 text-xs">
                <FileSpreadsheet className="h-4 w-4 text-[#1746A2]" />
                Export Bookings CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onExport('revenue')} className="gap-2 text-xs">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Export Revenue CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onExport('services')} className="gap-2 text-xs">
                <FileSpreadsheet className="h-4 w-4 text-purple-600" />
                Export Category Share CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onExport('workers')} className="gap-2 text-xs">
                <FileSpreadsheet className="h-4 w-4 text-amber-600" />
                Export Worker Performance CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onExport('registrations')} className="gap-2 text-xs">
                <FileSpreadsheet className="h-4 w-4 text-blue-600" />
                Export Registrations CSV
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Custom Date Range Picker (shown when custom is selected) */}
      {preset === 'custom' && (
        <form
          onSubmit={handleApplyCustom}
          className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100"
        >
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Calendar className="h-3.5 w-3.5 text-[#1746A2]" />
            <span>From:</span>
            <input
              type="date"
              value={customStart}
              onChange={(e) => {
                setCustomStart(e.target.value);
                setCustomError(null);
              }}
              className="h-8 rounded-md border border-slate-200 px-2 text-xs font-mono text-slate-800 focus:border-[#1746A2] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span>To:</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => {
                setCustomEnd(e.target.value);
                setCustomError(null);
              }}
              className="h-8 rounded-md border border-slate-200 px-2 text-xs font-mono text-slate-800 focus:border-[#1746A2] focus:outline-none"
            />
          </div>

          <Button type="submit" size="sm" className="h-8 text-xs bg-slate-800 hover:bg-slate-900 text-white">
            Apply Custom Range
          </Button>

          {customError && (
            <div className="flex items-center gap-1 text-xs text-red-600">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{customError}</span>
            </div>
          )}
        </form>
      )}

      {/* Active Timezone & Date Range Label */}
      {resolvedRange && (
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-50">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-700">Reporting Period:</span>
            <Badge variant="outline" className="font-mono text-[11px] text-[#1746A2] bg-blue-50/50">
              {resolvedRange.startDate} to {resolvedRange.endDate} ({resolvedRange.daysCount} {resolvedRange.daysCount === 1 ? 'day' : 'days'})
            </Badge>
          </div>
          <span className="text-[11px] text-slate-400">
            Business Timezone: <strong className="font-medium text-slate-600">Asia/Kolkata (UTC+05:30)</strong>
          </span>
        </div>
      )}
    </div>
  );
};
