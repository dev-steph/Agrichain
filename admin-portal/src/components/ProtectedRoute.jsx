// src/components/ProtectedRoute.jsx
// Wraps any route that requires authentication.
// Optional `allowedRoles` prop — if omitted, any authenticated user is allowed.

import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { isLoggedIn, isLoading, user } = useAuth();
  const location = useLocation();

  // Show nothing while session restore is in progress
  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <span>Loading…</span>
      </div>
    );
  }

  // Not logged in → redirect to /login, preserving intended destination
  if (!isLoggedIn) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Role check (if required)
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}
