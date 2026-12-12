import { apiClient } from './apiClient.js';

export const fetchAssignableUsers = async () => {
  const { data } = await apiClient.get('/users/assignable');
  return data.data.users;
};

export const fetchUsers = async () => {
  const { data } = await apiClient.get('/users');
  return data.data.users;
};

export const updateUserRole = async (id, role) => {
  const { data } = await apiClient.patch(`/users/${id}/role`, { role });
  return data.data.user;
};
