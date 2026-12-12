import { apiClient } from './apiClient.js';

/**
 * Query the backend readiness endpoint.
 * @returns {Promise<object>} Health payload returned by GET /api/health.
 */
export const fetchHealthStatus = async () => {
  const response = await apiClient.get('/health');
  return response.data;
};
