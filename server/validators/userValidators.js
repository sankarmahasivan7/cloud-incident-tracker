import mongoose from 'mongoose';
import { z } from 'zod';
import { USER_ROLES } from '../models/User.js';

export const userIdParamSchema = z.object({
  id: z
    .string({
      error: (issue) =>
        issue.input === undefined ? 'User ID is required' : 'User ID must be a string',
    })
    .trim()
    .refine((value) => mongoose.isValidObjectId(value), 'Invalid user ID format'),
});

export const updateUserRoleSchema = z.object({
  role: z
    .string({
      error: (issue) =>
        issue.input === undefined ? 'Role is required' : 'Role must be a string',
    })
    .trim()
    .toUpperCase()
    .pipe(
      z.enum(Object.values(USER_ROLES), {
        error: 'Role must be either ADMIN or ENGINEER',
      })
    ),
});
