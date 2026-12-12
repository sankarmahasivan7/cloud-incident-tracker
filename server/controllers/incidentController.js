import {
  getIncidentHistory,
  transitionIncidentStatus,
} from '../services/incidentLifecycleService.js';
import {
  createIncident,
  deleteIncident,
  getIncidentById,
  listIncidents,
  updateIncident,
} from '../services/incidentService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const postIncident = asyncHandler(async (req, res) => {
  const incident = await createIncident({
    payload: req.body,
    reportedByUserId: req.user.id,
  });

  res.status(201).json({
    success: true,
    message: 'Incident created successfully',
    data: { incident },
  });
});

export const getIncidents = asyncHandler(async (req, res) => {
  const result = await listIncidents(req.query);

  res.status(200).json({
    success: true,
    count: result.incidents.length,
    pagination: result.pagination,
    data: { incidents: result.incidents },
  });
});

export const getIncident = asyncHandler(async (req, res) => {
  const incident = await getIncidentById(req.params.id);

  res.status(200).json({
    success: true,
    data: { incident },
  });
});

export const patchIncident = asyncHandler(async (req, res) => {
  const incident = await updateIncident({
    id: req.params.id,
    updates: req.body,
  });

  res.status(200).json({
    success: true,
    message: 'Incident updated successfully',
    data: { incident },
  });
});

export const removeIncident = asyncHandler(async (req, res) => {
  const deleted = await deleteIncident(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Incident deleted successfully',
    data: deleted,
  });
});

export const patchIncidentStatus = asyncHandler(async (req, res) => {
  const incident = await transitionIncidentStatus({
    id: req.params.id,
    status: req.body.status,
    comment: req.body.comment,
    userId: req.user.id,
  });

  res.status(200).json({
    success: true,
    message: `Incident status transitioned to ${incident.status}`,
    data: { incident },
  });
});

export const getIncidentHistoryHandler = asyncHandler(async (req, res) => {
  const result = await getIncidentHistory(req.params.id);

  res.status(200).json({
    success: true,
    count: result.history.length,
    data: result,
  });
});
