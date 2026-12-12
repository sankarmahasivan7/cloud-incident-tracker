import {
  getDashboardAnalytics,
  getIncidentTrends,
  getMttrAnalytics,
  getServiceAnalytics,
  getSeverityAnalytics,
  getStatusAnalytics,
} from '../services/analyticsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getDashboard = asyncHandler(async (req, res) => {
  const analytics = await getDashboardAnalytics(req.validatedQuery ?? req.query);
  res.status(200).json({
    success: true,
    data: analytics,
  });
});

export const getMttr = asyncHandler(async (req, res) => {
  const analytics = await getMttrAnalytics(req.validatedQuery ?? req.query);
  res.status(200).json({
    success: true,
    data: analytics,
  });
});

export const getSeverityMetrics = asyncHandler(async (req, res) => {
  const analytics = await getSeverityAnalytics(req.validatedQuery ?? req.query);
  res.status(200).json({
    success: true,
    data: analytics,
  });
});

export const getStatusMetrics = asyncHandler(async (req, res) => {
  const analytics = await getStatusAnalytics(req.validatedQuery ?? req.query);
  res.status(200).json({
    success: true,
    data: analytics,
  });
});

export const getServiceMetrics = asyncHandler(async (req, res) => {
  const analytics = await getServiceAnalytics(req.validatedQuery ?? req.query);
  res.status(200).json({
    success: true,
    data: analytics,
  });
});

export const getTrends = asyncHandler(async (req, res) => {
  const analytics = await getIncidentTrends(req.validatedQuery ?? req.query);
  res.status(200).json({
    success: true,
    data: analytics,
  });
});
