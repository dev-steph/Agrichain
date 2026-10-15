// src/routes/fisp.js — Module 2: Farmer Input Support Programme (FISP)

const express = require('express');
const { body, validationResult } = require('express-validator');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const { db, admin } = require('../firebase');
const { verifyToken } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { formatFarmer, formatVoucher, formatTimestamp, normalizeInputType } = require('../utils/format');

const router = express.Router();
router.use(verifyToken);

const ALL_ROLES = ['Farmer', 'Agent', 'Dealer', 'Transporter', 'Administrator', 'FARMER', 'FIELD_AGENT', 'FISP_OFFICER', 'FRA_ADMIN', 'SUPER_ADMIN'];
const FISP_WRITE_ROLES = ['FISP_OFFICER', 'FRA_ADMIN', 'SUPER_ADMIN', 'FIELD_AGENT', 'Agent', 'Administrator'];

function ok(res, data, message = 'Success', status = 200) {
  return res.status(status).json({ success: true, data, message });
}
function fail(res, message, status = 400) { return res.status(status).json({ success: false, data: null, message }); }
function handleValidation(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) { fail(res, errors.array().map(e => e.msg).join(' '), 422); return false; }
  return true;
}

async function getActiveCycle() {
  const snap = await db.collection('fispCycles').orderBy('startDate', 'desc').limit(1).get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  return { id: doc.id, ...doc.data() };
}

async function checkEligibility(farmerId, cycleId) {
  const farmer = await db.collection('farmers').doc(farmerId).get();
  if (!farmer.exists) return { error: 'Farmer not found.', status: 404 };

  const farmsSnap = await db.collection('farmers').doc(farmerId).collection('farms').get();
  let totalHectares = 0;
  farmsSnap.forEach(f => { totalHectares += f.data().sizeHectares || 0; });

  const existingVouchers = await db.collection('vouchers')
    .where('farmerId', '==', farmerId)
    .where('cycleId', '==', cycleId)
    .get();

  const isEligible = totalHectares >= 0.5 && existingVouchers.empty;
  let reason = 'Eligible for FISP inputs this season.';
  if (totalHectares < 0.5) reason = 'Farm size too small (must be >= 0.5 ha)';
  else if (!existingVouchers.empty) reason = 'Already received voucher for this cycle';

  const cycleSnap = await db.collection('fispCycles').doc(cycleId).get();
  const cycle = cycleSnap.exists ? { id: cycleSnap.id, ...cycleSnap.data() } : { id: cycleId };

  return {
    eligible: isEligible,
    isEligible,
    reason,
    totalHectares,
    farmer: formatFarmer(farmer),
    cycle: { id: cycle.id, season: cycle.season || cycle.name || cycle.id },
  };
}

// ── GET /api/v1/fisp/cycles ──────────────────────────────────────────────────
router.get('/cycles', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('fispCycles').orderBy('startDate', 'desc').get();
    return ok(res, snap.docs.map(d => ({ id: d.id, ...d.data() })), 'Cycles fetched.');
  } catch (err) { return fail(res, 'Failed to fetch cycles.', 500); }
});

// ── POST /api/v1/fisp/eligibility-check ──────────────────────────────────────
router.post('/eligibility-check', requireRole(...ALL_ROLES), [
  body('nrcNumber').trim().notEmpty().withMessage('NRC Number is required.'),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const { nrcNumber } = req.body;
    const farmerSnap = await db.collection('farmers').where('nrcNumber', '==', nrcNumber).limit(1).get();
    if (farmerSnap.empty) return fail(res, 'No farmer found with this NRC number.', 404);

    const farmerDoc = farmerSnap.docs[0];
    const cycle = await getActiveCycle();
    if (!cycle) return fail(res, 'No active FISP cycle configured.', 404);

    const result = await checkEligibility(farmerDoc.id, cycle.id);
    return ok(res, result, 'Eligibility checked.');
  } catch (err) {
    console.error('[fisp/eligibility-check]', err);
    return fail(res, 'Failed to check eligibility.', 500);
  }
});

// ── GET /api/v1/fisp/eligibility/:farmerId ───────────────────────────────────
router.get('/eligibility/:farmerId', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const { cycleId } = req.query;
    if (!cycleId) return fail(res, 'cycleId is required.', 400);
    const result = await checkEligibility(req.params.farmerId, cycleId);
    if (result.error) return fail(res, result.error, result.status);
    return ok(res, result, 'Eligibility checked.');
  } catch (err) {
    return fail(res, 'Failed to check eligibility.', 500);
  }
});

// ── POST /api/v1/fisp/vouchers/generate ────────────────────────────────────────
router.post('/vouchers/generate', requireRole(...FISP_WRITE_ROLES), [
  body('farmerId').trim().notEmpty(),
  body('inputType').trim().notEmpty(),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    let { farmerId, cycleId, inputType } = req.body;
    inputType = normalizeInputType(inputType);

    if (!['Fertilizer', 'Seed', 'Mixed'].includes(inputType)) {
      return fail(res, 'Invalid input type. Use SEEDS, FERTILIZER, or EQUIPMENT.', 422);
    }

    if (!cycleId) {
      const active = await getActiveCycle();
      if (!active) return fail(res, 'No active FISP cycle. Provide cycleId or create a cycle.', 400);
      cycleId = active.id;
    }

    const farmerSnap = await db.collection('farmers').doc(farmerId).get();
    if (!farmerSnap.exists) return fail(res, 'Farmer not found.', 404);

    const existing = await db.collection('vouchers')
      .where('farmerId', '==', farmerId)
      .where('cycleId', '==', cycleId)
      .get();
    if (!existing.empty) return fail(res, 'Farmer already has a voucher for this cycle.', 409);

    const qrData = { vId: uuidv4(), fId: farmerId, cId: cycleId, t: Date.now() };
    const qrCodeImage = await QRCode.toDataURL(JSON.stringify(qrData));

    const vRef = db.collection('vouchers').doc();
    const voucher = {
      voucherId: vRef.id,
      farmerId,
      cycleId,
      inputType,
      status: 'ISSUED',
      qrCodeImage,
      qrDataStr: JSON.stringify(qrData),
      issuedAt: admin.firestore.FieldValue.serverTimestamp(),
      issuedBy: req.user.uid,
    };
    await vRef.set(voucher);

    const formatted = formatVoucher({ id: vRef.id, ...voucher, issuedAt: new Date() });
    formatted.farmer = formatFarmer(farmerSnap);

    return ok(res, formatted, 'Voucher generated.', 201);
  } catch (err) {
    console.error('[fisp/vouchers/generate]', err);
    return fail(res, 'Failed to generate voucher.', 500);
  }
});

// ── GET /api/v1/fisp/vouchers ─────────────────────────────────────────────────
router.get('/vouchers', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    let { farmerId, status } = req.query;

    // If requester is a farmer without explicit farmerId, resolve their farmerId
    const role = req.user.role;
    if ((role === 'Farmer' || role === 'FARMER') && !farmerId) {
      const userSnap = await db.collection('users').doc(req.user.uid).get();
      if (userSnap.exists) {
        const u = userSnap.data();
        if (u.farmerId) {
          farmerId = u.farmerId;
        } else if (u.nrc) {
          const fSnap = await db.collection('farmers').where('nrcNumber', '==', u.nrc).limit(1).get();
          if (!fSnap.empty) farmerId = fSnap.docs[0].id;
        }
      }
    }

    const snap = await db.collection('vouchers').get();
    let docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));

    if (farmerId) docs = docs.filter(d => d.farmerId === farmerId);
    if (status) docs = docs.filter(d => d.status === status);

    // Sort by issuedAt desc in memory
    docs.sort((a, b) => {
      const ta = a.issuedAt?.toDate ? a.issuedAt.toDate().getTime()
        : a.issuedAt?._seconds ? a.issuedAt._seconds * 1000
        : a.issuedAt ? new Date(a.issuedAt).getTime() : 0;
      const tb = b.issuedAt?.toDate ? b.issuedAt.toDate().getTime()
        : b.issuedAt?._seconds ? b.issuedAt._seconds * 1000
        : b.issuedAt ? new Date(b.issuedAt).getTime() : 0;
      return tb - ta;
    });

    const vouchers = await Promise.all(docs.map(async d => {
      const formatted = formatVoucher(d);
      if (d.farmerId) {
        const farmerSnap = await db.collection('farmers').doc(d.farmerId).get();
        if (farmerSnap.exists) formatted.farmer = formatFarmer(farmerSnap);
      }
      return formatted;
    }));
    return ok(res, vouchers, 'Vouchers fetched.');
  } catch (err) {
    console.error('[fisp/vouchers]', err);
    return fail(res, 'Failed to fetch vouchers.', 500);
  }
});

// ── GET /api/v1/fisp/vouchers/:id ─────────────────────────────────────────────
router.get('/vouchers/:id', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('vouchers').doc(req.params.id).get();
    if (!snap.exists) return fail(res, 'Voucher not found.', 404);

    const voucher = formatVoucher({ id: snap.id, ...snap.data() });
    const farmerSnap = await db.collection('farmers').doc(snap.data().farmerId).get();
    if (farmerSnap.exists) voucher.farmer = formatFarmer(farmerSnap);

    return ok(res, voucher, 'Voucher fetched.');
  } catch (err) {
    return fail(res, 'Failed to fetch voucher.', 500);
  }
});

// ── POST /api/v1/fisp/vouchers/:id/redeem ─────────────────────────────────────
router.post('/vouchers/:id/redeem', requireRole('Dealer', 'FRA_ADMIN', 'SUPER_ADMIN', 'Administrator', 'FISP_OFFICER'), async (req, res) => {
  try {
    const vRef = db.collection('vouchers').doc(req.params.id);
    const snap = await vRef.get();
    if (!snap.exists) return fail(res, 'Voucher not found.', 404);

    const voucher = snap.data();
    if (voucher.status === 'REDEEMED') return fail(res, 'Voucher has already been redeemed.', 400);

    const updates = {
      status: 'REDEEMED',
      redeemedAt: admin.firestore.FieldValue.serverTimestamp(),
      redeemedBy: req.user.uid,
    };
    await vRef.update(updates);

    const formatted = formatVoucher({ id: snap.id, ...voucher, ...updates, redeemedAt: new Date() });
    return ok(res, formatted, 'Voucher successfully redeemed.');
  } catch (err) {
    return fail(res, 'Failed to redeem voucher.', 500);
  }
});

module.exports = router;
