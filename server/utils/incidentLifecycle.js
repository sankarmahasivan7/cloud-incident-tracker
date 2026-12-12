import { INCIDENT_STATUSES } from '../models/Incident.js';
import { ApiError } from './ApiError.js';

/**
 * Strict incident lifecycle transition table.
 * Allowed transitions:
 * - INVESTIGATING -> MITIGATED
 * - MITIGATED -> RESOLVED
 * RESOLVED is terminal and cannot transition to any other status.
 */
export const ALLOWED_INCIDENT_TRANSITIONS = Object.freeze({
  [INCIDENT_STATUSES.INVESTIGATING]: Object.freeze([INCIDENT_STATUSES.MITIGATED]),
  [INCIDENT_STATUSES.MITIGATED]: Object.freeze([INCIDENT_STATUSES.RESOLVED]),
  [INCIDENT_STATUSES.RESOLVED]: Object.freeze([]),
});

/**
 * Determine whether transitioning from `currentStatus` to `targetStatus` is permitted.
 * @param {string} currentStatus
 * @param {string} targetStatus
 * @returns {boolean}
 */
export const isValidIncidentTransition = (currentStatus, targetStatus) => {
  const allowedTargets = ALLOWED_INCIDENT_TRANSITIONS[currentStatus] || [];
  return allowedTargets.includes(targetStatus);
};

/**
 * Validate a lifecycle transition and throw a 409 Conflict ApiError when disallowed.
 * @param {string} currentStatus
 * @param {string} targetStatus
 */
export const assertValidIncidentTransition = (currentStatus, targetStatus) => {
  if (isValidIncidentTransition(currentStatus, targetStatus)) {
    return;
  }

  if (currentStatus === INCIDENT_STATUSES.RESOLVED) {
    throw new ApiError(
      409,
      `Invalid status transition: incident is already ${INCIDENT_STATUSES.RESOLVED} and cannot be transitioned to ${targetStatus}`
    );
  }

  if (currentStatus === targetStatus) {
    throw new ApiError(
      409,
      `Invalid status transition: incident is already in ${currentStatus} status`
    );
  }

  const allowedTargets = ALLOWED_INCIDENT_TRANSITIONS[currentStatus] || [];
  const allowedLabel = allowedTargets.length ? allowedTargets.join(', ') : 'none';

  throw new ApiError(
    409,
    `Invalid status transition from ${currentStatus} to ${targetStatus}. Allowed next status: ${allowedLabel}`
  );
};
