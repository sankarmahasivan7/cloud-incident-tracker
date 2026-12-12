import { cleanQueryParams } from '../utils/formatters.js';
import { apiClient } from './apiClient.js';

export const fetchPostMortems = async (params = {}) => {
  const { data } = await apiClient.get('/postmortems', {
    params: cleanQueryParams(params),
  });
  return {
    postMortems: data.data.postMortems,
    pagination: data.pagination,
  };
};

export const fetchPostMortemById = async (id) => {
  const { data } = await apiClient.get(`/postmortems/${id}`);
  return data.data.postMortem;
};

export const fetchPostMortemByIncidentId = async (incidentId) => {
  const { data } = await apiClient.get(`/incidents/${incidentId}/postmortem`);
  return data.data.postMortem;
};

export const createPostMortem = async (incidentId, payload) => {
  const { data } = await apiClient.post(`/incidents/${incidentId}/postmortem`, payload);
  return data.data.postMortem;
};

export const updatePostMortem = async (id, payload) => {
  const { data } = await apiClient.patch(`/postmortems/${id}`, payload);
  return data.data.postMortem;
};
