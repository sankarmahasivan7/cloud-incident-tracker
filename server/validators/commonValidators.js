import mongoose from 'mongoose';
import { z } from 'zod';

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

export const requiredString = (label) =>
  z.string({
    error: (issue) =>
      issue.input === undefined ? `${label} is required` : `${label} must be a string`,
  });

export const objectIdSchema = (label) =>
  requiredString(label)
    .trim()
    .refine((value) => mongoose.isValidObjectId(value), `Invalid ${label.toLowerCase()} format`);

export const parseBoundedInteger = (label, { min, max, fallback }) =>
  z.preprocess(
    (value) => {
      if (value === undefined) {
        return fallback;
      }
      if (typeof value === 'string' && value.trim() === '') {
        return Number.NaN;
      }
      return Number(value);
    },
    z
      .number({ error: `${label} must be a valid integer` })
      .int(`${label} must be an integer`)
      .min(min, `${label} must be at least ${min}`)
      .max(max, `${label} cannot exceed ${max}`)
  );

export const sortOrderSchema = z
  .string({ error: 'sortOrder must be a string' })
  .trim()
  .toLowerCase()
  .pipe(z.enum(['asc', 'desc'], { error: 'sortOrder must be asc or desc' }))
  .default('desc');

/**
 * Parse a date-only (`YYYY-MM-DD`) or ISO-8601 datetime string strictly into a UTC Date.
 * Returns null if invalid.
 * @param {unknown} rawValue
 * @param {{ isEndDate?: boolean }} [options]
 * @returns {Date|null}
 */
export const parseStrictUtcDate = (rawValue, { isEndDate = false } = {}) => {
  if (typeof rawValue !== 'string') {
    return null;
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    return null;
  }

  const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number.parseInt(dateOnlyMatch[1], 10);
    const month = Number.parseInt(dateOnlyMatch[2], 10);
    const day = Number.parseInt(dateOnlyMatch[3], 10);

    const utcMs = isEndDate
      ? Date.UTC(year, month - 1, day, 23, 59, 59, 999)
      : Date.UTC(year, month - 1, day, 0, 0, 0, 0);
    const candidate = new Date(utcMs);

    if (
      candidate.getUTCFullYear() !== year ||
      candidate.getUTCMonth() !== month - 1 ||
      candidate.getUTCDate() !== day
    ) {
      return null;
    }

    return candidate;
  }

  if (!ISO_DATETIME_REGEX.test(trimmed)) {
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
};

export const optionalUtcDateSchema = (label, { isEndDate = false } = {}) =>
  z.preprocess(
    (val) => {
      if (val === undefined) {
        return undefined;
      }
      const parsed = parseStrictUtcDate(val, { isEndDate });
      return parsed ?? Symbol.for('invalid-date');
    },
    z
      .date({
        error: `${label} must be a valid UTC ISO date (YYYY-MM-DD or ISO-8601 datetime)`,
      })
      .optional()
  );
