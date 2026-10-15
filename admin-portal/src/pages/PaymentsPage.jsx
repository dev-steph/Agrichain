import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { paymentsService } from '../services/paymentsService';
import { farmersService } from '../services/farmersService';
import { exportToCsv } from '../utils/exportCsv';
import './FarmersPage.css';
import './FispPage.css';
import './DashboardPage.css';

const STATUS_STYLE = {
  PENDING_APPROVAL:       { bg: '#fef9c3', color: '#a16207', border: '#fde68a' },
  APPROVED:               { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  READY_FOR_DISBURSEMENT: { bg: '#f3e8ff', color: '#7c3aed', border: '#e9d5ff' },
  COMPLETED:              { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
  REJECTED:               { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
};

function StatusBadge({ status }) {
  const s = STATUS_STYLE[status] || STATUS_STYLE.PENDING_APPROVAL;
  return (
    <span style={{
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
      borderRadius: 20, padding: '3px 10px', fontSize: 11, fontWeight: 700,
    }}>
      {(status || '').replace(/_/g, ' ')}
    </span>
  );
}

export default function PaymentsPage() {
  const { user } = useAuth();
  const canApprove = ['SUPER_ADMIN', 'FRA_ADMIN', 'Administrator'].includes(user?.role);
  const canInitiate = ['SUPER_ADMIN', 'FRA_ADMIN', 'FISP_OFFICER', 'FIELD_AGENT', 'Agent', 'Administrator'].includes(user?.role);

  const [activeTab, setActiveTab] = useState('queue');
  const [queue, setQueue] = useState(null);
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState(null);
  const [prices, setPrices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [actionLoading, setActionLoading] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);

  // Initiate form
  const [form, setForm] = useState({
    farmerId: '', commodityType: 'Maize', weightKg: '', qualityGrade: 'A', notes: '',
  });
  const [calcPreview, setCalcPreview] = useState(null);
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [farmers, setFarmers] = useState([]);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [q, s] = await Promise.all([
        paymentsService.queue(),
        paymentsService.summary(),
      ]);
      setQueue(q.data.data);
      setSummary(s.data.data);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load payment queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await paymentsService.history({ limit: 50 });
      setHistory(res.data.data || []);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load history.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPrices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await paymentsService.getPrices();
      setPrices(res.data.data || []);
    } catch {
      setPrices([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Tab data loads when the user switches tabs (same pattern as Fisp/Farmers pages).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (activeTab === 'queue') {
        if (!cancelled) await loadQueue();
      } else if (activeTab === 'history') {
        if (!cancelled) await loadHistory();
      } else if (activeTab === 'prices') {
        if (!cancelled) await loadPrices();
      } else if (activeTab === 'initiate') {
        try {
          const r = await farmersService.list({ limit: 50 });
          if (!cancelled) setFarmers(r.data.data || []);
        } catch { /* ignore */ }
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab, loadQueue, loadHistory, loadPrices]);

  async function handleAction(id, action) {
    setActionLoading(id + action);
    setActionMsg('');
    try {
      if (action === 'approve') await paymentsService.approve(id);
      if (action === 'reject') await paymentsService.reject(id, 'Rejected by officer');
      if (action === 'ready') await paymentsService.markReady(id);
      if (action === 'complete') await paymentsService.complete(id, { disbursementChannel: 'MANUAL' });
      setActionMsg(`Payment ${action} successful.`);
      if (activeTab === 'queue') loadQueue();
      else loadHistory();
    } catch (e) {
      setError(e.response?.data?.message || `Failed to ${action} payment.`);
    } finally {
      setActionLoading('');
    }
  }

  async function handleBatchApprove() {
    if (!selectedIds.length) return;
    if (!window.confirm(`Approve ${selectedIds.length} selected payment(s)?`)) return;
    setActionLoading('batch');
    setActionMsg('');
    setError('');
    try {
      const res = await paymentsService.batchApprove(selectedIds);
      setActionMsg(res.data?.message || 'Payments approved.');
      setSelectedIds([]);
      loadQueue();
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to batch approve payments.');
    } finally {
      setActionLoading('');
    }
  }

  function handleExportPaymentsCsv() {
    exportToCsv('agrochain_payments', (activeTab === 'queue' ? (queue?.payments || []) : history).map(p => ({
      Payment_ID: p.payment_id,
      Farmer: p.farmer_name || p.farmer_id,
      Phone: p.farmer_phone || '',
      Commodity: p.commodity_type,
      Weight_Kg: p.weight_kg,
      Amount_ZMW: p.amount_zmw,
      Grade: p.quality_grade || '',
      Status: p.status,
      Approved_At: p.approved_at || '',
      Created_At: p.created_at || '',
    })));
  }

  const allQueueIds = queue?.payments?.map(p => p.payment_id) || [];
  const allSelected = allQueueIds.length > 0 && allQueueIds.every(id => selectedIds.includes(id));

  function toggleSelectAll() {
    if (allSelected) setSelectedIds([]);
    else setSelectedIds([...allQueueIds]);
  }

  function toggleSelect(id) {
    if (selectedIds.includes(id)) setSelectedIds(selectedIds.filter(x => x !== id));
    else setSelectedIds([...selectedIds, id]);
  }

  async function handleCalc() {
    if (!form.weightKg || !form.commodityType) return;
    try {
      const res = await paymentsService.calculate({
        weightKg: parseFloat(form.weightKg),
        commodityType: form.commodityType,
      });
      setCalcPreview(res.data.data);
    } catch (e) {
      setFormError(e.response?.data?.message || 'Calculation failed.');
    }
  }

  async function handleInitiate(e) {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');
    setActionMsg('');
    try {
      await paymentsService.initiate({
        farmerId: form.farmerId,
        commodityType: form.commodityType,
        weightKg: parseFloat(form.weightKg),
        qualityGrade: form.qualityGrade || undefined,
        notes: form.notes || undefined,
      });
      setActionMsg('Payment initiated — awaiting approval.');
      setForm({ farmerId: '', commodityType: 'Maize', weightKg: '', qualityGrade: 'A', notes: '' });
      setCalcPreview(null);
      setActiveTab('queue');
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to initiate payment.');
    } finally {
      setFormLoading(false);
    }
  }

  const tabs = [
    { key: 'queue', label: 'Approval Queue' },
    { key: 'history', label: 'History' },
    ...(canInitiate ? [{ key: 'initiate', label: 'Initiate Payment' }] : []),
    { key: 'prices', label: 'Market Prices' },
  ];

  return (
    <>
      <div className="welcome-card" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Farmer Payments</h2>
        <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 13 }}>
          Calculate, approve, and track produce payments. Mobile money gateway integration is not enabled —
          officers can approve and mark payments complete manually for demos.
        </p>
      </div>

      {summary && activeTab === 'queue' && (
        <div className="stats-grid" style={{ marginBottom: 16 }}>
          <div className="stat-card">
            <div className="stat-label">Pending approval</div>
            <div className="stat-value">{queue?.count ?? 0}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Queue total (ZMW)</div>
            <div className="stat-value">{queue?.total_amount_zmw ?? '0.00'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Paid to date (ZMW)</div>
            <div className="stat-value">{summary.total_paid_zmw ?? '0.00'}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">All payments</div>
            <div className="stat-value">{summary.total_payments ?? 0}</div>
          </div>
        </div>
      )}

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

      {error && <div className="fisp-error" style={{ marginBottom: 12 }}>{error}</div>}
      {actionMsg && <div className="modal-success" style={{ marginBottom: 12 }}>{actionMsg}</div>}

      {activeTab === 'queue' && (
        <div className="fp-table-card">
          <div className="fp-table-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="fp-count">{queue?.count ?? 0} awaiting approval</span>
            <div style={{ display: 'flex', gap: 8 }}>
              {canApprove && selectedIds.length > 0 && (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ padding: '5px 12px', fontSize: 13 }}
                  disabled={actionLoading === 'batch'}
                  onClick={handleBatchApprove}
                >
                  ✓ Approve Selected ({selectedIds.length})
                </button>
              )}
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '5px 12px', fontSize: 13 }}
                onClick={handleExportPaymentsCsv}
              >
                📥 Export CSV
              </button>
            </div>
          </div>
          {loading ? (
            <div className="fp-loading">Loading…</div>
          ) : !queue?.payments?.length ? (
            <div className="fp-empty"><div className="fp-empty-icon">💰</div><p>No payments pending approval.</p></div>
          ) : (
            <table className="fp-table">
              <thead>
                <tr>
                  {canApprove && (
                    <th style={{ width: 40, textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        title="Select All"
                      />
                    </th>
                  )}
                  <th>Farmer</th>
                  <th>Commodity</th>
                  <th>Weight</th>
                  <th>Amount (ZMW)</th>
                  <th>Grade</th>
                  <th>Status</th>
                  {canApprove && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {queue.payments.map(p => (
                  <tr key={p.payment_id} className="fp-row">
                    {canApprove && (
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.payment_id)}
                          onChange={() => toggleSelect(p.payment_id)}
                        />
                      </td>
                    )}
                    <td>
                      <strong>{p.farmer_name || p.farmer_id}</strong>
                      {p.farmer_phone && <div style={{ fontSize: 11, color: '#64748b' }}>{p.farmer_phone}</div>}
                    </td>
                    <td>{p.commodity_type}</td>
                    <td>{p.weight_kg} kg</td>
                    <td><strong>{p.amount_zmw}</strong></td>
                    <td>{p.quality_grade || '—'}</td>
                    <td><StatusBadge status={p.status} /></td>
                    {canApprove && (
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          className="btn-primary"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          disabled={!!actionLoading}
                          onClick={() => handleAction(p.payment_id, 'approve')}
                        >
                          Approve
                        </button>
                        <button
                          className="btn-secondary"
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          disabled={!!actionLoading}
                          onClick={() => handleAction(p.payment_id, 'reject')}
                        >
                          Reject
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="fp-table-card">
          <div className="fp-table-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="fp-count">{history.length} payments</span>
            {history.length > 0 && (
              <button
                type="button"
                className="btn-secondary"
                style={{ padding: '5px 12px', fontSize: 13 }}
                onClick={handleExportPaymentsCsv}
              >
                📥 Export CSV
              </button>
            )}
          </div>
          {loading ? (
            <div className="fp-loading">Loading…</div>
          ) : history.length === 0 ? (
            <div className="fp-empty"><div className="fp-empty-icon">📋</div><p>No payment history yet.</p></div>
          ) : (
            <table className="fp-table">
              <thead>
                <tr>
                  <th>Farmer</th>
                  <th>Commodity</th>
                  <th>Weight</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Channel</th>
                  {canApprove && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {history.map(p => (
                  <tr key={p.payment_id} className="fp-row">
                    <td><strong>{p.farmer_name || p.farmer_id}</strong></td>
                    <td>{p.commodity_type}</td>
                    <td>{p.weight_kg} kg</td>
                    <td>ZMW {p.amount_zmw}</td>
                    <td><StatusBadge status={p.status} /></td>
                    <td style={{ fontSize: 12 }}>{p.disbursement_channel || '—'}</td>
                    {canApprove && (
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {p.status === 'APPROVED' && (
                          <>
                            <button className="btn-primary" style={{ padding: '4px 8px', fontSize: 11 }}
                              onClick={() => handleAction(p.payment_id, 'ready')}>Mark Ready</button>
                            <button className="btn-secondary" style={{ padding: '4px 8px', fontSize: 11 }}
                              onClick={() => handleAction(p.payment_id, 'complete')}>Complete</button>
                          </>
                        )}
                        {p.status === 'READY_FOR_DISBURSEMENT' && (
                          <button className="btn-primary" style={{ padding: '4px 8px', fontSize: 11 }}
                            onClick={() => handleAction(p.payment_id, 'complete')}>Mark Complete</button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'initiate' && canInitiate && (
        <div className="fisp-panel">
          <h3 className="fisp-panel-title">Initiate Farmer Payment</h3>
          <p className="fisp-panel-desc">
            Auto-calculates amount from market price × weight. Payment enters the approval queue.
          </p>
          {formError && <div className="fisp-error">{formError}</div>}
          <form onSubmit={handleInitiate} className="fisp-form fisp-form-col">
            <label>Farmer *
              <select
                className="fisp-input"
                value={form.farmerId}
                onChange={e => setForm(f => ({ ...f, farmerId: e.target.value }))}
                required
              >
                <option value="">— Select farmer —</option>
                {farmers.map(f => (
                  <option key={f.farmer_id} value={f.farmer_id}>
                    {f.full_name} ({f.nrc_number})
                  </option>
                ))}
              </select>
            </label>
            <label>Commodity *
              <input className="fisp-input" value={form.commodityType}
                onChange={e => setForm(f => ({ ...f, commodityType: e.target.value }))} required />
            </label>
            <label>Weight (kg) *
              <input className="fisp-input" type="number" min="0.01" step="0.01"
                value={form.weightKg}
                onChange={e => setForm(f => ({ ...f, weightKg: e.target.value }))}
                onBlur={handleCalc}
                required />
            </label>
            <label>Quality Grade
              <select className="fisp-input" value={form.qualityGrade}
                onChange={e => setForm(f => ({ ...f, qualityGrade: e.target.value }))}>
                <option value="A">Grade A</option>
                <option value="B">Grade B</option>
                <option value="C">Grade C</option>
              </select>
            </label>
            <label>Notes
              <input className="fisp-input" value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </label>
            {calcPreview && (
              <div className="modal-success" style={{ marginBottom: 8 }}>
                Calculated: <strong>ZMW {calcPreview.amount_zmw}</strong>
                {' '}({calcPreview.weight_kg} kg × ZMW {calcPreview.price_per_kg_zmw}/kg)
              </div>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secondary" onClick={handleCalc}>Preview amount</button>
              <button type="submit" className="btn-primary" disabled={formLoading}>
                {formLoading ? 'Submitting…' : 'Initiate payment'}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'prices' && (
        <div className="fp-table-card">
          <div className="fp-table-header">
            <span className="fp-count">Market prices (ZMW per kg)</span>
          </div>
          {loading ? (
            <div className="fp-loading">Loading…</div>
          ) : (
            <table className="fp-table">
              <thead>
                <tr>
                  <th>Commodity</th>
                  <th>Price / kg (ZMW)</th>
                  <th>Price / kg (ngwee)</th>
                </tr>
              </thead>
              <tbody>
                {prices.map(p => (
                  <tr key={p.commodity_type} className="fp-row">
                    <td><strong>{p.commodity_type}</strong></td>
                    <td>{p.price_per_kg_zmw}</td>
                    <td className="fp-mono">{p.price_per_kg_ngwee}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
