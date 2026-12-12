import { cleanQueryParams } from '../utils/formatters.js';
import { apiClient } from './apiClient.js';

export const fetchDashboardAnalytics = async (params = {}) => {
  const { data } = await apiClient.get('/analytics/dashboard', {
    params: cleanQueryParams(params),
  });
  return data.data;
};

export const fetchSeverityAnalytics = async (params = {}) => {
  const { data } = await apiClient.get('/analytics/severity', {
    params: cleanQueryParams(params),
  });
  return data.data;
};

export const fetchStatusAnalytics = async (params = {}) => {
  const { data } = await apiClient.get('/analytics/status', {
    params: cleanQueryParams(params),
  });
  return data.data;
};

export const fetchServiceAnalytics = async (params = {}) => {
  const { data } = await apiClient.get('/analytics/services', {
    params: cleanQueryParams(params),
  });
  return data.data;
};

export const fetchIncidentTrends = async (params = {}) => {
  const { data } = await apiClient.get('/analytics/trends', {
    params: cleanQueryParams(params),
  });
  return data.data;
};
