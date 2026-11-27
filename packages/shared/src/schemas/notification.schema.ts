import { z } from 'zod';
import { DeviceType } from '../enums/notification.enum';

export const registerDeviceSchema = z.object({
  fcmToken: z
    .string({ required_error: 'FCM token is required' })
    .trim()
    .min(1, 'FCM token cannot be empty')
    .max(255, 'FCM token must not exceed 255 characters'),
  deviceType: z.nativeEnum(DeviceType, {
    errorMap: () => ({ message: 'Device type must be ios, android, or web' }),
  }),
  appVersion: z.string().trim().max(30).optional(),
});

export const notificationPaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  unreadOnly: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((val) => {
      if (val === true || val === 'true') return true;
      if (val === false || val === 'false') return false;
      return undefined;
    }),
});

export const notificationIdParamsSchema = z.object({
  id: z.string().trim().uuid({ message: 'Valid notification ID is required' }),
});

export const deviceIdParamsSchema = z.object({
  id: z.string().trim().uuid({ message: 'Valid device ID is required' }),
});

export type RegisterDeviceInput = z.infer<typeof registerDeviceSchema>;
export type NotificationPaginationInput = z.infer<typeof notificationPaginationSchema>;
