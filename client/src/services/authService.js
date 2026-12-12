import { apiClient } from './apiClient.js';

export const registerRequest = async (payload) => {
  const { data } = await apiClient.post('/auth/register', payload);
  return data.data;
};

export const loginRequest = async (payload) => {
  const { data } = await apiClient.post('/auth/login', payload);
  return data.data;
};

export const fetchCurrentUser = async () => {
  const { data } = await apiClient.get('/auth/me');
  return data.data.user;
};
