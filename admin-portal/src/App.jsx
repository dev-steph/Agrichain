// src/App.jsx
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider }   from './context/AuthContext';
import ProtectedRoute     from './components/ProtectedRoute';
import Layout             from './components/Layout';
import LoginPage          from './pages/LoginPage';
import DashboardPage      from './pages/DashboardPage';
import FarmersPage        from './pages/FarmersPage';
import FispPage           from './pages/FispPage';
import LogisticsPage      from './pages/LogisticsPage';
import PaymentsPage       from './pages/PaymentsPage';
import AnalyticsPage      from './pages/AnalyticsPage';
import UsersPage          from './pages/UsersPage';

function UnauthorizedPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', fontFamily: 'system-ui', background: '#f8fafc' }}>
      <div style={{ fontSize: 64 }}>🚫</div>
      <h2 style={{ color: '#1e293b', margin: '16px 0 8px' }}>Access Denied</h2>
      <p style={{ color: '#64748b' }}>You don't have permission to view this page.</p>
      <a href="/dashboard" style={{ marginTop: 16, color: '#1B5E20', fontWeight: 600, textDecoration: 'none' }}>← Back to Dashboard</a>
    </div>
  );
}

const ALL = ['SUPER_ADMIN', 'FRA_ADMIN', 'FISP_OFFICER'];

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/login"        element={<LoginPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* All protected routes share ONE Layout — sidebar never remounts */}
          <Route element={
            <ProtectedRoute allowedRoles={ALL}>
              <Layout />
            </ProtectedRoute>
          }>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/farmers"   element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN','FRA_ADMIN']}><FarmersPage /></ProtectedRoute>
            } />
            <Route path="/fisp"      element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN','FISP_OFFICER']}><FispPage /></ProtectedRoute>
            } />
            <Route path="/logistics" element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN','FRA_ADMIN']}><LogisticsPage /></ProtectedRoute>
            } />
            <Route path="/payments"  element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN','FRA_ADMIN']}><PaymentsPage /></ProtectedRoute>
            } />
            <Route path="/analytics" element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN','FRA_ADMIN']}><AnalyticsPage /></ProtectedRoute>
            } />
            <Route path="/users"     element={
              <ProtectedRoute allowedRoles={['SUPER_ADMIN']}><UsersPage /></ProtectedRoute>
            } />
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
