import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../models/Incident.js';
import {
  objectIdSchema,
  parseBoundedInteger,
  requiredString,
  sortOrderSchema,
} from './commonValidators.js';

const titleSchema = requiredString('Title')
  .trim()
  .min(3, 'Incident title must be at least 3 characters')
  .max(200, 'Incident title cannot exceed 200 characters');

const descriptionSchema = requiredString('Description')
  .trim()
  .min(10, 'Incident description must be at least 10 characters')
  .max(5000, 'Incident description cannot exceed 5000 characters');

export const severitySchema = requiredString('Severity')
  .trim()
  .toUpperCase()
  .pipe(
    z.enum(INCIDENT_SEVERITIES, {
      error: 'Severity must be one of SEV-1, SEV-2, SEV-3, or SEV-4',
    })
  );

export const incidentStatusSchema = requiredString('Status')
  .trim()
  .toUpperCase()
  .pipe(
    z.enum(Object.values(INCIDENT_STATUSES), {
      error: 'Status must be INVESTIGATING, MITIGATED, or RESOLVED',
    })
  );

const affectedServicesSchema = z
  .array(objectIdSchema('Service ID'), {
    error: (issue) =>
      issue.input === undefined
        ? 'Affected services are required'
        : 'Affected services must be an array of service IDs',
  })
  .min(1, 'At least one affected service is required')
  .max(50, 'Cannot associate more than 50 services with a single incident')
  .transform((ids) => [...new Set(ids)]);

export const incidentIdParamSchema = z.object({
  id: objectIdSchema('Incident ID'),
});

export const createIncidentSchema = z.strictObject({
  title: titleSchema,
  description: descriptionSchema,
  severity: severitySchema,
  affectedServices: affectedServicesSchema,
  assignedTo: objectIdSchema('Assigned user ID').nullable().optional(),
});

export const updateIncidentSchema = z
  .strictObject({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    severity: severitySchema.optional(),
    affectedServices: affectedServicesSchema.optional(),
    assignedTo: objectIdSchema('Assigned user ID').nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export const transitionIncidentStatusSchema = z.object({
  status: incidentStatusSchema,
  comment: z
    .string({ error: 'Comment must be a string' })
    .trim()
    .min(1, 'Comment cannot be empty when provided')
    .max(1000, 'Comment cannot exceed 1000 characters')
    .nullable()
    .optional()
    .transform((value) => value ?? null),
});

export const listIncidentsQuerySchema = z.object({
  page: parseBoundedInteger('page', { min: 1, max: 10000, fallback: 1 }),
  limit: parseBoundedInteger('limit', { min: 1, max: 100, fallback: 10 }),
  severity: severitySchema.optional(),
  status: z
    .string({ error: 'Status filter must be a string' })
    .trim()
    .toUpperCase()
    .pipe(
      z.enum(Object.values(INCIDENT_STATUSES), {
        error: 'Status must be INVESTIGATING, MITIGATED, or RESOLVED',
      })
    )
    .optional(),
  service: objectIdSchema('Service ID').optional(),
  serviceId: objectIdSchema('Service ID').optional(),
  assignedTo: objectIdSchema('Assigned user ID').optional(),
  search: z.string({ error: 'Search query must be a string' }).trim().max(100).optional(),
  sortOrder: sortOrderSchema,
});
