import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { usersService } from '../services/usersService';
import { exportToCsv } from '../utils/exportCsv';
import './FarmersPage.css';

const ROLES = ['SUPER_ADMIN', 'FRA_ADMIN', 'FISP_OFFICER', 'Farmer', 'Agent', 'Dealer', 'Transporter', 'Administrator'];

function getInitials(name = '') {
  const parts = name.trim().split(' ');
  return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : (name[0]?.toUpperCase() ?? '?');
}

export default function UsersPage() {
  const { user } = useAuth();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const canSync = ['SUPER_ADMIN', 'FRA_ADMIN'].includes(user?.role);
  const [syncing, setSyncing] = useState(false);

  // Create User modal
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '', email: '', password: '', role: 'FRA_ADMIN',
    province: 'Lusaka', phone: '', department: '',
  });
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState('');

  const fetchUsers = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await usersService.list({ page, limit: 20, search: search || undefined, role: roleFilter || undefined });
      setUsers(res.data.data);
      setPagination(res.data.pagination);
      setError('');
    } catch {
      setError('Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => { fetchUsers(1); }, [fetchUsers]);

  async function handleRoleChange(userId, newRole) {
    setActionMsg('');
    try {
      await usersService.updateRole(userId, newRole);
      setActionMsg('Role updated successfully.');
      fetchUsers(pagination.page);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to update role.');
    }
  }

  async function handleDelete(userId, name) {
    if (!window.confirm(
      `Delete user "${name}"?\n\nIf they are a Farmer, their farmers-registry record will also be removed.`
    )) return;
    setActionMsg('');
    try {
      const res = await usersService.delete(userId);
      setActionMsg(res.data?.message || 'User deleted.');
      fetchUsers(pagination.page);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to delete user.');
    }
  }

  async function handleSyncFarmers() {
    setSyncing(true);
    setActionMsg('');
    setError('');
    try {
      const res = await usersService.syncFarmers();
      setActionMsg(res.data?.message || 'Farmers synced from login accounts.');
    } catch (e) {
      setError(e.response?.data?.message || 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    if (!createForm.fullName || !createForm.email || !createForm.password) {
      setCreateError('Name, email, and password (min 6 chars) are required.');
      return;
    }
    setCreateLoading(true);
    setCreateError('');
    try {
      await usersService.create(createForm);
      setActionMsg(`Account created for ${createForm.fullName} (${createForm.role})`);
      setShowCreate(false);
      setCreateForm({ fullName: '', email: '', password: '', role: 'FRA_ADMIN', province: 'Lusaka', phone: '', department: '' });
      fetchUsers(1);
    } catch (e) {
      setCreateError(e.response?.data?.message || 'Failed to create user account.');
    } finally {
      setCreateLoading(false);
    }
  }

  function handleExportCsv() {
    exportToCsv('agrochain_users', users.map(u => ({
      ID: u.user_id,
      Name: u.full_name,
      Email: u.email,
      Role: u.role,
      Province: u.province || '',
      Phone: u.phone || '',
      Department: u.department || '',
      Created: u.created_at || '',
    })));
  }

  return (
    <>
      <p style={{ margin: '0 0 12px', color: '#64748b', fontSize: 13 }}>
        These are <strong>login accounts</strong> (Firebase Auth). The Farmers page is a separate registry.
        Click <strong>Sync farmer accounts</strong> to copy every Farmer login (with an NRC) into the registry.
      </p>
      <div className="page-toolbar">
        <div className="toolbar-left">
          <input className="fp-search" placeholder="🔍 Search name, email, NRC…" value={search} onChange={e => setSearch(e.target.value)} />
          <select className="fp-select" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
            <option value="">All Roles</option>
            {ROLES.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {isSuperAdmin && (
            <button className="btn-primary" type="button" onClick={() => setShowCreate(true)}>
              + Add User Account
            </button>
          )}
          {canSync && (
            <button className="btn-secondary" type="button" disabled={syncing} onClick={handleSyncFarmers}>
              {syncing ? 'Syncing…' : 'Sync farmer accounts → registry'}
            </button>
          )}
          <button className="btn-secondary" type="button" onClick={handleExportCsv} title="Download CSV">
            📥 Export CSV
          </button>
        </div>
      </div>

      {showCreate && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>Create System Account</h3>
              <button className="modal-close" onClick={() => setShowCreate(false)}>×</button>
            </div>
            {createError && <div className="modal-error">{createError}</div>}
            <form onSubmit={handleCreateUser} className="modal-form">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input className="form-input" required value={createForm.fullName} onChange={e => setCreateForm({ ...createForm, fullName: e.target.value })} />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Email Address *</label>
                  <input className="form-input" type="email" required value={createForm.email} onChange={e => setCreateForm({ ...createForm, email: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Temporary Password *</label>
                  <input className="form-input" type="password" required minLength={6} placeholder="Min 6 chars" value={createForm.password} onChange={e => setCreateForm({ ...createForm, password: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Role *</label>
                  <select className="form-select" value={createForm.role} onChange={e => setCreateForm({ ...createForm, role: e.target.value })}>
                    {ROLES.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Province</label>
                  <input className="form-input" value={createForm.province} onChange={e => setCreateForm({ ...createForm, province: e.target.value })} />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input className="form-input" placeholder="+260 97..." value={createForm.phone} onChange={e => setCreateForm({ ...createForm, phone: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Department / Agency</label>
                  <input className="form-input" placeholder="e.g. Grain Reserves / FISP" value={createForm.department} onChange={e => setCreateForm({ ...createForm, department: e.target.value })} />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={createLoading}>
                  {createLoading ? 'Creating…' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

          {error && <div className="fp-error">{error}</div>}
          {actionMsg && <div className="modal-success" style={{ marginBottom: 16 }}>{actionMsg}</div>}

          <div className="fp-table-card">
            <div className="fp-table-header">
              <span className="fp-count">{pagination.total} users</span>
            </div>
            {loading ? (
              <div className="fp-loading">Loading…</div>
            ) : users.length === 0 ? (
              <div className="fp-empty"><div className="fp-empty-icon">👥</div><p>No users found.</p></div>
            ) : (
              <table className="fp-table">
                <thead>
                  <tr><th>Name</th><th>Email</th><th>Role</th><th>Province</th><th>Joined</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.user_id} className="fp-row">
                      <td><strong>{u.full_name}</strong></td>
                      <td>{u.email}</td>
                      <td>
                        <select
                          className="fp-select"
                          value={u.role}
                          disabled={u.user_id === user?.id}
                          onChange={e => handleRoleChange(u.user_id, e.target.value)}
                        >
                          {ROLES.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}
                        </select>
                      </td>
                      <td>{u.province || '—'}</td>
                      <td>{u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}</td>
                      <td>
                        {isSuperAdmin && u.user_id !== user?.id && (
                          <button className="btn-secondary" style={{ color: '#ef4444', borderColor: '#fecaca' }} onClick={() => handleDelete(u.user_id, u.full_name)}>
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {pagination.pages > 1 && (
              <div className="fp-pagination">
                <button disabled={pagination.page <= 1} onClick={() => fetchUsers(pagination.page - 1)}>← Prev</button>
                <span>Page {pagination.page} of {pagination.pages}</span>
                <button disabled={pagination.page >= pagination.pages} onClick={() => fetchUsers(pagination.page + 1)}>Next →</button>
              </div>
            )}
      </div>
    </>
  );
}
