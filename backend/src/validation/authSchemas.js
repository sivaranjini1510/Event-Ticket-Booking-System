import { z } from 'zod';

const email = z.string().trim().toLowerCase().regex(
  /^[A-Z0-9._%+-]+@gmail\.com$/i,
  'Email address must end with @gmail.com',
);

export const registrationSchema = z.object({
  name: z.string().trim().min(2, 'Name must be between 2 and 50 characters').max(50, 'Name must be between 2 and 50 characters'),
  email,
  password: z.string()
    .min(8, 'Password must be between 8 and 64 characters')
    .max(64, 'Password must be between 8 and 64 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one digit')
    .regex(/[^A-Za-z0-9\s]/, 'Password must contain at least one special character')
    .regex(/^\S+$/, 'Password must not contain spaces'),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(64, 'Password is invalid'),
});
