import { z } from 'zod';
import { SERVICE_ENVIRONMENTS } from '../models/Service.js';
import {
  objectIdSchema,
  parseBoundedInteger,
  requiredString,
  sortOrderSchema,
} from './commonValidators.js';
import { incidentStatusSchema, severitySchema } from './incidentValidators.js';

const nameSchema = requiredString('Service name')
  .trim()
  .min(2, 'Service name must be at least 2 characters')
  .max(100, 'Service name cannot exceed 100 characters');

const descriptionSchema = requiredString('Service description')
  .trim()
  .min(5, 'Service description must be at least 5 characters')
  .max(1000, 'Service description cannot exceed 1000 characters');

const environmentSchema = requiredString('Environment')
  .trim()
  .toUpperCase()
  .pipe(
    z.enum(Object.values(SERVICE_ENVIRONMENTS), {
      error: 'Environment must be PRODUCTION, STAGING, or DEVELOPMENT',
    })
  );

const ownerSchema = requiredString('Service owner')
  .trim()
  .min(2, 'Service owner must be at least 2 characters')
  .max(100, 'Service owner cannot exceed 100 characters');

export const serviceIdParamSchema = z.object({
  id: objectIdSchema('Service ID'),
});

export const createServiceSchema = z.strictObject({
  name: nameSchema,
  description: descriptionSchema,
  environment: environmentSchema.default(SERVICE_ENVIRONMENTS.PRODUCTION),
  owner: ownerSchema,
});

export const updateServiceSchema = z
  .strictObject({
    name: nameSchema.optional(),
    description: descriptionSchema.optional(),
    environment: environmentSchema.optional(),
    owner: ownerSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export const listServicesQuerySchema = z.object({
  page: parseBoundedInteger('page', { min: 1, max: 10000, fallback: 1 }),
  limit: parseBoundedInteger('limit', { min: 1, max: 100, fallback: 10 }),
  environment: environmentSchema.optional(),
  search: z.string({ error: 'Search query must be a string' }).trim().max(100).optional(),
  sortBy: z
    .string({ error: 'sortBy must be a string' })
    .trim()
    .pipe(z.enum(['createdAt', 'name'], { error: 'sortBy must be createdAt or name' }))
    .default('createdAt'),
  sortOrder: sortOrderSchema,
});

export const serviceIncidentsQuerySchema = z.object({
  page: parseBoundedInteger('page', { min: 1, max: 10000, fallback: 1 }),
  limit: parseBoundedInteger('limit', { min: 1, max: 100, fallback: 10 }),
  severity: severitySchema.optional(),
  status: incidentStatusSchema.optional(),
  sortOrder: sortOrderSchema,
});
