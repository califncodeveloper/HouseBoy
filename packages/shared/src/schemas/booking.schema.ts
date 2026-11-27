import { z } from 'zod';
import { BookingStatus } from '../enums/booking-status.enum';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_SLOT_REGEX = /^([01]\d|2[0-3]):(00|30)$/;

export const createBookingSchema = z
  .object({
    serviceId: z.string().trim().min(1, { message: 'Service ID or slug is required' }).max(80),
    addressId: z.string().trim().uuid({ message: 'Valid customer address ID is required' }),
    scheduledDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, { message: 'scheduledDate must be in YYYY-MM-DD format' }),
    scheduledTimeSlot: z
      .string()
      .trim()
      .regex(TIME_SLOT_REGEX, { message: 'scheduledTimeSlot must be in HH:mm format (00 or 30 min)' }),
    quantity: z.coerce
      .number()
      .int({ message: 'Quantity must be a whole number' })
      .min(1, { message: 'Quantity must be at least 1' })
      .max(24, { message: 'Quantity cannot exceed 24' })
      .optional(),
    customerInstructions: z
      .string()
      .trim()
      .max(1000, { message: 'Customer instructions must not exceed 1000 characters' })
      .optional(),
  })
  .strict();

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const getAvailableSlotsQuerySchema = z.object({
  serviceId: z.string().trim().min(1, { message: 'serviceId is required' }).max(80),
  date: z
    .string()
    .trim()
    .regex(DATE_REGEX, { message: 'date must be in YYYY-MM-DD format' }),
  addressId: z.string().trim().uuid({ message: 'Valid addressId (UUID) is required' }).optional(),
  quantity: z.coerce.number().int().min(1).max(24).optional(),
});

export type GetAvailableSlotsQuery = z.infer<typeof getAvailableSlotsQuerySchema>;

export const getAvailableDatesQuerySchema = z.object({
  serviceId: z.string().trim().min(1, { message: 'serviceId is required' }).max(80),
  days: z.coerce
    .number()
    .int({ message: 'days must be an integer' })
    .min(1, { message: 'days must be at least 1' })
    .max(30, { message: 'days cannot exceed 30' })
    .optional()
    .default(14),
  startDate: z
    .string()
    .trim()
    .regex(DATE_REGEX, { message: 'startDate must be in YYYY-MM-DD format' })
    .optional(),
  addressId: z.string().trim().uuid({ message: 'Valid addressId (UUID) is required' }).optional(),
});

export type GetAvailableDatesQuery = z.infer<typeof getAvailableDatesQuerySchema>;

export const validateBookingScheduleSchema = z
  .object({
    serviceId: z.string().trim().min(1, { message: 'Service ID or slug is required' }).max(80),
    addressId: z.string().trim().uuid({ message: 'Valid customer address ID is required' }),
    scheduledDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, { message: 'scheduledDate must be in YYYY-MM-DD format' }),
    scheduledTimeSlot: z
      .string()
      .trim()
      .regex(TIME_SLOT_REGEX, { message: 'scheduledTimeSlot must be in HH:mm format (00 or 30 min)' }),
    quantity: z.coerce
      .number()
      .int({ message: 'Quantity must be a whole number' })
      .min(1, { message: 'Quantity must be at least 1' })
      .max(24, { message: 'Quantity cannot exceed 24' })
      .optional(),
  })
  .strict();

export type ValidateBookingScheduleInput = z.infer<typeof validateBookingScheduleSchema>;

export const bookingReviewSchema = validateBookingScheduleSchema.extend({
  customerInstructions: z
    .string()
    .trim()
    .max(1000, { message: 'Customer instructions must not exceed 1000 characters' })
    .optional(),
});

export type BookingReviewInput = z.infer<typeof bookingReviewSchema>;

export const getBookingsQuerySchema = z.object({
  page: z
    .string()
    .optional()
    .default('1')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val >= 1, {
      message: 'Page must be a positive integer greater than or equal to 1',
    }),
  limit: z
    .string()
    .optional()
    .default('20')
    .transform((val) => parseInt(val, 10))
    .refine((val) => !isNaN(val) && val >= 1 && val <= 50, {
      message: 'Limit must be an integer between 1 and 50',
    }),
  filter: z.enum(['upcoming', 'in_progress', 'completed', 'cancelled', 'all']).optional().default('all'),
  status: z.nativeEnum(BookingStatus).optional(),
  search: z.string().trim().max(100).optional(),
  serviceId: z.string().trim().uuid({ message: 'Valid serviceId (UUID) is required' }).optional(),
  date: z
    .string()
    .trim()
    .regex(DATE_REGEX, { message: 'date must be in YYYY-MM-DD format' })
    .optional(),
});

export type GetBookingsQuery = z.infer<typeof getBookingsQuerySchema>;

export const getEligibleWorkersQuerySchema = z.object({
  serviceId: z.string().trim().uuid({ message: 'Valid serviceId (UUID) is required' }),
  bookingId: z.string().trim().uuid({ message: 'Valid bookingId (UUID) is required' }).optional(),
});

export type GetEligibleWorkersQuery = z.infer<typeof getEligibleWorkersQuerySchema>;

export const bookingIdParamsSchema = z.object({
  id: z.string().trim().uuid({ message: 'Valid booking ID (UUID) is required' }),
});

export type BookingIdParams = z.infer<typeof bookingIdParamsSchema>;

export const cancelBookingSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(3, { message: 'Cancellation reason must be at least 3 characters' })
      .max(500, { message: 'Cancellation reason must not exceed 500 characters' })
      .optional(),
  })
  .strict();

export type CancelBookingInput = z.infer<typeof cancelBookingSchema>;

export const rescheduleBookingSchema = z
  .object({
    scheduledDate: z
      .string()
      .trim()
      .regex(DATE_REGEX, { message: 'scheduledDate must be in YYYY-MM-DD format' }),
    scheduledTimeSlot: z
      .string()
      .trim()
      .regex(TIME_SLOT_REGEX, { message: 'scheduledTimeSlot must be in HH:mm format (00 or 30 min)' }),
    reason: z
      .string()
      .trim()
      .min(3, { message: 'Reschedule reason must be at least 3 characters' })
      .max(255, { message: 'Reschedule reason must not exceed 255 characters' })
      .optional(),
  })
  .strict();

export type RescheduleBookingInput = z.infer<typeof rescheduleBookingSchema>;

export const updateBookingStatusSchema = z
  .object({
    status: z.nativeEnum(BookingStatus),
    reason: z.string().trim().max(255).optional(),
  })
  .strict();

export type UpdateBookingStatusInput = z.infer<typeof updateBookingStatusSchema>;

export const assignWorkerSchema = z
  .object({
    workerProfileId: z
      .string()
      .trim()
      .uuid({ message: 'Valid workerProfileId (UUID) is required' })
      .optional(),
    expiresInMinutes: z.coerce.number().int().min(5).max(1440).optional().default(30),
  })
  .strict();

export type AssignWorkerInput = z.infer<typeof assignWorkerSchema>;

export const rejectOfferSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(3, { message: 'Rejection reason must be at least 3 characters' })
      .max(255, { message: 'Rejection reason must not exceed 255 characters' }),
  })
  .strict();

export type RejectOfferInput = z.infer<typeof rejectOfferSchema>;
