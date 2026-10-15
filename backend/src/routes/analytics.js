// src/routes/analytics.js — Module 6: Dashboard & Analytics

const express = require('express');
const { db } = require('../firebase');
const { verifyToken } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { countByField, isToday, formatTimestamp } = require('../utils/format');

const router = express.Router();
router.use(verifyToken);

const ADMIN_ROLES = ['FRA_ADMIN', 'SUPER_ADMIN', 'Administrator', 'FISP_OFFICER', 'FIELD_AGENT'];

function ok(res, data, message = 'Success') { return res.json({ success: true, data, message }); }
function fail(res, message, status = 400) { return res.status(status).json({ success: false, data: null, message }); }

async function buildDashboardMetrics() {
  const [farmersSnap, agentsSnap, transportersSnap, vouchersSnap, deliveriesSnap, storageSnap, cyclesSnap] = await Promise.all([
    db.collection('farmers').get(),
    db.collection('users').where('role', 'in', ['Agent', 'FIELD_AGENT']).get(),
    db.collection('users').where('role', '==', 'Transporter').get(),
    db.collection('vouchers').get(),
    db.collection('deliveries').get(),
    db.collection('storageFacilities').get(),
    db.collection('fispCycles').orderBy('startDate', 'desc').limit(1).get(),
  ]);

  const vouchers = vouchersSnap.docs.map(d => d.data());
  const deliveries = deliveriesSnap.docs.map(d => d.data());
  const storage = storageSnap.docs.map(d => d.data());

  let totalStockKg = 0;
  let totalCapacityKg = 0;
  storage.forEach(s => {
    totalStockKg += s.currentStockKg || 0;
    totalCapacityKg += s.capacityKg || 0;
  });

  const vouchersIssuedToday = vouchers.filter(v => isToday(v.issuedAt)).length;
  const deliveriesInTransit = deliveries.filter(d => d.status === 'IN_TRANSIT').length;
  const storageUtilizationPct = totalCapacityKg > 0
    ? Math.round((totalStockKg / totalCapacityKg) * 1000) / 10
    : 0;

  const voucherStatusBreakdown = countByField(
    vouchers.map(v => ({ status: v.status || 'ISSUED' })),
    'status'
  );
  const deliveryStatusBreakdown = countByField(
    deliveries.map(d => ({ status: d.status || 'SCHEDULED' })),
    'status'
  );

  let redeemed = 0;
  let issued = 0;
  vouchers.forEach(v => {
    if (v.status === 'REDEEMED') redeemed++;
    else issued++;
  });

  return {
    totalFarmers: farmersSnap.size,
    totalAgents: agentsSnap.size,
    totalTransporters: transportersSnap.size,
    totalVouchers: vouchers.length,
    totalDeliveredKg: deliveries
      .filter(d => d.status === 'DELIVERED')
      .reduce((sum, d) => sum + (d.weightKg || 0), 0),
    vouchersRedeemed: redeemed,
    vouchersPending: issued,
    vouchersIssuedToday,
    deliveriesInTransit,
    storageUtilizationPct,
    totalStockKg,
    totalCapacityKg,
    voucherStatusBreakdown,
    deliveryStatusBreakdown,
    activeCycle: cyclesSnap.empty ? null : { id: cyclesSnap.docs[0].id, ...cyclesSnap.docs[0].data() },
  };
}

// ── GET /api/v1/analytics/dashboard ──────────────────────────────────────────
router.get('/dashboard', requireRole(...ADMIN_ROLES), async (req, res) => {
  try {
    const metrics = await buildDashboardMetrics();
    return ok(res, metrics, 'Dashboard analytics fetched.');
  } catch (err) {
    console.error('[analytics/dashboard]', err);
    return fail(res, 'Failed to fetch analytics.', 500);
  }
});

// ── GET /api/v1/analytics/farmers/stats ──────────────────────────────────────
router.get('/farmers/stats', requireRole(...ADMIN_ROLES), async (req, res) => {
  try {
    const [farmersSnap, farmsSnap] = await Promise.all([
      db.collection('farmers').get(),
      db.collectionGroup('farms').get(),
    ]);

    const byProvince = {};
    const byDistrict = {};
    farmersSnap.docs.forEach(d => {
      const f = d.data();
      const prov = f.province || 'Unknown';
      const dist = f.district || 'Unknown';
      byProvince[prov] = (byProvince[prov] || 0) + 1;
      byDistrict[dist] = (byDistrict[dist] || 0) + 1;
    });

    const byCropType = {};
    farmsSnap.docs.forEach(d => {
      const crop = d.data().cropType || 'Unknown';
      byCropType[crop] = (byCropType[crop] || 0) + 1;
    });

    const toSorted = (obj) => Object.entries(obj)
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count);

    const provinceSorted = toSorted(byProvince);
    const districtSorted = toSorted(byDistrict).slice(0, 10);

    return ok(res, {
      byProvince: provinceSorted.map(r => ({ province: r.key, count: r.count })),
      byDistrict: districtSorted.map(r => ({ district: r.key, count: r.count })),
      byCropType: toSorted(byCropType).map(r => ({ cropType: r.key, count: r.count })),
    }, 'Farmer stats fetched.');
  } catch (err) {
    console.error('[analytics/farmers/stats]', err);
    return fail(res, 'Failed to fetch farmer stats.', 500);
  }
});

// ── GET /api/v1/analytics/fisp/summary ─────────────────────────────────────────
router.get('/fisp/summary', requireRole(...ADMIN_ROLES), async (req, res) => {
  try {
    const [vouchersSnap, cyclesSnap] = await Promise.all([
      db.collection('vouchers').get(),
      db.collection('fispCycles').get(),
    ]);

    const cycleMap = {};
    cyclesSnap.docs.forEach(d => {
      cycleMap[d.id] = d.data().season || d.data().name || d.id;
    });

    const bySeason = {};
    const byInputType = {};

    vouchersSnap.docs.forEach(d => {
      const v = d.data();
      const season = cycleMap[v.cycleId] || v.cycleId || 'Unknown';
      if (!bySeason[season]) bySeason[season] = { season, total: 0, issued: 0, redeemed: 0, expired: 0 };
      bySeason[season].total++;
      if (v.status === 'REDEEMED') bySeason[season].redeemed++;
      else if (v.status === 'EXPIRED') bySeason[season].expired++;
      else bySeason[season].issued++;

      const inputType = v.inputType || 'Unknown';
      byInputType[inputType] = (byInputType[inputType] || 0) + 1;
    });

    const bySeasonArr = Object.values(bySeason).map(row => ({
      ...row,
      redemptionRate: row.total > 0 ? Math.round((row.redeemed / row.total) * 100) : 0,
    }));

    return ok(res, {
      bySeason: bySeasonArr,
      byInputType: Object.entries(byInputType).map(([inputType, count]) => ({ inputType, count })),
    }, 'FISP summary fetched.');
  } catch (err) {
    console.error('[analytics/fisp/summary]', err);
    return fail(res, 'Failed to fetch FISP summary.', 500);
  }
});

// ── GET /api/v1/analytics/regions ──────────────────────────────────────────────
router.get('/regions', requireRole(...ADMIN_ROLES), async (req, res) => {
  try {
    const farmersSnap = await db.collection('farmers').get();
    const regions = {};
    farmersSnap.docs.forEach(d => {
      const f = d.data();
      const key = `${f.province || 'Unknown'}|${f.district || 'Unknown'}`;
      if (!regions[key]) {
        regions[key] = { province: f.province || 'Unknown', district: f.district || 'Unknown', farmerCount: 0 };
      }
      regions[key].farmerCount++;
    });

    return ok(res, Object.values(regions).sort((a, b) => b.farmerCount - a.farmerCount), 'Regions fetched.');
  } catch (err) {
    console.error('[analytics/regions]', err);
    return fail(res, 'Failed to fetch regions.', 500);
  }
});

module.exports = router;
