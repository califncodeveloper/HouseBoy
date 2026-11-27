import { z } from 'zod';
import { UserRole } from '../enums/user-role.enum';

/**
 * Basic Zod registration validation schema
 */
export const userRegistrationSchema = z.object({
  fullName: z
    .string()
    .min(2, { message: 'Full name must be at least 2 characters long' })
    .max(100, { message: 'Full name must not exceed 100 characters' }),
  email: z
    .string()
    .email({ message: 'Invalid email address' }),
  password: z
    .string()
    .min(8, { message: 'Password must be at least 8 characters long' })
    .max(100, { message: 'Password must not exceed 100 characters' }),
  phone: z
    .string()
    .min(7, { message: 'Phone number must be at least 7 digits' })
    .max(20, { message: 'Phone number must not exceed 20 digits' })
    .optional(),
  role: z
    .nativeEnum(UserRole, {
      errorMap: () => ({ message: 'Role must be customer, worker, or admin' }),
    })
    .default(UserRole.CUSTOMER),
});

export type UserRegistrationInput = z.infer<typeof userRegistrationSchema>;

/**
 * Basic Zod login validation schema
 */
export const userLoginSchema = z.object({
  email: z.string().email({ message: 'Invalid email address' }),
  password: z.string().min(1, { message: 'Password is required' }),
});

export type UserLoginInput = z.infer<typeof userLoginSchema>;
