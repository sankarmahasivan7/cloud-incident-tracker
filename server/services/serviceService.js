import mongoose from 'mongoose';
import Incident, { INCIDENT_STATUSES } from '../models/Incident.js';
import Service from '../models/Service.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/escapeRegex.js';

const EMPTY_IMPACT = Object.freeze({
  totalIncidents: 0,
  activeIncidents: 0,
  resolvedIncidents: 0,
  criticalIncidents: 0,
  mostRecentIncident: null,
});

const buildExactCaseInsensitiveRegex = (value) =>
  new RegExp(`^${escapeRegex(value)}$`, 'i');

/**
 * Compute operational incident impact counts and most recent incident for one or more services
 * in a single MongoDB aggregation pipeline (avoiding N+1 queries).
 * @param {Array<string|mongoose.Types.ObjectId>} serviceIds
 * @returns {Promise<Map<string, object>>}
 */
const getServiceImpactMap = async (serviceIds) => {
  if (!serviceIds.length) {
    return new Map();
  }

  const objectIds = serviceIds.map((id) => new mongoose.Types.ObjectId(id));

  const rows = await Incident.aggregate([
    { $match: { affectedServices: { $in: objectIds } } },
    { $unwind: '$affectedServices' },
    { $match: { affectedServices: { $in: objectIds } } },
    { $sort: { detectedAt: -1, createdAt: -1 } },
    {
      $group: {
        _id: '$affectedServices',
        totalIncidents: { $sum: 1 },
        activeIncidents: {
          $sum: {
            $cond: [
              {
                $in: [
                  '$status',
                  [INCIDENT_STATUSES.INVESTIGATING, INCIDENT_STATUSES.MITIGATED],
                ],
              },
              1,
              0,
            ],
          },
        },
        resolvedIncidents: {
          $sum: {
            $cond: [{ $eq: ['$status', INCIDENT_STATUSES.RESOLVED] }, 1, 0],
          },
        },
        criticalIncidents: {
          $sum: {
            $cond: [{ $eq: ['$severity', 'SEV-1'] }, 1, 0],
          },
        },
        mostRecentIncident: {
          $first: {
            _id: '$_id',
            incidentId: '$incidentId',
            title: '$title',
            severity: '$severity',
            status: '$status',
            detectedAt: '$detectedAt',
          },
        },
      },
    },
  ]);

  const impactMap = new Map();
  for (const row of rows) {
    impactMap.set(row._id.toString(), {
      totalIncidents: row.totalIncidents,
      activeIncidents: row.activeIncidents,
      resolvedIncidents: row.resolvedIncidents,
      criticalIncidents: row.criticalIncidents,
      mostRecentIncident: row.mostRecentIncident || null,
    });
  }

  return impactMap;
};

/**
 * Register a new microservice while preventing duplicate service names (case-insensitive).
 * @param {{ name: string, description: string, environment: string, owner: string }} payload
 */
export const createService = async ({ name, description, environment, owner }) => {
  const duplicate = await Service.exists({
    name: buildExactCaseInsensitiveRegex(name),
  });
  if (duplicate) {
    throw new ApiError(409, 'A service with this name already exists');
  }

  const service = await Service.create({
    name,
    description,
    environment,
    owner,
  });

  return service;
};

/**
 * List microservices with pagination, environment filter, name search, and impact statistics.
 * @param {object} query
 */
export const listServices = async (query) => {
  const { page, limit, environment, search, sortBy, sortOrder } = query;

  const filter = {};

  if (environment) {
    filter.environment = environment;
  }

  if (search) {
    filter.name = new RegExp(escapeRegex(search), 'i');
  }

  const skip = (page - 1) * limit;
  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const sortField = sortBy === 'name' ? 'name' : 'createdAt';

  const [services, total] = await Promise.all([
    Service.find(filter)
      .select('-__v')
      .sort({ [sortField]: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    Service.countDocuments(filter),
  ]);

  const impactMap = await getServiceImpactMap(services.map((s) => s._id));
  const servicesWithImpact = services.map((service) => ({
    ...service,
    impact: impactMap.get(service._id.toString()) || { ...EMPTY_IMPACT },
  }));

  const totalPages = Math.ceil(total / limit);

  return {
    services: servicesWithImpact,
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
 * Retrieve a single microservice with its operational impact statistics.
 * @param {string} id
 */
export const getServiceById = async (id) => {
  const [service, impactMap] = await Promise.all([
    Service.findById(id).select('-__v').lean(),
    getServiceImpactMap([id]),
  ]);

  if (!service) {
    throw new ApiError(404, 'Service not found');
  }

  return {
    ...service,
    impact: impactMap.get(id) || { ...EMPTY_IMPACT },
  };
};

/**
 * Update permitted microservice fields while enforcing unique service names.
 * @param {{ id: string, updates: object }} input
 */
export const updateService = async ({ id, updates }) => {
  if (updates.name !== undefined) {
    const duplicate = await Service.exists({
      _id: { $ne: id },
      name: buildExactCaseInsensitiveRegex(updates.name),
    });
    if (duplicate) {
      throw new ApiError(409, 'A service with this name already exists');
    }
  }

  const safeUpdates = {};
  if (updates.name !== undefined) safeUpdates.name = updates.name;
  if (updates.description !== undefined) safeUpdates.description = updates.description;
  if (updates.environment !== undefined) safeUpdates.environment = updates.environment;
  if (updates.owner !== undefined) safeUpdates.owner = updates.owner;

  const updatedService = await Service.findByIdAndUpdate(
    id,
    { $set: safeUpdates },
    { returnDocument: 'after', runValidators: true }
  )
    .select('-__v')
    .lean();

  if (!updatedService) {
    throw new ApiError(404, 'Service not found');
  }

  return updatedService;
};

/**
 * Delete a microservice only when no incidents reference it, preserving historical integrity.
 * @param {string} id
 */
export const deleteService = async (id) => {
  const [service, referencingIncidentCount] = await Promise.all([
    Service.findById(id).select('_id name').lean(),
    Incident.countDocuments({ affectedServices: id }),
  ]);

  if (!service) {
    throw new ApiError(404, 'Service not found');
  }

  if (referencingIncidentCount > 0) {
    throw new ApiError(
      409,
      `Cannot delete service "${service.name}" because it is referenced by ${referencingIncidentCount} incident(s)`,
      { referencingIncidentCount }
    );
  }

  await Service.deleteOne({ _id: id });
  return { deletedId: id, name: service.name };
};

/**
 * List incidents associated with a microservice, filtered by severity/status and sorted by detection date.
 * Returns concise incident records without unnecessary nested population.
 * @param {{ id: string, query: object }} input
 */
export const listServiceIncidents = async ({ id, query }) => {
  const service = await Service.findById(id)
    .select('_id name environment owner')
    .lean();

  if (!service) {
    throw new ApiError(404, 'Service not found');
  }

  const { page, limit, severity, status, sortOrder } = query;
  const filter = { affectedServices: id };

  if (severity) {
    filter.severity = severity;
  }

  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const sortDirection = sortOrder === 'asc' ? 1 : -1;

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .select(
        'incidentId title description severity status affectedServices reportedBy assignedTo detectedAt mitigatedAt resolvedAt createdAt updatedAt'
      )
      .sort({ detectedAt: sortDirection, createdAt: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    service,
    incidents,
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
