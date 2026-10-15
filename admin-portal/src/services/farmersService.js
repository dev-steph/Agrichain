// src/services/farmersService.js
import apiClient from './apiClient';

export const farmersService = {
  list: (params = {}) => apiClient.get('/api/v1/farmers/list', { params }),
  register: (data) => apiClient.post('/api/v1/farmers/register', data),
  getById: (id) => apiClient.get(`/api/v1/farmers/${id}`),
  update: (id, data) => apiClient.put(`/api/v1/farmers/${id}`, data),
  remove: (id) => apiClient.delete(`/api/v1/farmers/${id}`),
  getFarms: (id) => apiClient.get(`/api/v1/farmers/${id}/farms`),
  addFarm: (id, data) => apiClient.post(`/api/v1/farmers/${id}/farms`, data),
  addProductionRecord: (id, data) => apiClient.post(`/api/v1/farmers/${id}/production-records`, data),
};
