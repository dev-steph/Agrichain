// src/services/fispService.js
import apiClient from './apiClient';

export const fispService = {
  eligibilityCheck: (nrcNumber) => apiClient.post('/api/v1/fisp/eligibility-check', { nrcNumber }),
  generateVoucher: (data) => apiClient.post('/api/v1/fisp/vouchers/generate', data),
  redeemVoucher: (id, data = {}) => apiClient.post(`/api/v1/fisp/vouchers/${id}/redeem`, data),
  getVoucher: (id) => apiClient.get(`/api/v1/fisp/vouchers/${id}`),
  listVouchers: (params = {}) => apiClient.get('/api/v1/fisp/vouchers', { params }),
  listCycles: () => apiClient.get('/api/v1/fisp/cycles'),
};
