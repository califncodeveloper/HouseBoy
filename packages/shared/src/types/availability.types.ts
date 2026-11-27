import type { AvailabilityExceptionTypeValue } from '../enums/availability-exception.enum';

export interface WorkingPeriodDto {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
}

export interface DayAvailabilityDto {
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  dayName: string;   // Sunday, Monday, etc.
  isEnabled: boolean;
  periods: WorkingPeriodDto[];
}

export interface WorkerWeeklyAvailabilityDto {
  workerProfileId: string;
  isAvailable: boolean; // WorkerProfile.isAvailable master toggle
  schedule: DayAvailabilityDto[];
  updatedAt: string | null;
}

export interface WorkerAvailabilityExceptionDto {
  id: string;
  workerProfileId: string;
  exceptionDate: string; // YYYY-MM-DD
  exceptionType: AvailabilityExceptionTypeValue;
  startTime: string | null; // HH:mm or null for full-day
  endTime: string | null;   // HH:mm or null for full-day
  reason: string | null;
  createdAt: string;
}

export interface WorkerAvailabilityOverviewDto {
  workerProfileId: string;
  isAvailable: boolean;
  weeklySchedule: DayAvailabilityDto[];
  exceptions: WorkerAvailabilityExceptionDto[];
}
