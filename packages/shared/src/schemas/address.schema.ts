import { z } from 'zod';

export const INDIAN_PIN_CODE_REGEX = /^[1-9][0-9]{5}$/;

export const createCustomerAddressSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, { message: 'Address label is required' })
      .max(50, { message: 'Address label must not exceed 50 characters' })
      .default('Home'),
    recipientName: z
      .string()
      .trim()
      .min(2, { message: 'Recipient name must be at least 2 characters' })
      .max(100),
    recipientPhone: z
      .string()
      .trim()
      .min(7, { message: 'Valid recipient phone is required' })
      .max(20),
    addressLine1: z
      .string()
      .trim()
      .min(5, { message: 'Address line 1 must be at least 5 characters' })
      .max(255),
    addressLine2: z.string().trim().max(255).optional(),
    landmark: z.string().trim().max(150).optional(),
    city: z.string().trim().min(2, { message: 'City is required' }).max(100),
    state: z.string().trim().min(2, { message: 'State is required' }).max(100),
    postalCode: z
      .string()
      .trim()
      .regex(INDIAN_PIN_CODE_REGEX, { message: 'Valid 6-digit Indian PIN code is required' }),
    // Pin from the map picker; null clears a saved pin on update.
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    countryCode: z.string().trim().length(2).optional().default('IN'),
    isDefault: z.boolean().optional().default(false),
  })
  .strict();

export type CreateCustomerAddressInput = z.infer<typeof createCustomerAddressSchema>;

export const updateCustomerAddressSchema = createCustomerAddressSchema.partial().strict();

export type UpdateCustomerAddressInput = z.infer<typeof updateCustomerAddressSchema>;

export const addressIdParamsSchema = z.object({
  id: z.string().trim().uuid({ message: 'Valid address ID (UUID) is required' }),
});

export type AddressIdParams = z.infer<typeof addressIdParamsSchema>;
