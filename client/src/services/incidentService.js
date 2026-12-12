import { cleanQueryParams } from '../utils/formatters.js';
import { apiClient } from './apiClient.js';

export const fetchIncidents = async (params = {}) => {
  const { data } = await apiClient.get('/incidents', {
    params: cleanQueryParams(params),
  });
  return {
    incidents: data.data.incidents,
    pagination: data.pagination,
  };
};

export const fetchIncidentById = async (id) => {
  const { data } = await apiClient.get(`/incidents/${id}`);
  return data.data.incident;
};

export const createIncident = async (payload) => {
  const { data } = await apiClient.post('/incidents', payload);
  return data.data.incident;
};

export const updateIncident = async (id, payload) => {
  const { data } = await apiClient.patch(`/incidents/${id}`, payload);
  return data.data.incident;
};

export const transitionIncidentStatus = async (id, payload) => {
  const { data } = await apiClient.patch(`/incidents/${id}/status`, payload);
  return data.data.incident;
};

export const fetchIncidentHistory = async (id) => {
  const { data } = await apiClient.get(`/incidents/${id}/history`);
  return data.data;
};

export const deleteIncident = async (id) => {
  const { data } = await apiClient.delete(`/incidents/${id}`);
  return data.data;
};
