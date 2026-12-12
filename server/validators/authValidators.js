import { z } from 'zod';

const requiredString = (label) =>
  z.string({
    error: (issue) =>
      issue.input === undefined ? `${label} is required` : `${label} must be a string`,
  });

const nameSchema = requiredString('Name')
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name cannot exceed 100 characters');

const emailSchema = requiredString('Email')
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address');

export const strongPasswordSchema = requiredString('Password')
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password cannot exceed 72 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character');

export const registerSchema = z.strictObject({
  name: nameSchema,
  email: emailSchema,
  password: strongPasswordSchema,
  // Accepted solely to detect and reject privilege escalation attempts in service layer
  role: z.string({ error: 'Role must be a string' }).trim().optional(),
});

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: requiredString('Password')
    .min(1, 'Password is required')
    .max(72, 'Password cannot exceed 72 characters'),
});

export const adminBootstrapSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: strongPasswordSchema,
});
