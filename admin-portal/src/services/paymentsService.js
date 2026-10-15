// src/services/paymentsService.js
import apiClient from './apiClient';

export const paymentsService = {
  getPrices: () => apiClient.get('/api/v1/payments/prices'),
  updatePrice: (data) => apiClient.put('/api/v1/payments/prices', data),
  calculate: (data) => apiClient.post('/api/v1/payments/calculate', data),
  initiate: (data) => apiClient.post('/api/v1/payments/initiate', data),
  bulk: (data) => apiClient.post('/api/v1/payments/bulk', data),
  history: (params = {}) => apiClient.get('/api/v1/payments/history', { params }),
  queue: () => apiClient.get('/api/v1/payments/queue'),
  summary: () => apiClient.get('/api/v1/payments/summary'),
  get: (id) => apiClient.get(`/api/v1/payments/${id}`),
  approve: (id) => apiClient.put(`/api/v1/payments/${id}/approve`),
  reject: (id, reason) => apiClient.put(`/api/v1/payments/${id}/reject`, { reason }),
  markReady: (id) => apiClient.put(`/api/v1/payments/${id}/ready`),
  complete: (id, data = {}) => apiClient.put(`/api/v1/payments/${id}/complete`, data),
  approveBatch: (batchId) => apiClient.post(`/api/v1/payments/batch/${batchId}/approve`),
  batchApprove: (paymentIds) => apiClient.post('/api/v1/payments/batch-approve', { paymentIds }),
};
