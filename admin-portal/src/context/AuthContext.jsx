// src/context/AuthContext.jsx
// Provides auth state (user, isLoading, isLoggedIn) app-wide.
// On mount attempts a silent refresh so page reloads don't force re-login.

import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  login as svcLogin,
  logout as svcLogout,
  refreshAccessToken,
  hasSavedSession,
  getAccessToken,
} from '../services/authService';
import apiClient from '../services/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true); // true until session check done

  // Fetch the current user profile from /auth/me
  const fetchMe = useCallback(async () => {
    try {
      const res = await apiClient.get('/auth/me');
      setUser(res.data);
    } catch (_) {
      setUser(null);
    }
  }, []);

  // On first render: try to restore session from the saved refresh token
  useEffect(() => {
    async function restoreSession() {
      if (hasSavedSession()) {
        const ok = await refreshAccessToken();
        if (ok) {
          await fetchMe();
        }
      }
      setIsLoading(false);
    }
    restoreSession();
  }, [fetchMe]);

  const login = useCallback(async (email, password, role) => {
    const userData = await svcLogin(email, password, role);
    setUser(userData);
    return userData;
  }, []);

  const logout = useCallback(async () => {
    await svcLogout();
    setUser(null);
  }, []);

  const value = {
    user,
    isLoading,
    isLoggedIn: !!user && !!getAccessToken(),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
