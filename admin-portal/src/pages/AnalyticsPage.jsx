// src/pages/AnalyticsPage.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { analyticsService } from '../services/analyticsService';
import {
  Chart as ChartJS,
  ArcElement, Tooltip, Legend,
  CategoryScale, LinearScale, BarElement, Title,
} from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import './AnalyticsPage.css';

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement, Title);

const GREEN_PALETTE = ['#064e3b','#065f46','#047857','#059669','#10b981','#34d399','#6ee7b7','#a7f3d0'];

function getInitials(name = '') {
  const parts = name.trim().split(' ');
  return parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : (name[0]?.toUpperCase() ?? '?');
}

function KPICard({ icon, label, value, sub, alert }) {
  return (
    <div className={`kpi-card ${alert ? 'kpi-alert' : ''}`}>
      <div className="kpi-icon">{icon}</div>
      <div className="kpi-value">{value ?? '—'}</div>
      <div className="kpi-label">{label}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [farmerStats, setFarmerStats] = useState(null);
  const [fispSummary, setFispSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      analyticsService.getDashboard(),
      analyticsService.getFarmerStats(),
      analyticsService.getFispSummary(),
    ]).then(([d, f, fi]) => {
      setDashboard(d.data.data);
      setFarmerStats(f.data.data);
      setFispSummary(fi.data.data);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);


  // Chart data
  const farmersByProvinceData = farmerStats?.byProvince?.length ? {
    labels: farmerStats.byProvince.map(r => r.province),
    datasets: [{ data: farmerStats.byProvince.map(r => r.count), backgroundColor: GREEN_PALETTE, borderWidth: 0 }],
  } : null;

  const farmersByCropData = farmerStats?.byCropType?.length ? {
    labels: farmerStats.byCropType.map(r => r.cropType),
    datasets: [{
      label: 'Farms',
      data: farmerStats.byCropType.map(r => r.count),
      backgroundColor: '#16a34a',
      borderRadius: 6,
    }],
  } : null;

  const fispBySeasonData = fispSummary?.bySeason?.length ? {
    labels: fispSummary.bySeason.map(r => r.season),
    datasets: [
      { label: 'Issued',   data: fispSummary.bySeason.map(r => r.issued),   backgroundColor: '#16a34a', borderRadius: 4 },
      { label: 'Redeemed', data: fispSummary.bySeason.map(r => r.redeemed), backgroundColor: '#3b82f6', borderRadius: 4 },
      { label: 'Expired',  data: fispSummary.bySeason.map(r => r.expired),  backgroundColor: '#94a3b8', borderRadius: 4 },
    ],
  } : null;

  const voucherByTypeData = fispSummary?.byInputType?.length ? {
    labels: fispSummary.byInputType.map(r => r.inputType),
    datasets: [{ data: fispSummary.byInputType.map(r => r.count), backgroundColor: ['#16a34a', '#3b82f6', '#f59e0b'], borderWidth: 0 }],
  } : null;

  const barOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { font: { size: 12 } } } },
    scales: { x: { grid: { display: false } }, y: { grid: { color: '#f1f5f9' } } },
  };
  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { font: { size: 12 } } } },
  };

  return (
    <>
      {loading ? (
        <div className="analytics-loading">
          <div className="analytics-spinner" />
          <p>Loading analytics…</p>
        </div>
      ) : (
            <>
              {/* KPI Row */}
              <div className="kpi-grid">
                <KPICard icon="🌾" label="Total Farmers" value={dashboard?.totalFarmers?.toLocaleString()} />
                <KPICard icon="🎟️" label="Vouchers Today" value={dashboard?.vouchersIssuedToday} />
                <KPICard icon="🚚" label="In Transit" value={dashboard?.deliveriesInTransit} />
                <KPICard
                  icon="🏭"
                  label="Storage Utilisation"
                  value={dashboard ? `${dashboard.storageUtilizationPct}%` : '—'}
                  sub={dashboard ? `${(dashboard.totalStockKg||0).toLocaleString()} / ${(dashboard.totalCapacityKg||0).toLocaleString()} kg` : ''}
                  alert={dashboard?.storageUtilizationPct >= 85}
                />
              </div>

              {/* Charts Row 1 */}
              <div className="analytics-grid">
                {farmersByProvinceData && (
                  <div className="analytics-card analytics-card-md">
                    <div className="analytics-card-title">Farmers by Province</div>
                    <div className="analytics-chart-wrap">
                      <Doughnut data={farmersByProvinceData} options={doughnutOptions} />
                    </div>
                  </div>
                )}
                {farmersByCropData && (
                  <div className="analytics-card analytics-card-lg">
                    <div className="analytics-card-title">Farms by Crop Type</div>
                    <div className="analytics-chart-wrap">
                      <Bar data={farmersByCropData} options={{ ...barOptions, plugins: { ...barOptions.plugins, legend: { display: false } } }} />
                    </div>
                  </div>
                )}
              </div>

              {/* Charts Row 2 */}
              <div className="analytics-grid">
                {fispBySeasonData && (
                  <div className="analytics-card analytics-card-lg">
                    <div className="analytics-card-title">FISP Vouchers by Season</div>
                    <div className="analytics-chart-wrap">
                      <Bar data={fispBySeasonData} options={barOptions} />
                    </div>
                  </div>
                )}
                {voucherByTypeData && (
                  <div className="analytics-card analytics-card-md">
                    <div className="analytics-card-title">Vouchers by Input Type</div>
                    <div className="analytics-chart-wrap">
                      <Doughnut data={voucherByTypeData} options={doughnutOptions} />
                    </div>
                  </div>
                )}
              </div>

              {/* FISP Season Table */}
              {fispSummary?.bySeason?.length > 0 && (
                <div className="fp-table-card" style={{ marginBottom: 28 }}>
                  <div className="fp-table-header"><span className="fp-count">FISP Cycle Summary</span></div>
                  <table className="fp-table">
                    <thead>
                      <tr><th>Season</th><th>Total Vouchers</th><th>Issued</th><th>Redeemed</th><th>Expired</th><th>Redemption Rate</th></tr>
                    </thead>
                    <tbody>
                      {fispSummary.bySeason.map(row => (
                        <tr key={row.season} className="fp-row">
                          <td><strong>{row.season}</strong></td>
                          <td>{row.total}</td>
                          <td>{row.issued}</td>
                          <td>{row.redeemed}</td>
                          <td>{row.expired}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div style={{ flex: 1, height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                <div style={{ width: `${row.redemptionRate}%`, height: '100%', background: '#16a34a', borderRadius: 3 }} />
                              </div>
                              <span style={{ fontSize: 12, fontWeight: 700, color: '#16a34a', width: 36 }}>{row.redemptionRate}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Farmer Districts Top 10 */}
              {farmerStats?.byDistrict?.length > 0 && (
                <div className="fp-table-card">
                  <div className="fp-table-header"><span className="fp-count">Top Districts by Farmer Count</span></div>
                  <table className="fp-table">
                    <thead><tr><th>District</th><th>Farmers</th><th>Share</th></tr></thead>
                    <tbody>
                      {farmerStats.byDistrict.map(row => {
                        const pct = dashboard?.totalFarmers > 0 ? Math.round((row.count / dashboard.totalFarmers) * 100) : 0;
                        return (
                          <tr key={row.district} className="fp-row">
                            <td><strong>{row.district}</strong></td>
                            <td>{row.count}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <div style={{ flex: 1, height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                                  <div style={{ width: `${pct}%`, height: '100%', background: '#059669', borderRadius: 3 }} />
                                </div>
                                <span style={{ fontSize: 12, color: '#64748b', width: 36 }}>{pct}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
        </>
      )}
    </>
  );
}
