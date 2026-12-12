import Incident, { INCIDENT_STATUSES } from '../models/Incident.js';
import PostMortem from '../models/PostMortem.js';
import Service from '../models/Service.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';
import {
  INCIDENT_BASE_POPULATE,
  INCIDENT_DETAIL_POPULATE,
} from '../utils/incidentPopulate.js';

/**
 * Validate referenced Service and User documents in parallel without N+1 queries.
 * @param {{ affectedServices?: string[], assignedTo?: string|null }} refs
 */
const validateIncidentReferences = async ({ affectedServices, assignedTo }) => {
  const checks = [];

  if (Array.isArray(affectedServices)) {
    checks.push(
      Service.find({ _id: { $in: affectedServices } })
        .select('_id')
        .lean()
        .then((foundServices) => {
          if (foundServices.length !== affectedServices.length) {
            const foundSet = new Set(foundServices.map((s) => s._id.toString()));
            const missingServiceIds = affectedServices.filter((id) => !foundSet.has(id));
            throw new ApiError(404, 'One or more affected services do not exist', {
              missingServiceIds,
            });
          }
        })
    );
  }

  if (assignedTo !== undefined && assignedTo !== null) {
    checks.push(
      User.exists({ _id: assignedTo }).then((exists) => {
        if (!exists) {
          throw new ApiError(404, 'Assigned engineer does not exist');
        }
      })
    );
  }

  if (checks.length > 0) {
    await Promise.all(checks);
  }
};

/**
 * Create a new production incident in INVESTIGATING state.
 * @param {{ payload: object, reportedByUserId: string }} input
 */
export const createIncident = async ({ payload, reportedByUserId }) => {
  await validateIncidentReferences({
    affectedServices: payload.affectedServices,
    assignedTo: payload.assignedTo,
  });

  const incident = await Incident.create({
    title: payload.title,
    description: payload.description,
    severity: payload.severity,
    affectedServices: payload.affectedServices,
    assignedTo: payload.assignedTo ?? null,
    reportedBy: reportedByUserId,
    status: INCIDENT_STATUSES.INVESTIGATING,
  });

  await incident.populate(INCIDENT_BASE_POPULATE);
  return incident;
};

/**
 * List incidents with pagination, filtering, search, and creation-date sorting.
 * @param {object} query
 */
export const listIncidents = async (query) => {
  const {
    page,
    limit,
    severity,
    status,
    service,
    serviceId,
    assignedTo,
    search,
    sortOrder,
  } = query;

  const filter = {};

  if (severity) {
    filter.severity = severity;
  }

  if (status) {
    filter.status = status;
  }

  const targetServiceId = service || serviceId;
  if (targetServiceId) {
    filter.affectedServices = targetServiceId;
  }

  if (assignedTo) {
    filter.assignedTo = assignedTo;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: regex }, { incidentId: regex }];
  }

  const skip = (page - 1) * limit;
  const sortDirection = sortOrder === 'asc' ? 1 : -1;

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .select('-__v -statusHistory')
      .sort({ createdAt: sortDirection })
      .skip(skip)
      .limit(limit)
      .populate(INCIDENT_BASE_POPULATE)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  const incidentIds = incidents.map((item) => item._id);
  const completedReports = incidentIds.length
    ? await PostMortem.find({ incident: { $in: incidentIds } })
        .select('incident')
        .lean()
    : [];
  const completedIncidentIds = new Set(
    completedReports.map((report) => report.incident.toString())
  );

  const enrichedIncidents = incidents.map((item) => ({
    ...item,
    postMortemCompleted: completedIncidentIds.has(item._id.toString()),
  }));

  const totalPages = Math.ceil(total / limit);

  return {
    incidents: enrichedIncidents,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1 && total > 0,
    },
  };
};

/**
 * Retrieve a single incident by MongoDB ObjectId with populated references
 * and lightweight post-mortem completion status.
 * @param {string} id
 */
export const getIncidentById = async (id) => {
  const [incident, existingPostMortem] = await Promise.all([
    Incident.findById(id)
      .select('-__v')
      .populate(INCIDENT_DETAIL_POPULATE)
      .lean(),
    PostMortem.findOne({ incident: id }).select('_id').lean(),
  ]);

  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  return {
    ...incident,
    postMortemCompleted: Boolean(existingPostMortem),
    postMortemId: existingPostMortem ? existingPostMortem._id.toString() : null,
  };
};

/**
 * Update permitted incident fields without altering lifecycle status or protected metadata.
 * @param {{ id: string, updates: object }} input
 */
export const updateIncident = async ({ id, updates }) => {
  await validateIncidentReferences({
    affectedServices: updates.affectedServices,
    assignedTo: updates.assignedTo,
  });

  const safeUpdates = {};
  if (updates.title !== undefined) safeUpdates.title = updates.title;
  if (updates.description !== undefined) safeUpdates.description = updates.description;
  if (updates.severity !== undefined) safeUpdates.severity = updates.severity;
  if (updates.affectedServices !== undefined) {
    safeUpdates.affectedServices = updates.affectedServices;
  }
  if (updates.assignedTo !== undefined) safeUpdates.assignedTo = updates.assignedTo;

  const updatedIncident = await Incident.findByIdAndUpdate(
    id,
    { $set: safeUpdates },
    { returnDocument: 'after', runValidators: true }
  )
    .select('-__v')
    .populate(INCIDENT_DETAIL_POPULATE)
    .lean();

  if (!updatedIncident) {
    throw new ApiError(404, 'Incident not found');
  }

  return updatedIncident;
};

/**
 * Delete an incident only if it exists and has no associated post-mortem report.
 * @param {string} id
 */
export const deleteIncident = async (id) => {
  const [incident, hasPostMortem] = await Promise.all([
    Incident.findById(id).select('_id incidentId').lean(),
    PostMortem.exists({ incident: id }),
  ]);

  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  if (hasPostMortem) {
    throw new ApiError(
      409,
      'Cannot delete incident with an associated post-mortem report'
    );
  }

  await Incident.deleteOne({ _id: id });
  return { deletedId: id, incidentId: incident.incidentId };
};
