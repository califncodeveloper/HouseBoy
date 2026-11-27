import React from 'react';
import { BookingStatus } from '@house-boy/shared';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const STATUS_CONFIG: Record<
  BookingStatus,
  { label: string; className: string }
> = {
  [BookingStatus.PENDING]: {
    label: 'Pending',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  [BookingStatus.CONFIRMED]: {
    label: 'Confirmed',
    className: 'bg-blue-50 text-[#1746A2] border-blue-200',
  },
  [BookingStatus.ASSIGNED]: {
    label: 'Assigned',
    className: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  [BookingStatus.ACCEPTED]: {
    label: 'Accepted',
    className: 'bg-cyan-50 text-cyan-800 border-cyan-200',
  },
  [BookingStatus.IN_PROGRESS]: {
    label: 'In Progress',
    className: 'bg-orange-50 text-[#C25E00] border-orange-200',
  },
  [BookingStatus.COMPLETED]: {
    label: 'Completed',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  [BookingStatus.CANCELLED]: {
    label: 'Cancelled',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
};

interface BookingStatusBadgeProps {
  status: BookingStatus | string;
  className?: string;
}

export const BookingStatusBadge: React.FC<BookingStatusBadgeProps> = ({ status, className }) => {
  const config = STATUS_CONFIG[status as BookingStatus] ?? {
    label: String(status).replace('_', ' '),
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <Badge
      variant="outline"
      className={cn('font-medium capitalize whitespace-nowrap', config.className, className)}
    >
      {config.label}
    </Badge>
  );
};
