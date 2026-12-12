import {
  createService,
  deleteService,
  getServiceById,
  listServiceIncidents,
  listServices,
  updateService,
} from '../services/serviceService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const postService = asyncHandler(async (req, res) => {
  const service = await createService(req.body);

  res.status(201).json({
    success: true,
    message: 'Service registered successfully',
    data: { service },
  });
});

export const getServices = asyncHandler(async (req, res) => {
  const result = await listServices(req.query);

  res.status(200).json({
    success: true,
    count: result.services.length,
    pagination: result.pagination,
    data: { services: result.services },
  });
});

export const getService = asyncHandler(async (req, res) => {
  const service = await getServiceById(req.params.id);

  res.status(200).json({
    success: true,
    data: { service },
  });
});

export const patchService = asyncHandler(async (req, res) => {
  const service = await updateService({
    id: req.params.id,
    updates: req.body,
  });

  res.status(200).json({
    success: true,
    message: 'Service updated successfully',
    data: { service },
  });
});

export const removeService = asyncHandler(async (req, res) => {
  const deleted = await deleteService(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Service deleted successfully',
    data: deleted,
  });
});

export const getServiceIncidents = asyncHandler(async (req, res) => {
  const result = await listServiceIncidents({
    id: req.params.id,
    query: req.query,
  });

  res.status(200).json({
    success: true,
    count: result.incidents.length,
    pagination: result.pagination,
    data: {
      service: result.service,
      incidents: result.incidents,
    },
  });
});
