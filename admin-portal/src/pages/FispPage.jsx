import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { fispService } from '../services/fispService';
import { QRCodeSVG } from 'qrcode.react';
import { exportToCsv } from '../utils/exportCsv';
import './FarmersPage.css';
import './FispPage.css';

const INPUT_TYPES = ['SEEDS', 'FERTILIZER', 'EQUIPMENT'];

export default function FispPage() {
  const { user } = useAuth();

  // Tab state
  const [activeTab, setActiveTab] = useState('check');

  // Eligibility check
  const [nrc, setNrc] = useState('');
  const [checkResult, setCheckResult] = useState(null);
  const [checkLoading, setCheckLoading] = useState(false);
  const [checkError, setCheckError] = useState('');

  // Voucher generation
  const [genFarmerId, setGenFarmerId] = useState('');
  const [genCycleId, setGenCycleId] = useState('');
  const [genInputType, setGenInputType] = useState('SEEDS');
  const [genResult, setGenResult] = useState(null);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState('');

  // Voucher redemption
  const [redeemId, setRedeemId] = useState('');
  const [redeemResult, setRedeemResult] = useState(null);
  const [redeemLoading, setRedeemLoading] = useState(false);
  const [redeemError, setRedeemError] = useState('');

  // Voucher list
  const [vouchers, setVouchers] = useState([]);
  const [vouchersLoading, setVouchersLoading] = useState(false);

  const canGenerate = ['SUPER_ADMIN', 'FISP_OFFICER'].includes(user?.role);

  useEffect(() => {
    if (activeTab === 'list') {
      setVouchersLoading(true);
      fispService.listVouchers()
        .then(r => setVouchers(r.data.data || []))
        .catch(() => setVouchers([]))
        .finally(() => setVouchersLoading(false));
    }
  }, [activeTab]);

  async function handleEligibilityCheck(e) {
    e.preventDefault();
    setCheckLoading(true); setCheckError(''); setCheckResult(null);
    try {
      const res = await fispService.eligibilityCheck(nrc);
      setCheckResult(res.data.data);
      if (res.data.data.eligible && res.data.data.farmer) {
        setGenFarmerId(res.data.data.farmer.farmer_id);
        if (res.data.data.cycle?.id) setGenCycleId(res.data.data.cycle.id);
      }
    } catch (e) {
      setCheckError(e.response?.data?.message || 'Check failed.');
    } finally {
      setCheckLoading(false);
    }
  }

  async function handleGenerate(e) {
    e.preventDefault();
    setGenLoading(true); setGenError(''); setGenResult(null);
    try {
      const res = await fispService.generateVoucher({
        farmerId: genFarmerId,
        cycleId: genCycleId || undefined,
        inputType: genInputType,
      });
      setGenResult(res.data.data);
    } catch (e) {
      setGenError(e.response?.data?.message || 'Generation failed.');
    } finally {
      setGenLoading(false);
    }
  }

  async function handleRedeem(e) {
    e.preventDefault();
    setRedeemLoading(true); setRedeemError(''); setRedeemResult(null);
    try {
      const res = await fispService.redeemVoucher(redeemId);
      setRedeemResult(res.data.data);
    } catch (e) {
      setRedeemError(e.response?.data?.message || 'Redemption failed.');
    } finally {
      setRedeemLoading(false);
    }
  }

  const tabs = [
    { key: 'check', label: '🔍 Eligibility Check' },
    ...(canGenerate ? [{ key: 'generate', label: '🎟️ Generate Voucher' }] : []),
    { key: 'redeem', label: '✅ Redeem Voucher' },
    { key: 'list', label: '📋 All Vouchers' },
  ];

  return (
    <>
      {/* Tabs */}
      <div className="fisp-tabs">
            {tabs.map(tab => (
              <button key={tab.key} className={`fisp-tab ${activeTab === tab.key ? 'fisp-tab-active' : ''}`} onClick={() => setActiveTab(tab.key)}>
                {tab.label}
              </button>
            ))}
          </div>

          {/* ── Eligibility Check ── */}
          {activeTab === 'check' && (
            <div className="fisp-panel">
              <h3 className="fisp-panel-title">Check Farmer Eligibility</h3>
              <p className="fisp-panel-desc">Enter a farmer's NRC number to check if they are eligible for the current FISP cycle.</p>
              <form onSubmit={handleEligibilityCheck} className="fisp-form">
                <input className="fisp-input" value={nrc} onChange={e => setNrc(e.target.value)} placeholder="NRC Number e.g. 123456/78/1" />
                <button type="submit" className="btn-primary" disabled={checkLoading || !nrc.trim()}>
                  {checkLoading ? 'Checking…' : 'Check Eligibility'}
                </button>
              </form>
              {checkError && <div className="fisp-error">{checkError}</div>}
              {checkResult && (
                <div className={`fisp-result ${checkResult.eligible ? 'fisp-result-ok' : 'fisp-result-no'}`}>
                  <div className="fisp-result-icon">{checkResult.eligible ? '✅' : '❌'}</div>
                  <div>
                    <div className="fisp-result-status">{checkResult.eligible ? 'ELIGIBLE' : 'NOT ELIGIBLE'}</div>
                    <div className="fisp-result-reason">{checkResult.reason}</div>
                    {checkResult.farmer && (
                      <div className="fisp-result-farmer">
                        <strong>{checkResult.farmer.full_name}</strong> · NRC: {checkResult.farmer.nrc_number}
                        {checkResult.cycle && <span> · Season: {checkResult.cycle.season}</span>}
                      </div>
                    )}
                    {checkResult.eligible && canGenerate && (
                      <button className="btn-primary" style={{marginTop: 12}} onClick={() => setActiveTab('generate')}>
                        Generate Voucher →
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Generate Voucher ── */}
          {activeTab === 'generate' && canGenerate && (
            <div className="fisp-panel">
              <h3 className="fisp-panel-title">Generate FISP Voucher</h3>
              <p className="fisp-panel-desc">Generate an e-voucher for an eligible farmer. Duplicate vouchers per cycle are automatically prevented.</p>
              <form onSubmit={handleGenerate} className="fisp-form fisp-form-col">
                <label>Farmer ID (UUID) *
                  <input className="fisp-input" value={genFarmerId} onChange={e => setGenFarmerId(e.target.value)} placeholder="Paste Farmer UUID" />
                </label>
                <label>Input Type *
                  <select className="fisp-input" value={genInputType} onChange={e => setGenInputType(e.target.value)}>
                    {INPUT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>
                <button type="submit" className="btn-primary" disabled={genLoading || !genFarmerId}>
                  {genLoading ? 'Generating…' : 'Generate Voucher'}
                </button>
              </form>
              {genError && <div className="fisp-error">{genError}</div>}
              {genResult && (
                <div className="fisp-voucher-card">
                  <div className="fisp-voucher-header">
                    <div>
                      <div className="fisp-voucher-ref">{genResult.voucherRef}</div>
                      <div className="fisp-voucher-meta">{genResult.input_type} · {genResult.status}</div>
                      {genResult.farmer && <div className="fisp-voucher-farmer">Farmer: {genResult.farmer.full_name} ({genResult.farmer.nrc_number})</div>}
                    </div>
                    <div className="fisp-qr-box">
                      {genResult.qr_code_data && (
                        <img src={genResult.qr_code_data} alt="FISP Voucher QR Code" className="fisp-qr-img" />
                      )}
                      <div className="fisp-qr-label">Scan to verify</div>
                    </div>
                  </div>
                  <div className="fisp-issued">Issued: {genResult.issued_at ? new Date(genResult.issued_at).toLocaleString() : 'Just now'}</div>
                </div>
              )}
            </div>
          )}

          {/* ── Redeem Voucher ── */}
          {activeTab === 'redeem' && (
            <div className="fisp-panel">
              <h3 className="fisp-panel-title">Redeem FISP Voucher</h3>
              <p className="fisp-panel-desc">Enter the voucher ID to mark it as redeemed at the agro-dealer.</p>
              <form onSubmit={handleRedeem} className="fisp-form">
                <input className="fisp-input" value={redeemId} onChange={e => setRedeemId(e.target.value)} placeholder="Voucher UUID" />
                <button type="submit" className="btn-primary" disabled={redeemLoading || !redeemId.trim()}>
                  {redeemLoading ? 'Redeeming…' : 'Redeem Voucher'}
                </button>
              </form>
              {redeemError && <div className="fisp-error">{redeemError}</div>}
              {redeemResult && (
                <div className="fisp-result fisp-result-ok">
                  <div className="fisp-result-icon">✅</div>
                  <div>
                    <div className="fisp-result-status">REDEEMED</div>
                    <div className="fisp-result-reason">Voucher successfully marked as redeemed.</div>
                    <div className="fisp-result-farmer">Redeemed at: {redeemResult.redeemed_at ? new Date(redeemResult.redeemed_at).toLocaleString() : 'Just now'}</div>
                  </div>
                </div>
              )}
            </div>
          )}
          {/* ── Voucher List ── */}
          {activeTab === 'list' && (
            <div className="fp-table-card">
              <div className="fp-table-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="fp-count">{vouchers.length} vouchers</span>
                {vouchers.length > 0 && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '5px 12px', fontSize: 13 }}
                    onClick={() => {
                      exportToCsv('agrochain_fisp_vouchers', vouchers.map(v => ({
                        Voucher_ID: v.voucherRef || v.voucher_id,
                        Farmer: v.farmer?.full_name || v.farmer_id,
                        NRC: v.farmer?.nrc_number || '',
                        Input_Type: v.input_type,
                        Status: v.status,
                        Issued_At: v.issued_at || '',
                        Redeemed_At: v.redeemed_at || '',
                      })));
                    }}
                  >
                    📥 Export CSV
                  </button>
                )}
              </div>
              {vouchersLoading ? (
                <div className="fp-loading">Loading…</div>
              ) : vouchers.length === 0 ? (
                <div className="fp-empty"><div className="fp-empty-icon">🎟️</div><p>No vouchers found.</p></div>
              ) : (
                <table className="fp-table">
                  <thead><tr><th>ID</th><th>Farmer</th><th>Input Type</th><th>Status</th><th>Issued</th></tr></thead>
                  <tbody>
                    {vouchers.map(v => (
                      <tr key={v.voucher_id} className="fp-row">
                        <td className="fp-mono">{v.voucherRef || v.voucher_id}</td>
                        <td>{v.farmer?.full_name || v.farmer_id}</td>
                        <td>{v.input_type}</td>
                        <td><span className={`grade grade-${v.status === 'REDEEMED' ? 'A' : 'B'}`}>{v.status}</span></td>
                        <td>{v.issued_at ? new Date(v.issued_at).toLocaleDateString() : '—'}</td>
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
