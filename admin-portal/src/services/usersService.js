// src/services/usersService.js
import apiClient from './apiClient';

export const usersService = {
  list: (params = {}) => apiClient.get('/api/v1/users/list', { params }),
  updateRole: (id, role) => apiClient.put(`/api/v1/users/${id}/role`, { role }),
  delete: (id) => apiClient.delete(`/api/v1/users/${id}`),
  create: (data) => apiClient.post('/api/v1/users/create', data),
  /** Create farmer registry rows for login accounts with role Farmer that are missing them */
  syncFarmers: () => apiClient.post('/api/v1/users/sync-farmers'),
};
