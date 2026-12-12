import { z } from 'zod';
import { objectIdSchema, optionalUtcDateSchema } from './commonValidators.js';
import { severitySchema } from './incidentValidators.js';

export const analyticsFilterQuerySchema = z
  .object({
    startDate: optionalUtcDateSchema('startDate', { isEndDate: false }),
    endDate: optionalUtcDateSchema('endDate', { isEndDate: true }),
    severity: severitySchema.optional(),
    serviceId: objectIdSchema('Service ID').optional(),
    service: objectIdSchema('Service ID').optional(),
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
