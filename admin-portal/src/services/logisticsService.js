// src/services/logisticsService.js
import apiClient from './apiClient';

export const logisticsService = {
  scheduleDelivery: (data) => apiClient.post('/api/v1/logistics/deliveries', data),
  logCheckpoint: (id, data) => apiClient.post(`/api/v1/logistics/deliveries/${id}/checkpoints`, data),
  trackByQr: (qr) => apiClient.get(`/api/v1/logistics/tracking/${encodeURIComponent(qr)}`),
  listDeliveries: (params = {}) => apiClient.get('/api/v1/logistics/deliveries', { params }),
  getStorageInventory: (id) => apiClient.get(`/api/v1/logistics/storage/${id}/inventory`),
  listStorage: () => apiClient.get('/api/v1/logistics/storage'),
  listTrucks: () => apiClient.get('/api/v1/logistics/trucks'),
};
