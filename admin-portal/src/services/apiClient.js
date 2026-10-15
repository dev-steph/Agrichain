// src/services/apiClient.js
// Axios instance that auto-attaches Bearer header and retries on 401.

import axios from 'axios';
import {
  getAccessToken,
  setAccessToken,
  refreshAccessToken,
  logout,
} from './authService';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

const apiClient = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor — inject Bearer token ─────────────────────────────────
apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor — handle 401 with one silent refresh ─────────────────
let _refreshing = false;
let _pendingQueue = [];

function processQueue(error) {
  _pendingQueue.forEach(({ resolve, reject }) =>
    error ? reject(error) : resolve()
  );
  _pendingQueue = [];
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (_refreshing) {
        // Queue concurrent requests while refresh is in flight
        return new Promise((resolve, reject) => {
          _pendingQueue.push({ resolve, reject });
        }).then(() => apiClient(originalRequest));
      }

      originalRequest._retry = true;
      _refreshing = true;

      const ok = await refreshAccessToken();
      _refreshing = false;

      if (ok) {
        processQueue(null);
        const newToken = getAccessToken();
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      } else {
        processQueue(new Error('Session expired.'));
        await logout();
        // Redirect to login — the AuthContext will react to the cleared token
        window.location.href = '/login';
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
