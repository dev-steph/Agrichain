// src/services/analyticsService.js
import apiClient from './apiClient';

export const analyticsService = {
  getDashboard: () => apiClient.get('/api/v1/analytics/dashboard'),
  getFarmerStats: () => apiClient.get('/api/v1/analytics/farmers/stats'),
  getFispSummary: () => apiClient.get('/api/v1/analytics/fisp/summary'),
  getRegions: () => apiClient.get('/api/v1/analytics/regions'),
};
