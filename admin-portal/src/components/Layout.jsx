// src/components/Layout.jsx
// Persistent shell: sidebar + topbar stay mounted across all routes.
// Page content renders via <Outlet />.
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AgroChainLogo from './AgroChainLogo';
import './Layout.css';

// ── Nav items — roles control visibility ──────────────────────────────────────
const NAV_ITEMS = [
  {
    key: 'dashboard', label: 'Overview', path: '/dashboard',
    roles: ['SUPER_ADMIN', 'FRA_ADMIN', 'FISP_OFFICER'],
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
        <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
      </svg>
    ),
  },
  {
    key: 'farmers', label: 'Farmers', path: '/farmers',
    roles: ['SUPER_ADMIN', 'FRA_ADMIN'],
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"/>
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/>
        <path d="M18 8c1.5 0 3 .8 3 2.5S19.5 13 18 13"/>
      </svg>
    ),
  },
  {
    key: 'fisp', label: 'FISP', path: '/fisp',
    roles: ['SUPER_ADMIN', 'FISP_OFFICER'],
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="6" width="20" height="14" rx="2"/>
        <path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>
        <line x1="12" y1="11" x2="12" y2="16"/><line x1="9.5" y1="13.5" x2="14.5" y2="13.5"/>
      </svg>
    ),
  },
  {
    key: 'logistics', label: 'Logistics', path: '/logistics',
    roles: ['SUPER_ADMIN', 'FRA_ADMIN'],
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="1" y="3" width="15" height="13" rx="1"/>
        <path d="M16 8h4l3 3v5h-7V8z"/>
        <circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
      </svg>
    ),
  },
  {
    key: 'payments', label: 'Payments', path: '/payments',
    roles: ['SUPER_ADMIN', 'FRA_ADMIN'],
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="5" width="20" height="14" rx="2"/>
        <line x1="2" y1="10" x2="22" y2="10"/>
      </svg>
    ),
  },
  {
    key: 'analytics', label: 'Analytics', path: '/analytics',
    roles: ['SUPER_ADMIN', 'FRA_ADMIN'],
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
        <line x1="6"  y1="20" x2="6"  y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
      </svg>
    ),
  },
  {
    key: 'users', label: 'User Management', path: '/users',
    roles: ['SUPER_ADMIN'],
    svg: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
        <circle cx="9" cy="7" r="4"/>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>
    ),
  },
];

const ROLE_LABELS = {
  SUPER_ADMIN:  'Super Admin',
  FRA_ADMIN:    'FRA Admin',
  FISP_OFFICER: 'FISP Officer',
};

// Page titles per route
const PAGE_TITLES = {
  '/dashboard': 'Overview',
  '/farmers':   'Farmers Registry',
  '/fisp':      'FISP Management',
  '/logistics': 'Logistics & Tracking',
  '/payments':  'Farmer Payments',
  '/analytics': 'Analytics & Reports',
  '/users':     'User Management',
};

function getInitials(name = '') {
  const parts = name.trim().split(' ');
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name[0]?.toUpperCase() ?? '?';
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate  = useNavigate();
  const location  = useLocation();

  const role        = user?.role;
  const visibleNav  = NAV_ITEMS.filter(item => item.roles.includes(role));
  const currentKey  = visibleNav.find(n => location.pathname.startsWith(n.path))?.key ?? 'dashboard';
  const pageTitle   = PAGE_TITLES[location.pathname] ?? 'AgroChain';

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="layout">
      {/* ── Sidebar — never re-mounts ──────────────────────────── */}
      <aside className="layout-sidebar">
        <div className="layout-sidebar-logo">
          <AgroChainLogo variant="sidebar" />
        </div>

        <nav className="layout-sidebar-nav">
          {visibleNav.map(item => (
            <button
              key={item.key}
              className={`layout-nav-item ${currentKey === item.key ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              <span className="layout-nav-icon">{item.svg}</span>
              <span className="layout-nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="layout-sidebar-footer">
          <div className="layout-user-pill">
            <div className="layout-avatar">{getInitials(user?.fullName)}</div>
            <div className="layout-user-text">
              <div className="layout-user-name">{user?.fullName ?? 'User'}</div>
              <div className="layout-user-role">{ROLE_LABELS[role] ?? role}</div>
            </div>
          </div>
          <button className="layout-btn-logout" onClick={handleLogout}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Sign Out
          </button>
        </div>
      </aside>

      {/* ── Main area — content swaps here ─────────────────────── */}
      <div className="layout-main">
        <header className="layout-topbar">
          <span className="layout-page-title">{pageTitle}</span>
          <div className="layout-topbar-right">
            <div className="layout-topbar-user-info">
              <div className="layout-topbar-name">{user?.fullName ?? 'User'}</div>
              <div className="layout-topbar-role">{ROLE_LABELS[role] ?? role}</div>
            </div>
            <div className="layout-topbar-avatar">{getInitials(user?.fullName)}</div>
          </div>
        </header>

        <main className="layout-content">
          {/* All page components render here — sidebar stays put */}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
