import crypto from 'node:crypto';

/**
 * Generate a human-readable, collision-resistant incident identifier.
 * Format: INC-YYYYMMDD-XXXXXX (UTC date prefix + 6 uppercase hex characters).
 * @param {Date} [referenceDate=new Date()] - Timestamp used for the date prefix.
 * @returns {string}
 */
export const generateIncidentId = (referenceDate = new Date()) => {
  const datePart = referenceDate.toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `INC-${datePart}-${randomPart}`;
};
