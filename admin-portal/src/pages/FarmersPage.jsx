import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { farmersService } from '../services/farmersService';
import { exportToCsv } from '../utils/exportCsv';
import './FarmersPage.css';

const PROVINCES = [
  'Lusaka','Copperbelt','Eastern','Southern','Northern',
  'Western','Luapula','Muchinga','Central','North-Western',
];
const WRITE_ROLES = ['FRA_ADMIN', 'SUPER_ADMIN'];

function getInitials(name = '') {
  const parts = name.trim().split(' ');
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : (name[0]?.toUpperCase() ?? '?');
}

export default function FarmersPage() {
  const { user } = useAuth();

  const [farmers,       setFarmers]       = useState([]);
  const [pagination,    setPagination]    = useState({ page: 1, pages: 1, total: 0 });
  const [search,        setSearch]        = useState('');
  const [province,      setProvince]      = useState('');
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState('');
  const [selected,      setSelected]      = useState(null);
  const [profileLoading,setProfileLoading]= useState(false);
  const [showRegister,  setShowRegister]  = useState(false);
  const [form,          setForm]          = useState({ nrcNumber:'', fullName:'', phone:'', province:'', biometricHash:'' });
  const [formError,     setFormError]     = useState('');
  const [formLoading,   setFormLoading]   = useState(false);
  const [formSuccess,   setFormSuccess]   = useState('');
  const [actionMsg,     setActionMsg]     = useState('');

  const canWrite = WRITE_ROLES.includes(user?.role);

  const fetchFarmers = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const res = await farmersService.list({
        page, limit: 20,
        search: search || undefined,
        province: province || undefined,
      });
      setFarmers(res.data.data);
      setPagination(res.data.pagination);
    } catch {
      setError('Failed to load farmers.');
    } finally {
      setLoading(false);
    }
  }, [search, province]);

  useEffect(() => { fetchFarmers(1); }, [fetchFarmers]);

  async function openProfile(farmerId) {
    setSelected(null);
    setProfileLoading(true);
    try {
      const res = await farmersService.getById(farmerId);
      setSelected(res.data.data);
    } catch {
      setError('Failed to load farmer profile.');
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    if (!form.nrcNumber || !form.fullName) {
      setFormError('NRC Number and Full Name are required.');
      return;
    }
    setFormLoading(true); setFormError(''); setFormSuccess('');
    try {
      await farmersService.register(form);
      setFormSuccess('Farmer registered successfully!');
      setForm({ nrcNumber:'', fullName:'', phone:'', province:'', biometricHash:'' });
      await fetchFarmers(1);
      setTimeout(() => setShowRegister(false), 800);
    } catch (e) {
      setFormError(e.response?.data?.message || 'Registration failed.');
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDeleteFarmer(farmerId, name, e) {
    e?.stopPropagation?.();
    if (!window.confirm(`Remove "${name}" from the farmers registry?`)) return;
    setActionMsg('');
    try {
      await farmersService.remove(farmerId);
      setActionMsg('Farmer removed from registry.');
      if (selected?.farmer_id === farmerId) setSelected(null);
      await fetchFarmers(pagination.page);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to remove farmer.');
    }
  }

  function handleExportCsv() {
    exportToCsv('agrochain_farmers_registry', farmers.map(f => ({
      Farmer_ID: f.farmer_id,
      Full_Name: f.full_name,
      NRC: f.nrc_number,
      Phone: f.phone || '',
      Province: f.province || '',
      District: f.district || '',
      Total_Hectares: f.total_hectares || 0,
      Farms_Count: f.farm_count || (f.farms?.length || 0),
      Registered_At: f.created_at || '',
    })));
  }

  return (
    <>
      <p style={{ margin: '0 0 12px', color: '#64748b', fontSize: 13 }}>
        <strong>Farmers registry</strong> is the FRA producer list (NRC, farms, FISP).
        Login accounts live under <strong>User Management</strong>. Signing up as Farmer on the mobile app
        now adds both; use “Sync farmer accounts” on User Management for older accounts.
      </p>

      {/* Toolbar */}
      <div className="page-toolbar">
        <div className="toolbar-left">
          <input
            className="fp-search"
            placeholder="🔍 Search name, NRC, phone…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select className="fp-select" value={province} onChange={e => setProvince(e.target.value)}>
            <option value="">All Provinces</option>
            {PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {canWrite && (
            <button
              className="btn-primary"
              onClick={() => { setShowRegister(true); setFormError(''); setFormSuccess(''); }}
            >
              + Register Farmer
            </button>
          )}
          <button
            type="button"
            className="btn-secondary"
            onClick={handleExportCsv}
            disabled={farmers.length === 0}
          >
            📥 Export CSV
          </button>
        </div>
      </div>

      {error && <div className="fp-error">{error}</div>}
      {actionMsg && <div className="modal-success" style={{ marginBottom: 12 }}>{actionMsg}</div>}

      {/* Table */}
      <div className="fp-table-card">
        <div className="fp-table-header">
          <span className="fp-count">{pagination.total} farmers registered</span>
        </div>

        {loading ? (
          <div className="fp-loading">Loading…</div>
        ) : farmers.length === 0 ? (
          <div className="fp-empty">
            <div className="fp-empty-icon">🌾</div>
            <p>No farmers found. {canWrite && 'Click "Register Farmer" to add one.'}</p>
          </div>
        ) : (
          <table className="fp-table">
            <thead>
              <tr>
                <th>Full Name</th>
                <th>NRC Number</th>
                <th>Phone</th>
                <th>District</th>
                <th>Province</th>
                <th>Registered</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {farmers.map(f => (
                <tr key={f.farmer_id} onClick={() => openProfile(f.farmer_id)} className="fp-row">
                  <td><strong>{f.full_name}</strong></td>
                  <td className="fp-mono">{f.nrc_number}</td>
                  <td>{f.phone || '—'}</td>
                  <td>{f.district || '—'}</td>
                  <td>{f.province || '—'}</td>
                  <td>{f.created_at ? new Date(f.created_at).toLocaleDateString() : '—'}</td>
                  <td style={{ display: 'flex', gap: 6 }} onClick={e => e.stopPropagation()}>
                    <button type="button" className="btn-view" onClick={() => openProfile(f.farmer_id)}>View →</button>
                    {canWrite && (
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{ color: '#ef4444', borderColor: '#fecaca', fontSize: 12, padding: '4px 8px' }}
                        onClick={(e) => handleDeleteFarmer(f.farmer_id, f.full_name, e)}
                      >
                        Remove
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
            <button disabled={pagination.page <= 1} onClick={() => fetchFarmers(pagination.page - 1)}>← Prev</button>
            <span>Page {pagination.page} of {pagination.pages}</span>
            <button disabled={pagination.page >= pagination.pages} onClick={() => fetchFarmers(pagination.page + 1)}>Next →</button>
          </div>
        )}
      </div>

      {/* Register modal */}
      {showRegister && (
        <div className="modal-backdrop" onClick={() => setShowRegister(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Register New Farmer</h3>
              <button className="modal-close" onClick={() => setShowRegister(false)}>✕</button>
            </div>
            {formError   && <div className="modal-error">{formError}</div>}
            {formSuccess && <div className="modal-success">{formSuccess}</div>}
            <form onSubmit={handleRegister} className="modal-form">
              <label>NRC Number *<input value={form.nrcNumber} onChange={e => setForm(p => ({...p, nrcNumber: e.target.value}))} placeholder="e.g. 123456/78/1" /></label>
              <label>Full Name *<input value={form.fullName} onChange={e => setForm(p => ({...p, fullName: e.target.value}))} placeholder="First Last" /></label>
              <label>Phone<input value={form.phone} onChange={e => setForm(p => ({...p, phone: e.target.value}))} placeholder="+260 97..." /></label>
              <label>Province
                <select value={form.province} onChange={e => setForm(p => ({...p, province: e.target.value}))}>
                  <option value="">— Select —</option>
                  {PROVINCES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <label>Biometric Hash (optional)<input value={form.biometricHash} onChange={e => setForm(p => ({...p, biometricHash: e.target.value}))} placeholder="SHA-256 fingerprint hash" /></label>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowRegister(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={formLoading}>{formLoading ? 'Saving…' : 'Register Farmer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Profile drawer */}
      {(selected || profileLoading) && (
        <div className="drawer-backdrop" onClick={() => setSelected(null)}>
          <div className="drawer" onClick={e => e.stopPropagation()}>
            <div className="drawer-header">
              <h3>Farmer Profile</h3>
              <button className="modal-close" onClick={() => setSelected(null)}>✕</button>
            </div>
            {profileLoading ? (
              <div className="fp-loading">Loading profile…</div>
            ) : selected && (
              <div className="drawer-body">
                <div className="profile-hero">
                  <div className="profile-avatar">{getInitials(selected.full_name)}</div>
                  <div>
                    <div className="profile-name">{selected.full_name}</div>
                    <div className="profile-nrc">NRC: {selected.nrc_number}</div>
                    <div className="profile-location">
                      {[selected.district, selected.province].filter(Boolean).join(', ') || 'No region set'}
                    </div>
                  </div>
                </div>
                <div className="profile-grid">
                  <div className="profile-item"><span>Phone</span><strong>{selected.phone || '—'}</strong></div>
                  <div className="profile-item"><span>Registered</span><strong>{new Date(selected.created_at).toLocaleDateString()}</strong></div>
                  <div className="profile-item"><span>Farms</span><strong>{selected.farms?.length ?? 0}</strong></div>
                  <div className="profile-item"><span>Production Records</span><strong>{selected.production?.length ?? 0}</strong></div>
                </div>

                {selected.farms?.length > 0 && (
                  <>
                    <h4 className="drawer-section-title">Farms</h4>
                    {selected.farms.map(farm => (
                      <div key={farm.farm_id} className="farm-card">
                        <div className="farm-row"><span>Crop</span><strong>{farm.crop_type || '—'}</strong></div>
                        <div className="farm-row"><span>Size</span><strong>{farm.size_hectares ? `${farm.size_hectares} ha` : '—'}</strong></div>
                        <div className="farm-row"><span>Soil</span><strong>{farm.soil_type || '—'}</strong></div>
                        {farm.gps_lat && <div className="farm-row"><span>GPS</span><strong>{farm.gps_lat}, {farm.gps_lng}</strong></div>}
                      </div>
                    ))}
                  </>
                )}

                {selected.production?.length > 0 && (
                  <>
                    <h4 className="drawer-section-title">Production History</h4>
                    <table className="fp-table fp-table-sm">
                      <thead><tr><th>Season</th><th>Yield (kg)</th><th>Grade</th><th>Date</th></tr></thead>
                      <tbody>
                        {selected.production.map(r => (
                          <tr key={r.record_id}>
                            <td>{r.season}</td>
                            <td>{r.crop_yield_kg?.toLocaleString()}</td>
                            <td><span className={`grade grade-${r.quality_grade || 'X'}`}>{r.quality_grade || '—'}</span></td>
                            <td>{new Date(r.recorded_at).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
