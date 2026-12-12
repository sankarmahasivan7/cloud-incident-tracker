import { z } from 'zod';
import {
  objectIdSchema,
  optionalUtcDateSchema,
  parseBoundedInteger,
  requiredString,
  sortOrderSchema,
} from './commonValidators.js';

const summarySchema = requiredString('Summary')
  .trim()
  .min(10, 'Summary must be at least 10 characters')
  .max(5000, 'Summary cannot exceed 5000 characters');

const rootCauseSchema = requiredString('Root cause')
  .trim()
  .min(10, 'Root cause must be at least 10 characters')
  .max(5000, 'Root cause cannot exceed 5000 characters');

const businessImpactSchema = requiredString('Business impact')
  .trim()
  .min(5, 'Business impact must be at least 5 characters')
  .max(3000, 'Business impact cannot exceed 3000 characters');

const resolutionStepsSchema = requiredString('Resolution steps')
  .trim()
  .min(5, 'Resolution steps must be at least 5 characters')
  .max(5000, 'Resolution steps cannot exceed 5000 characters');

const lessonsLearnedSchema = requiredString('Lessons learned')
  .trim()
  .min(5, 'Lessons learned must be at least 5 characters')
  .max(5000, 'Lessons learned cannot exceed 5000 characters');

const preventiveActionsSchema = requiredString('Preventive actions')
  .trim()
  .min(5, 'Preventive actions must be at least 5 characters')
  .max(5000, 'Preventive actions cannot exceed 5000 characters');

export const postMortemIdParamSchema = z.object({
  id: objectIdSchema('Post-mortem ID'),
});

export const createPostMortemSchema = z.strictObject({
  summary: summarySchema,
  rootCause: rootCauseSchema,
  businessImpact: businessImpactSchema,
  resolutionSteps: resolutionStepsSchema,
  lessonsLearned: lessonsLearnedSchema,
  preventiveActions: preventiveActionsSchema,
});

export const updatePostMortemSchema = z
  .strictObject({
    summary: summarySchema.optional(),
    rootCause: rootCauseSchema.optional(),
    businessImpact: businessImpactSchema.optional(),
    resolutionSteps: resolutionStepsSchema.optional(),
    lessonsLearned: lessonsLearnedSchema.optional(),
    preventiveActions: preventiveActionsSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one updatable field must be provided',
  });

export const listPostMortemsQuerySchema = z
  .object({
    page: parseBoundedInteger('page', { min: 1, max: 10000, fallback: 1 }),
    limit: parseBoundedInteger('limit', { min: 1, max: 100, fallback: 10 }),
    startDate: optionalUtcDateSchema('startDate', { isEndDate: false }),
    endDate: optionalUtcDateSchema('endDate', { isEndDate: true }),
    sortOrder: sortOrderSchema,
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.startDate.getTime() <= data.endDate.getTime();
      }
      return true;
    },
    {
      message: 'startDate cannot be later than endDate',
      path: ['startDate'],
    }
  );
