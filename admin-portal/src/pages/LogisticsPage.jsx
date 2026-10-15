import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { logisticsService } from '../services/logisticsService';
import { exportToCsv } from '../utils/exportCsv';
import './FarmersPage.css';
import './LogisticsPage.css';
import './FispPage.css';

const STATUS_COLORS = {
  SCHEDULED:     { bg: '#f0fdf4', color: '#16a34a', border: '#bbf7d0' },
  IN_TRANSIT:    { bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' },
  AT_COLLECTION: { bg: '#fef9c3', color: '#ca8a04', border: '#fde68a' },
  AT_STORAGE:    { bg: '#f3f4f6', color: '#6b7280', border: '#d1d5db' },
  COLLECTED:     { bg: '#e0f2fe', color: '#0284c7', border: '#bae6fd' },
  DELIVERED:     { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
};

function StatusBadge({ status }) {
  const s = STATUS_COLORS[status] || STATUS_COLORS.SCHEDULED;
  return (
    <span style={{
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 700, letterSpacing: 0.3,
    }}>
      {status?.replace(/_/g, ' ')}
    </span>
  );
}

export default function LogisticsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('deliveries');

  const [deliveries, setDeliveries] = useState([]);
  const [delLoading, setDelLoading] = useState(true);
  const [delPagination, setDelPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [statusFilter, setStatusFilter] = useState('');

  const [storage, setStorage] = useState([]);
  const [storeLoading, setStoreLoading] = useState(false);

  const [qrInput, setQrInput] = useState('');
  const [trackResult, setTrackResult] = useState(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');

  const [trucks, setTrucks] = useState([]);
  const [scheduleForm, setScheduleForm] = useState({
    farmerId: '', transporterId: '', commodityType: 'Maize', weightKg: '',
    scheduledDate: new Date().toISOString().slice(0, 10), destinationId: '',
  });
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleMsg, setScheduleMsg] = useState('');
  const [scheduleError, setScheduleError] = useState('');

  const isAdmin = ['FRA_ADMIN', 'SUPER_ADMIN', 'FIELD_AGENT', 'Administrator'].includes(user?.role);

  const fetchDeliveries = useCallback(async (page = 1) => {
    setDelLoading(true);
    try {
      const res = await logisticsService.listDeliveries({
        page, limit: 20, status: statusFilter || undefined,
      });
      setDeliveries(res.data.data || []);
      setDelPagination(res.data.pagination || { page: 1, pages: 1, total: 0 });
    } catch (_) {
      setDeliveries([]);
    } finally {
      setDelLoading(false);
    }
  }, [statusFilter]);

  const fetchStorage = useCallback(async () => {
    setStoreLoading(true);
    try {
      const res = await logisticsService.listStorage();
      setStorage(res.data.data || []);
    } catch (_) {
      setStorage([]);
    } finally {
      setStoreLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (activeTab === 'deliveries') {
        if (!cancelled) await fetchDeliveries(1);
      } else if (activeTab === 'storage') {
        if (!cancelled) await fetchStorage();
      } else if (activeTab === 'schedule' && isAdmin) {
        if (!cancelled) await fetchStorage();
        try {
          const r = await logisticsService.listTrucks();
          if (!cancelled) setTrucks(r.data.data || []);
        } catch { /* ignore */ }
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab, fetchDeliveries, fetchStorage, isAdmin, statusFilter]);

  async function handleTrack(e) {
    e.preventDefault();
    setTrackLoading(true);
    setTrackError('');
    setTrackResult(null);
    try {
      const res = await logisticsService.trackByQr(qrInput.trim());
      setTrackResult(res.data.data);
    } catch (err) {
      setTrackError(err.response?.data?.message || 'No delivery found for this QR code.');
    } finally {
      setTrackLoading(false);
    }
  }

  async function handleSchedule(e) {
    e.preventDefault();
    setScheduleLoading(true);
    setScheduleError('');
    setScheduleMsg('');
    try {
      await logisticsService.scheduleDelivery({
        ...scheduleForm,
        weightKg: parseFloat(scheduleForm.weightKg),
        scheduledDate: new Date(scheduleForm.scheduledDate).toISOString(),
      });
      setScheduleMsg('Delivery scheduled successfully.');
      setScheduleForm(f => ({ ...f, farmerId: '', weightKg: '' }));
      fetchDeliveries(1);
    } catch (err) {
      setScheduleError(err.response?.data?.message || 'Failed to schedule delivery.');
    } finally {
      setScheduleLoading(false);
    }
  }

  const tabs = [
    { key: 'deliveries', label: 'Deliveries' },
    { key: 'storage', label: 'Storage' },
    { key: 'track', label: 'Track by QR' },
    ...(isAdmin ? [{ key: 'schedule', label: 'Schedule' }] : []),
  ];

  return (
    <>
      <div className="fisp-tabs">
        {tabs.map(tab => (
          <button
            key={tab.key}
            className={`fisp-tab ${activeTab === tab.key ? 'fisp-tab-active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'deliveries' && (
        <>
          <div className="page-toolbar">
            <div className="toolbar-left">
              <select className="fp-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="IN_TRANSIT">In Transit</option>
                <option value="AT_COLLECTION">At Collection Point</option>
                <option value="AT_STORAGE">At Storage</option>
                <option value="DELIVERED">Delivered</option>
              </select>
            </div>
            {deliveries.length > 0 && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  exportToCsv('agrochain_deliveries', deliveries.map(d => ({
                    Delivery_ID: d.delivery_id,
                    Farmer: d.farmer_name || d.farmer_id,
                    Commodity: d.commodity_type,
                    Weight_Kg: d.weight_kg,
                    Status: d.status,
                    Transporter: d.driver_name || d.transporter_id,
                    Vehicle_Plate: d.registration_plate || '',
                    Destination: d.destination_id || '',
                    Scheduled_Date: d.scheduled_date || '',
                  })));
                }}
              >
                📥 Export CSV
              </button>
            )}
          </div>
          <div className="fp-table-card">
            <div className="fp-table-header">
              <span className="fp-count">{delPagination.total} deliveries</span>
            </div>
            {delLoading ? (
              <div className="fp-loading">Loading…</div>
            ) : deliveries.length === 0 ? (
              <div className="fp-empty">
                <div className="fp-empty-icon">🚚</div>
                <p>No deliveries found.</p>
              </div>
            ) : (
              <table className="fp-table">
                <thead>
                  <tr>
                    <th>QR Code</th>
                    <th>Farmer</th>
                    <th>Crop</th>
                    <th>Truck</th>
                    <th>Driver</th>
                    <th>Status</th>
                    <th>Scheduled</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveries.map(d => (
                    <tr key={d.delivery_id} className="fp-row">
                      <td><span className="fp-mono logi-qr">{d.qr_code}</span></td>
                      <td><strong>{d.farmer_name || '—'}</strong></td>
                      <td>{d.crop_type || '—'}</td>
                      <td className="fp-mono">{d.registration_plate || '—'}</td>
                      <td>{d.driver_name || '—'}</td>
                      <td><StatusBadge status={d.status} /></td>
                      <td>{d.scheduled_at ? new Date(d.scheduled_at).toLocaleDateString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {delPagination.pages > 1 && (
              <div className="fp-pagination">
                <button disabled={delPagination.page <= 1} onClick={() => fetchDeliveries(delPagination.page - 1)}>← Prev</button>
                <span>Page {delPagination.page} of {delPagination.pages}</span>
                <button disabled={delPagination.page >= delPagination.pages} onClick={() => fetchDeliveries(delPagination.page + 1)}>Next →</button>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'storage' && (
        <div className="storage-grid">
          {storeLoading ? (
            <div className="fp-loading">Loading storage data…</div>
          ) : storage.length === 0 ? (
            <div className="fp-empty">
              <div className="fp-empty-icon">🏭</div>
              <p>No storage facilities found.</p>
            </div>
          ) : storage.map(f => {
            const pct = f.utilizationPct ?? 0;
            const barColor = pct >= 85 ? '#ef4444' : pct >= 60 ? '#f59e0b' : '#16a34a';
            return (
              <div key={f.facility_id} className={`storage-card ${f.alert ? 'storage-alert' : ''}`}>
                <div className="storage-header">
                  <div>
                    <div className="storage-name">{f.name}</div>
                    <div className="storage-district">{f.district_name || 'No district'}</div>
                  </div>
                  {f.alert && <span className="storage-badge-alert">⚠️ Near Capacity</span>}
                </div>
                <div className="storage-bar-wrap">
                  <div className="storage-bar-bg">
                    <div className="storage-bar-fill" style={{ width: `${Math.min(pct, 100)}%`, background: barColor }} />
                  </div>
                  <span className="storage-pct" style={{ color: barColor }}>{pct}%</span>
                </div>
                <div className="storage-stats">
                  <div className="storage-stat">
                    <span>Current Stock</span>
                    <strong>{(f.current_stock_kg || 0).toLocaleString()} kg</strong>
                  </div>
                  <div className="storage-stat">
                    <span>Capacity</span>
                    <strong>{(f.capacity_kg || 0).toLocaleString()} kg</strong>
                  </div>
                  <div className="storage-stat">
                    <span>Available</span>
                    <strong>{((f.capacity_kg || 0) - (f.current_stock_kg || 0)).toLocaleString()} kg</strong>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'schedule' && isAdmin && (
        <div className="fisp-panel">
          <h3 className="fisp-panel-title">Schedule New Delivery</h3>
          <p className="fisp-panel-desc">
            Assign a transporter to collect produce from a farmer and deliver to a storage facility.
          </p>
          {scheduleError && <div className="fisp-error">{scheduleError}</div>}
          {scheduleMsg && <div className="modal-success" style={{ marginBottom: 16 }}>{scheduleMsg}</div>}
          <form onSubmit={handleSchedule} className="fisp-form fisp-form-col">
            <label>Farmer ID *
              <input
                className="fisp-input"
                value={scheduleForm.farmerId}
                onChange={e => setScheduleForm(f => ({ ...f, farmerId: e.target.value }))}
                placeholder="Farmer UUID from registry"
                required
              />
            </label>
            <label>Transporter *
              <select
                className="fisp-input"
                value={scheduleForm.transporterId}
                onChange={e => setScheduleForm(f => ({ ...f, transporterId: e.target.value }))}
                required
              >
                <option value="">— Select transporter —</option>
                {trucks.map(t => (
                  <option key={t.transporter_id} value={t.transporter_id}>
                    {t.driver_name} {t.registration_plate ? `(${t.registration_plate})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label>Commodity *
              <input
                className="fisp-input"
                value={scheduleForm.commodityType}
                onChange={e => setScheduleForm(f => ({ ...f, commodityType: e.target.value }))}
                required
              />
            </label>
            <label>Weight (kg) *
              <input
                className="fisp-input"
                type="number"
                min="1"
                value={scheduleForm.weightKg}
                onChange={e => setScheduleForm(f => ({ ...f, weightKg: e.target.value }))}
                required
              />
            </label>
            <label>Scheduled Date *
              <input
                className="fisp-input"
                type="date"
                value={scheduleForm.scheduledDate}
                onChange={e => setScheduleForm(f => ({ ...f, scheduledDate: e.target.value }))}
                required
              />
            </label>
            <label>Destination Storage *
              <select
                className="fisp-input"
                value={scheduleForm.destinationId}
                onChange={e => setScheduleForm(f => ({ ...f, destinationId: e.target.value }))}
                required
              >
                <option value="">— Select facility —</option>
                {storage.map(s => (
                  <option key={s.facility_id} value={s.facility_id}>
                    {s.name} ({s.utilizationPct}% full)
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="btn-primary" disabled={scheduleLoading}>
              {scheduleLoading ? 'Scheduling…' : 'Schedule Delivery'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'track' && (
        <div className="fisp-panel">
          <h3 className="fisp-panel-title">Track Produce by QR Code</h3>
          <p className="fisp-panel-desc">
            Enter the delivery QR code reference to see the full tracking timeline from farm to storage.
          </p>
          <form onSubmit={handleTrack} className="fisp-form">
            <input
              className="fisp-input"
              value={qrInput}
              onChange={e => setQrInput(e.target.value)}
              placeholder="Delivery ID or QR code"
            />
            <button type="submit" className="btn-primary" disabled={trackLoading || !qrInput.trim()}>
              {trackLoading ? 'Tracking…' : 'Track'}
            </button>
          </form>
          {trackError && <div className="fisp-error">{trackError}</div>}
          {trackResult && (
            <div className="track-result">
              <div className="track-header">
                <div>
                  <div className="track-qr">{trackResult.delivery?.qr_code}</div>
                  <div className="track-farmer">
                    {trackResult.delivery?.farmer_name} · {trackResult.delivery?.crop_type || 'Unknown crop'}
                  </div>
                </div>
                <StatusBadge status={trackResult.delivery?.status} />
              </div>
              <div className="track-timeline">
                {!trackResult.checkpoints?.length ? (
                  <div className="track-empty">No checkpoints logged yet.</div>
                ) : trackResult.checkpoints.map((cp, i) => (
                  <div key={cp.record_id || i} className="track-step">
                    <div className="track-dot" />
                    {i < trackResult.checkpoints.length - 1 && <div className="track-line" />}
                    <div className="track-content">
                      <div className="track-type">{(cp.checkpoint_type || '').replace(/_/g, ' ')}</div>
                      <div className="track-detail">
                        {(cp.weight_kg ?? 0).toLocaleString()} kg
                        {cp.quality_grade ? ` · Grade ${cp.quality_grade}` : ''}
                        {cp.location_name ? ` · ${cp.location_name}` : ''}
                      </div>
                      <div className="track-time">
                        {cp.recorded_at ? new Date(cp.recorded_at).toLocaleString() : '—'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
