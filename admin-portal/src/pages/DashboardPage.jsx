// src/pages/DashboardPage.jsx
// Renders only the content area — Layout provides sidebar + topbar.
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { analyticsService } from '../services/analyticsService';
import {
  Chart as ChartJS,
  ArcElement, Tooltip, Legend,
  CategoryScale, LinearScale, BarElement, Title,
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import './DashboardPage.css';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

// SVG icons for quick-action cards
const NAV_ITEMS = [
  { key: 'farmers',   label: 'Farmers',          path: '/farmers',   roles: ['SUPER_ADMIN','FRA_ADMIN'],    svg: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg> },
  { key: 'fisp',      label: 'FISP',             path: '/fisp',      roles: ['SUPER_ADMIN','FISP_OFFICER'], svg: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="12" y1="11" x2="12" y2="16"/><line x1="9.5" y1="13.5" x2="14.5" y2="13.5"/></svg> },
  { key: 'logistics', label: 'Logistics',        path: '/logistics', roles: ['SUPER_ADMIN','FRA_ADMIN'],    svg: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="3" width="15" height="13" rx="1"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg> },
  { key: 'payments',  label: 'Payments',         path: '/payments',  roles: ['SUPER_ADMIN','FRA_ADMIN'],    svg: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg> },
  { key: 'analytics', label: 'Analytics',        path: '/analytics', roles: ['SUPER_ADMIN','FRA_ADMIN'],    svg: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg> },
  { key: 'users',     label: 'User Management',  path: '/users',     roles: ['SUPER_ADMIN'],                svg: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
];

const ROLE_LABELS = { SUPER_ADMIN: 'Super Admin', FRA_ADMIN: 'FRA Admin', FISP_OFFICER: 'FISP Officer' };

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate  = useNavigate();
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  const role         = user?.role;
  const canSeeStats  = ['SUPER_ADMIN','FRA_ADMIN'].includes(role);
  const visibleCards = NAV_ITEMS.filter(item => item.roles.includes(role));

  useEffect(() => {
    if (!canSeeStats) { setLoading(false); return; }
    analyticsService.getDashboard()
      .then(r => setStats(r.data?.data ?? r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [canSeeStats]);

  const voucherChartData = stats?.voucherStatusBreakdown?.length ? {
    labels: stats.voucherStatusBreakdown.map(v => v.status),
    datasets: [{ data: stats.voucherStatusBreakdown.map(v => v.count), backgroundColor: ['#1B5E20','#F9A825','#ef4444'], borderWidth: 0 }],
  } : null;

  const deliveryChartData = stats?.deliveryStatusBreakdown?.length ? {
    labels: stats.deliveryStatusBreakdown.map(d => d.status.replace(/_/g,' ')),
    datasets: [{ label: 'Deliveries', data: stats.deliveryStatusBreakdown.map(d => d.count), backgroundColor: '#1B5E20', borderRadius: 6 }],
  } : null;

  const chartOpts = { responsive: true, plugins: { legend: { position: 'bottom' } } };

  return (
    <>
      {/* Welcome banner */}
      <div className="welcome-card">
        <h2>Welcome back, {ROLE_LABELS[role] ?? user?.fullName ?? 'there'}! 👋</h2>
        <p>Here's what's happening across the AgroChain network today.</p>
        <span className="role-badge">{ROLE_LABELS[role] ?? role}</span>
      </div>

      {/* KPI stats — Super Admin & FRA Admin */}
      {canSeeStats && (
        <>
          {loading ? (
            <div className="stats-grid">
              {[1,2,3,4].map(i => <div key={i} className="stat-card stat-skeleton" />)}
            </div>
          ) : (
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon stat-icon-green">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
                </div>
                <div>
                  <div className="stat-label">Total Farmers</div>
                  <div className="stat-value">{stats?.totalFarmers ?? '—'}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-yellow">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="6" width="20" height="14" rx="2"/><path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="12" y1="11" x2="12" y2="16"/><line x1="9.5" y1="13.5" x2="14.5" y2="13.5"/></svg>
                </div>
                <div>
                  <div className="stat-label">Vouchers Today</div>
                  <div className="stat-value">{stats?.vouchersIssuedToday ?? '—'}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-green">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="1" y="3" width="15" height="13" rx="1"/><path d="M16 8h4l3 5v3h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>
                </div>
                <div>
                  <div className="stat-label">In Transit</div>
                  <div className="stat-value">{stats?.deliveriesInTransit ?? '—'}</div>
                </div>
              </div>
              <div className="stat-card">
                <div className={`stat-icon ${stats?.storageUtilizationPct >= 85 ? 'stat-icon-warning' : 'stat-icon-yellow'}`}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                </div>
                <div>
                  <div className="stat-label">Storage Used</div>
                  <div className="stat-value">{stats ? `${stats.storageUtilizationPct}%` : '—'}</div>
                </div>
              </div>
            </div>
          )}

          {!loading && stats && (
            <div className="charts-grid">
              {voucherChartData && (
                <div className="chart-card">
                  <h3 className="chart-title">Voucher Status</h3>
                  <div className="chart-inner"><Doughnut data={voucherChartData} options={chartOpts} /></div>
                </div>
              )}
              {deliveryChartData && (
                <div className="chart-card">
                  <h3 className="chart-title">Deliveries by Status</h3>
                  <div className="chart-inner"><Bar data={deliveryChartData} options={{ ...chartOpts, plugins: { ...chartOpts.plugins, legend: { display: false } } }} /></div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Quick actions */}
      {visibleCards.length > 0 && (
        <div className="quick-actions">
          <h3 className="section-title">Quick Actions</h3>
          <div className="action-grid">
            {visibleCards.map(item => (
              <button key={item.key} className="action-card" onClick={() => navigate(item.path)}>
                <span className="action-icon">{item.svg}</span>
                <span className="action-label">{item.label}</span>
                <span className="action-arrow">→</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
