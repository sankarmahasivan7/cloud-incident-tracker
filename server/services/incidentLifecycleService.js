import Incident, { INCIDENT_STATUSES } from '../models/Incident.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidIncidentTransition } from '../utils/incidentLifecycle.js';
import { INCIDENT_DETAIL_POPULATE } from '../utils/incidentPopulate.js';

const buildMonotonicUtcTimestamp = (incident) => {
  const detectedMs = incident.detectedAt instanceof Date ? incident.detectedAt.getTime() : 0;
  const mitigatedMs = incident.mitigatedAt instanceof Date ? incident.mitigatedAt.getTime() : 0;
  return new Date(Math.max(Date.now(), detectedMs, mitigatedMs));
};

/**
 * Transition an incident's lifecycle status atomically using optimistic conditional matching.
 * Prevents stale updates, duplicate timestamps, and orphan history entries under concurrency.
 * @param {{ id: string, status: string, comment?: string|null, userId: string }} input
 */
export const transitionIncidentStatus = async ({ id, status: targetStatus, comment, userId }) => {
  const currentIncident = await Incident.findById(id)
    .select('_id incidentId status detectedAt mitigatedAt resolvedAt')
    .lean();

  if (!currentIncident) {
    throw new ApiError(404, 'Incident not found');
  }

  assertValidIncidentTransition(currentIncident.status, targetStatus);

  const transitionTimestamp = buildMonotonicUtcTimestamp(currentIncident);

  const atomicFilter = {
    _id: id,
    status: currentIncident.status,
  };

  const setFields = {
    status: targetStatus,
  };

  if (targetStatus === INCIDENT_STATUSES.MITIGATED) {
    atomicFilter.mitigatedAt = null;
    setFields.mitigatedAt = transitionTimestamp;
  } else if (targetStatus === INCIDENT_STATUSES.RESOLVED) {
    atomicFilter.resolvedAt = null;
    setFields.resolvedAt = transitionTimestamp;
  }

  const historyEntry = {
    previousStatus: currentIncident.status,
    newStatus: targetStatus,
    changedBy: userId,
    changedAt: transitionTimestamp,
    comment: comment ?? null,
  };

  const updatedIncident = await Incident.findOneAndUpdate(
    atomicFilter,
    {
      $set: setFields,
      $push: { statusHistory: historyEntry },
    },
    { returnDocument: 'after', runValidators: true }
  )
    .select('-__v')
    .populate(INCIDENT_DETAIL_POPULATE)
    .lean();

  if (!updatedIncident) {
    const latest = await Incident.findById(id).select('_id status').lean();
    if (!latest) {
      throw new ApiError(404, 'Incident not found');
    }

    throw new ApiError(
      409,
      `Concurrent modification conflict: incident is currently ${latest.status} and cannot transition from ${currentIncident.status} to ${targetStatus}`
    );
  }

  return updatedIncident;
};

/**
 * Retrieve chronological lifecycle activity history for an incident.
 * @param {string} id
 */
export const getIncidentHistory = async (id) => {
  const incident = await Incident.findById(id)
    .select('_id incidentId status statusHistory')
    .populate('statusHistory.changedBy', 'name email role')
    .lean();

  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  const history = [...(incident.statusHistory || [])].sort(
    (a, b) => new Date(a.changedAt).getTime() - new Date(b.changedAt).getTime()
  );

  return {
    incidentId: incident.incidentId,
    currentStatus: incident.status,
    history,
  };
};
