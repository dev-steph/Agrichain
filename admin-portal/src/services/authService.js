// src/services/authService.js
// Manages JWT access + refresh tokens for the React admin portal.
// Access token → memory only (never written to localStorage).
// Refresh token → localStorage (survives page reload).

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

let _accessToken = null;

// ─── Token helpers ────────────────────────────────────────────────────────────

export function setAccessToken(token) {
  _accessToken = token;
}

export function getAccessToken() {
  return _accessToken;
}

function setRefreshToken(token) {
  if (token) {
    localStorage.setItem('agrochain_refresh_token', token);
  } else {
    localStorage.removeItem('agrochain_refresh_token');
  }
}

function getRefreshToken() {
  return localStorage.getItem('agrochain_refresh_token');
}

// ─── Auth API calls ───────────────────────────────────────────────────────────

export async function login(email, password, role) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, role }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || data.error || 'Login failed.');
  }

  setAccessToken(data.accessToken);
  setRefreshToken(data.refreshToken);
  return data.user;
}

export async function logout() {
  const at = _accessToken;
  const rt = getRefreshToken();

  // Best-effort server revocation
  if (at) {
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${at}`,
        },
        body: JSON.stringify({ refreshToken: rt }),
      });
    } catch (_) {}
  }

  setAccessToken(null);
  setRefreshToken(null);
}

export async function refreshAccessToken() {
  const rt = getRefreshToken();
  if (!rt) return false;

  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: rt }),
    });

    if (!res.ok) {
      setRefreshToken(null);
      return false;
    }

    const data = await res.json();
    setAccessToken(data.accessToken);
    setRefreshToken(data.refreshToken);
    return true;
  } catch (_) {
    return false;
  }
}

/** Returns true if a refresh token is saved (session may be restorable). */
export function hasSavedSession() {
  return !!getRefreshToken();
}
