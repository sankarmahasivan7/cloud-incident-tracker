import {
  createPostMortem,
  getPostMortemById,
  getPostMortemByIncidentId,
  listPostMortems,
  updatePostMortem,
} from '../services/postMortemService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const postIncidentPostMortem = asyncHandler(async (req, res) => {
  const postMortem = await createPostMortem({
    incidentId: req.params.id,
    payload: req.body,
    userId: req.user.id,
  });

  res.status(201).json({
    success: true,
    message: 'Post-mortem report created successfully',
    data: { postMortem },
  });
});

export const getIncidentPostMortem = asyncHandler(async (req, res) => {
  const postMortem = await getPostMortemByIncidentId(req.params.id);

  res.status(200).json({
    success: true,
    data: { postMortem },
  });
});

export const getPostMortems = asyncHandler(async (req, res) => {
  const result = await listPostMortems(req.validatedQuery ?? req.query);

  res.status(200).json({
    success: true,
    count: result.postMortems.length,
    pagination: result.pagination,
    data: { postMortems: result.postMortems },
  });
});

export const getPostMortem = asyncHandler(async (req, res) => {
  const postMortem = await getPostMortemById(req.params.id);

  res.status(200).json({
    success: true,
    data: { postMortem },
  });
});

export const patchPostMortem = asyncHandler(async (req, res) => {
  const postMortem = await updatePostMortem({
    id: req.params.id,
    updates: req.body,
    actingUser: req.user,
  });

  res.status(200).json({
    success: true,
    message: 'Post-mortem report updated successfully',
    data: { postMortem },
  });
});
