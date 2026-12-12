import Incident, { INCIDENT_STATUSES } from '../models/Incident.js';
import PostMortem from '../models/PostMortem.js';
import { USER_ROLES } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const POST_MORTEM_POPULATE = [
  {
    path: 'incident',
    select: 'incidentId title severity status affectedServices detectedAt resolvedAt',
  },
  { path: 'createdBy', select: 'name email role' },
];

/**
 * Create a post-mortem report for a RESOLVED incident (one report per incident).
 * @param {{ incidentId: string, payload: object, userId: string }} input
 */
export const createPostMortem = async ({ incidentId, payload, userId }) => {
  const [incident, existingPostMortem] = await Promise.all([
    Incident.findById(incidentId).select('_id incidentId status').lean(),
    PostMortem.exists({ incident: incidentId }),
  ]);

  if (!incident) {
    throw new ApiError(404, 'Incident not found');
  }

  if (incident.status !== INCIDENT_STATUSES.RESOLVED) {
    throw new ApiError(
      409,
      `Post-mortem reports can only be created for RESOLVED incidents (current status: ${incident.status})`
    );
  }

  if (existingPostMortem) {
    throw new ApiError(
      409,
      'A post-mortem report already exists for this incident'
    );
  }

  const postMortem = await PostMortem.create({
    incident: incidentId,
    summary: payload.summary,
    rootCause: payload.rootCause,
    businessImpact: payload.businessImpact,
    resolutionSteps: payload.resolutionSteps,
    lessonsLearned: payload.lessonsLearned,
    preventiveActions: payload.preventiveActions,
    createdBy: userId,
  });

  await postMortem.populate(POST_MORTEM_POPULATE);
  return postMortem;
};

/**
 * List post-mortem reports with pagination and optional createdAt UTC date filtering.
 * @param {object} query
 */
export const listPostMortems = async (query) => {
  const { page, limit, startDate, endDate, sortOrder } = query;

  const filter = {};
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = startDate;
    if (endDate) filter.createdAt.$lte = endDate;
  }

  const skip = (page - 1) * limit;
  const sortDirection = sortOrder === 'asc' ? 1 : -1;

  const [postMortems, total] = await Promise.all([
    PostMortem.find(filter)
      .select('-__v')
      .sort({ createdAt: sortDirection })
      .skip(skip)
      .limit(limit)
      .populate(POST_MORTEM_POPULATE)
      .lean(),
    PostMortem.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    postMortems,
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
 * Retrieve a post-mortem report by its MongoDB ObjectId.
 * @param {string} id
 */
export const getPostMortemById = async (id) => {
  const postMortem = await PostMortem.findById(id)
    .select('-__v')
    .populate(POST_MORTEM_POPULATE)
    .lean();

  if (!postMortem) {
    throw new ApiError(404, 'Post-mortem report not found');
  }

  return postMortem;
};

/**
 * Retrieve a post-mortem report by its associated incident ID.
 * @param {string} incidentId
 */
export const getPostMortemByIncidentId = async (incidentId) => {
  const [incidentExists, postMortem] = await Promise.all([
    Incident.exists({ _id: incidentId }),
    PostMortem.findOne({ incident: incidentId })
      .select('-__v')
      .populate(POST_MORTEM_POPULATE)
      .lean(),
  ]);

  if (!incidentExists) {
    throw new ApiError(404, 'Incident not found');
  }

  if (!postMortem) {
    throw new ApiError(404, 'Post-mortem report not found for this incident');
  }

  return postMortem;
};

/**
 * Update an existing post-mortem report (ADMIN or original report creator only).
 * @param {{ id: string, updates: object, actingUser: { id: string, role: string } }} input
 */
export const updatePostMortem = async ({ id, updates, actingUser }) => {
  const existing = await PostMortem.findById(id).select('_id createdBy').lean();

  if (!existing) {
    throw new ApiError(404, 'Post-mortem report not found');
  }

  const isOwner = existing.createdBy.toString() === actingUser.id;
  if (actingUser.role !== USER_ROLES.ADMIN && !isOwner) {
    throw new ApiError(
      403,
      'Forbidden: only an ADMIN or the report creator can update this post-mortem'
    );
  }

  const safeUpdates = {};
  if (updates.summary !== undefined) safeUpdates.summary = updates.summary;
  if (updates.rootCause !== undefined) safeUpdates.rootCause = updates.rootCause;
  if (updates.businessImpact !== undefined) {
    safeUpdates.businessImpact = updates.businessImpact;
  }
  if (updates.resolutionSteps !== undefined) {
    safeUpdates.resolutionSteps = updates.resolutionSteps;
  }
  if (updates.lessonsLearned !== undefined) {
    safeUpdates.lessonsLearned = updates.lessonsLearned;
  }
  if (updates.preventiveActions !== undefined) {
    safeUpdates.preventiveActions = updates.preventiveActions;
  }

  const updated = await PostMortem.findByIdAndUpdate(
    id,
    { $set: safeUpdates },
    { returnDocument: 'after', runValidators: true }
  )
    .select('-__v')
    .populate(POST_MORTEM_POPULATE)
    .lean();

  return updated;
};
