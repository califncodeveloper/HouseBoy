export const AvailabilityExceptionType = {
  LEAVE: 'leave',
  UNAVAILABLE: 'unavailable',
  CUSTOM_HOURS: 'custom_hours',
} as const;

export type AvailabilityExceptionTypeValue =
  (typeof AvailabilityExceptionType)[keyof typeof AvailabilityExceptionType];
