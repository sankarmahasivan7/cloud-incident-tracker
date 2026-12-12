import { cleanQueryParams } from '../utils/formatters.js';
import { apiClient } from './apiClient.js';

export const fetchServices = async (params = {}) => {
  const { data } = await apiClient.get('/services', {
    params: cleanQueryParams(params),
  });
  return {
    services: data.data.services,
    pagination: data.pagination,
  };
};

export const fetchServiceById = async (id) => {
  const { data } = await apiClient.get(`/services/${id}`);
  return data.data.service;
};

export const fetchServiceIncidents = async (id, params = {}) => {
  const { data } = await apiClient.get(`/services/${id}/incidents`, {
    params: cleanQueryParams(params),
  });
  return {
    service: data.data.service,
    incidents: data.data.incidents,
    pagination: data.pagination,
  };
};

export const createService = async (payload) => {
  const { data } = await apiClient.post('/services', payload);
  return data.data.service;
};

export const updateService = async (id, payload) => {
  const { data } = await apiClient.patch(`/services/${id}`, payload);
  return data.data.service;
};

export const deleteService = async (id) => {
  const { data } = await apiClient.delete(`/services/${id}`);
  return data.data;
};
