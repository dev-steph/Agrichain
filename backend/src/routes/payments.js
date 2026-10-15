// src/routes/payments.js — Module 3: Farmer Payment System
// Payment calculation, approval workflow, and history.
// NOTE: Mobile money / bank gateway integration is intentionally omitted.
// Disbursement statuses stop at READY_FOR_DISBURSEMENT or can be marked COMPLETED manually for demos.

const express = require('express');
const { body, validationResult } = require('express-validator');
const { db, admin } = require('../firebase');
const { verifyToken } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { formatTimestamp, formatFarmer } = require('../utils/format');

const router = express.Router();
router.use(verifyToken);

const ALL_ROLES = [
  'Farmer', 'Agent', 'Dealer', 'Transporter', 'Administrator',
  'FARMER', 'FIELD_AGENT', 'FISP_OFFICER', 'FRA_ADMIN', 'SUPER_ADMIN',
];
const OFFICER_ROLES = [
  'Administrator', 'FRA_ADMIN', 'SUPER_ADMIN', 'FIELD_AGENT', 'Agent', 'FISP_OFFICER',
];
const APPROVER_ROLES = ['Administrator', 'FRA_ADMIN', 'SUPER_ADMIN'];

// Default market prices in ZMW ngwee (integer cents). 1 ZMW = 100 ngwee.
const DEFAULT_PRICES_NGWEE = {
  Maize: 450,      // ZMW 4.50 / kg
  Soya: 900,
  Groundnuts: 1200,
  Sunflower: 700,
  Cotton: 550,
  Cassava: 300,
  Sorghum: 400,
  Millet: 400,
  Rice: 800,
  Beans: 1000,
};

function ok(res, data, message = 'Success', pagination, status = 200) {
  const body = { success: true, data, message };
  if (pagination) body.pagination = pagination;
  return res.status(status).json(body);
}
function fail(res, message, status = 400) {
  return res.status(status).json({ success: false, data: null, message });
}
function handleValidation(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    fail(res, errors.array().map(e => e.msg).join(' '), 422);
    return false;
  }
  return true;
}

function formatPayment(doc, extras = {}) {
  const d = doc.data ? { id: doc.id, ...doc.data() } : doc;
  return {
    payment_id: d.paymentId || d.id,
    farmer_id: d.farmerId,
    farmer_name: extras.farmerName || d.farmerName || null,
    farmer_phone: extras.farmerPhone || d.farmerPhone || null,
    delivery_id: d.deliveryId || null,
    commodity_type: d.commodityType,
    weight_kg: d.weightKg ?? 0,
    price_per_kg_ngwee: d.pricePerKgNgwee ?? 0,
    amount_ngwee: d.amountNgwee ?? 0,
    amount_zmw: ((d.amountNgwee ?? 0) / 100).toFixed(2),
    currency: 'ZMW',
    status: d.status || 'PENDING_APPROVAL',
    quality_grade: d.qualityGrade || null,
    notes: d.notes || null,
    batch_id: d.batchId || null,
    approved_by: d.approvedBy || null,
    approved_at: formatTimestamp(d.approvedAt),
    completed_at: formatTimestamp(d.completedAt),
    created_at: formatTimestamp(d.createdAt),
    created_by: d.createdBy || null,
    // Gateway fields reserved for future integration
    mobile_money_ref: d.mobileMoneyRef || null,
    disbursement_channel: d.disbursementChannel || null,
  };
}

async function resolvePriceNgwee(commodityType) {
  try {
    const snap = await db.collection('marketPrices')
      .where('commodityType', '==', commodityType)
      .limit(1)
      .get();
    if (!snap.empty) {
      const p = snap.docs[0].data();
      return p.pricePerKgNgwee ?? p.priceNgwee ?? DEFAULT_PRICES_NGWEE[commodityType] ?? 450;
    }
  } catch (_) { /* fall through */ }
  return DEFAULT_PRICES_NGWEE[commodityType] || 450;
}

async function enrichPayment(doc) {
  const data = doc.data ? { id: doc.id, ...doc.data() } : doc;
  let farmerName = data.farmerName || null;
  let farmerPhone = data.farmerPhone || null;
  if (data.farmerId && (!farmerName || !farmerPhone)) {
    const farmerSnap = await db.collection('farmers').doc(data.farmerId).get();
    if (farmerSnap.exists) {
      const f = farmerSnap.data();
      farmerName = farmerName || f.fullName;
      farmerPhone = farmerPhone || f.phone;
    }
  }
  return formatPayment(data, { farmerName, farmerPhone });
}

// ── GET /api/v1/payments/prices ──────────────────────────────────────────────
router.get('/prices', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('marketPrices').get();
    if (snap.empty) {
      const defaults = Object.entries(DEFAULT_PRICES_NGWEE).map(([commodityType, pricePerKgNgwee]) => ({
        commodity_type: commodityType,
        price_per_kg_ngwee: pricePerKgNgwee,
        price_per_kg_zmw: (pricePerKgNgwee / 100).toFixed(2),
        currency: 'ZMW',
      }));
      return ok(res, defaults, 'Default market prices (no custom prices configured).');
    }
    const prices = snap.docs.map(d => {
      const p = d.data();
      const ngwee = p.pricePerKgNgwee ?? p.priceNgwee ?? 0;
      return {
        price_id: d.id,
        commodity_type: p.commodityType,
        price_per_kg_ngwee: ngwee,
        price_per_kg_zmw: (ngwee / 100).toFixed(2),
        currency: 'ZMW',
        updated_at: formatTimestamp(p.updatedAt),
      };
    });
    return ok(res, prices, 'Market prices fetched.');
  } catch (err) {
    console.error('[payments/prices]', err);
    return fail(res, 'Failed to fetch prices.', 500);
  }
});

// ── PUT /api/v1/payments/prices ──────────────────────────────────────────────
router.put('/prices', requireRole(...APPROVER_ROLES), [
  body('commodityType').trim().notEmpty(),
  body('pricePerKgNgwee').isInt({ min: 1 }).withMessage('Price must be integer ngwee (cents).'),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const { commodityType, pricePerKgNgwee } = req.body;
    const existing = await db.collection('marketPrices')
      .where('commodityType', '==', commodityType)
      .limit(1)
      .get();

    let ref;
    if (existing.empty) {
      ref = db.collection('marketPrices').doc();
      await ref.set({
        commodityType,
        pricePerKgNgwee: parseInt(pricePerKgNgwee, 10),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedBy: req.user.uid,
      });
    } else {
      ref = existing.docs[0].ref;
      await ref.update({
        pricePerKgNgwee: parseInt(pricePerKgNgwee, 10),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedBy: req.user.uid,
      });
    }

    return ok(res, {
      commodity_type: commodityType,
      price_per_kg_ngwee: parseInt(pricePerKgNgwee, 10),
      price_per_kg_zmw: (parseInt(pricePerKgNgwee, 10) / 100).toFixed(2),
    }, 'Market price updated.');
  } catch (err) {
    console.error('[payments/prices put]', err);
    return fail(res, 'Failed to update price.', 500);
  }
});

// ── POST /api/v1/payments/calculate ──────────────────────────────────────────
router.post('/calculate', requireRole(...ALL_ROLES), [
  body('weightKg').isFloat({ min: 0.01 }).withMessage('Weight in kg is required.'),
  body('commodityType').trim().notEmpty().withMessage('Commodity type is required.'),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const weightKg = parseFloat(req.body.weightKg);
    const commodityType = req.body.commodityType;
    const pricePerKgNgwee = req.body.pricePerKgNgwee
      ? parseInt(req.body.pricePerKgNgwee, 10)
      : await resolvePriceNgwee(commodityType);

    // Amount stored as integer ngwee — never float
    const amountNgwee = Math.round(weightKg * pricePerKgNgwee);

    return ok(res, {
      commodity_type: commodityType,
      weight_kg: weightKg,
      price_per_kg_ngwee: pricePerKgNgwee,
      price_per_kg_zmw: (pricePerKgNgwee / 100).toFixed(2),
      amount_ngwee: amountNgwee,
      amount_zmw: (amountNgwee / 100).toFixed(2),
      currency: 'ZMW',
    }, 'Payment calculated.');
  } catch (err) {
    console.error('[payments/calculate]', err);
    return fail(res, 'Failed to calculate payment.', 500);
  }
});

// ── POST /api/v1/payments/initiate ───────────────────────────────────────────
router.post('/initiate', requireRole(...OFFICER_ROLES), [
  body('farmerId').trim().notEmpty(),
  body('commodityType').trim().notEmpty(),
  body('weightKg').isFloat({ min: 0.01 }),
  body('qualityGrade').optional().trim(),
  body('deliveryId').optional().trim(),
  body('notes').optional().trim(),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const {
      farmerId, commodityType, weightKg, qualityGrade, deliveryId, notes, pricePerKgNgwee,
    } = req.body;

    const farmerSnap = await db.collection('farmers').doc(farmerId).get();
    if (!farmerSnap.exists) return fail(res, 'Farmer not found.', 404);
    const farmer = farmerSnap.data();

    const price = pricePerKgNgwee
      ? parseInt(pricePerKgNgwee, 10)
      : await resolvePriceNgwee(commodityType);
    const weight = parseFloat(weightKg);
    const amountNgwee = Math.round(weight * price);

    const pRef = db.collection('payments').doc();
    const payment = {
      paymentId: pRef.id,
      farmerId,
      farmerName: farmer.fullName || null,
      farmerPhone: farmer.phone || null,
      deliveryId: deliveryId || null,
      commodityType,
      weightKg: weight,
      pricePerKgNgwee: price,
      amountNgwee,
      qualityGrade: qualityGrade || null,
      notes: notes || null,
      status: 'PENDING_APPROVAL',
      batchId: null,
      mobileMoneyRef: null,
      disbursementChannel: null,
      createdBy: req.user.uid,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await pRef.set(payment);

    return ok(res, formatPayment({ id: pRef.id, ...payment, createdAt: new Date() }),
      'Payment initiated — awaiting officer approval.', null, 201);
  } catch (err) {
    console.error('[payments/initiate]', err);
    return fail(res, 'Failed to initiate payment.', 500);
  }
});

// ── POST /api/v1/payments/bulk ───────────────────────────────────────────────
// Create a batch of payments for a produce collection event.
router.post('/bulk', requireRole(...OFFICER_ROLES), [
  body('items').isArray({ min: 1 }).withMessage('items array is required.'),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const { items, notes } = req.body;
    const batchId = `BATCH-${Date.now().toString(36).toUpperCase()}`;
    const created = [];

    for (const item of items) {
      if (!item.farmerId || !item.commodityType || !item.weightKg) {
        return fail(res, 'Each item needs farmerId, commodityType, and weightKg.', 422);
      }

      const farmerSnap = await db.collection('farmers').doc(item.farmerId).get();
      if (!farmerSnap.exists) {
        return fail(res, `Farmer not found: ${item.farmerId}`, 404);
      }
      const farmer = farmerSnap.data();
      const price = item.pricePerKgNgwee
        ? parseInt(item.pricePerKgNgwee, 10)
        : await resolvePriceNgwee(item.commodityType);
      const weight = parseFloat(item.weightKg);
      const amountNgwee = Math.round(weight * price);

      const pRef = db.collection('payments').doc();
      const payment = {
        paymentId: pRef.id,
        farmerId: item.farmerId,
        farmerName: farmer.fullName || null,
        farmerPhone: farmer.phone || null,
        deliveryId: item.deliveryId || null,
        commodityType: item.commodityType,
        weightKg: weight,
        pricePerKgNgwee: price,
        amountNgwee,
        qualityGrade: item.qualityGrade || null,
        notes: notes || item.notes || null,
        status: 'PENDING_APPROVAL',
        batchId,
        mobileMoneyRef: null,
        disbursementChannel: null,
        createdBy: req.user.uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      };
      await pRef.set(payment);
      created.push(formatPayment({ id: pRef.id, ...payment, createdAt: new Date() }));
    }

    const totalNgwee = created.reduce((s, p) => s + p.amount_ngwee, 0);
    return ok(res, {
      batch_id: batchId,
      count: created.length,
      total_amount_ngwee: totalNgwee,
      total_amount_zmw: (totalNgwee / 100).toFixed(2),
      payments: created,
    }, `Bulk payment batch created (${created.length} payments).`, null, 201);
  } catch (err) {
    console.error('[payments/bulk]', err);
    return fail(res, 'Failed to create bulk payments.', 500);
  }
});

// ── GET /api/v1/payments/history ─────────────────────────────────────────────
router.get('/history', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const { status, batchId, page = 1, limit: lim = 20 } = req.query;
    let { farmerId } = req.query;
    const limitN = Math.min(parseInt(lim, 10) || 20, 50);

    // Farmers only see their own payments (match by linked farmer profile NRC/phone or explicit farmerId)
    const role = req.user.role;
    if ((role === 'Farmer' || role === 'FARMER') && !farmerId) {
      const userSnap = await db.collection('users').doc(req.user.uid).get();
      if (userSnap.exists) {
        const u = userSnap.data();
        if (u.farmerId) {
          farmerId = u.farmerId;
        } else if (u.nrc) {
          const farmerSnap = await db.collection('farmers').where('nrcNumber', '==', u.nrc).limit(1).get();
          if (!farmerSnap.empty) farmerId = farmerSnap.docs[0].id;
        }
      }
    }

    const snap = await db.collection('payments').get();
    let docs = snap.docs;

    if (farmerId) docs = docs.filter(d => d.data().farmerId === farmerId);
    if (status) docs = docs.filter(d => d.data().status === status);
    if (batchId) docs = docs.filter(d => d.data().batchId === batchId);

    // Sort by createdAt desc in memory safely
    docs.sort((a, b) => {
      const da = a.data();
      const db_data = b.data();
      const ta = da.createdAt?.toDate ? da.createdAt.toDate().getTime()
        : da.createdAt?._seconds ? da.createdAt._seconds * 1000
        : da.createdAt ? new Date(da.createdAt).getTime() : 0;
      const tb = db_data.createdAt?.toDate ? db_data.createdAt.toDate().getTime()
        : db_data.createdAt?._seconds ? db_data.createdAt._seconds * 1000
        : db_data.createdAt ? new Date(db_data.createdAt).getTime() : 0;
      return tb - ta;
    });

    const total = docs.length;
    const offset = (parseInt(page, 10) - 1) * limitN;
    const paged = docs.slice(offset, offset + limitN);
    const enriched = await Promise.all(paged.map(d => enrichPayment(d)));

    return ok(res, enriched, 'Payment history fetched.', {
      page: parseInt(page, 10),
      limit: limitN,
      total,
      pages: Math.ceil(total / limitN) || 1,
    });
  } catch (err) {
    console.error('[payments/history]', err);
    return fail(res, 'Failed to fetch payment history.', 500);
  }
});

// ── GET /api/v1/payments/queue ───────────────────────────────────────────────
// Pending approvals for officers
router.get('/queue', requireRole(...OFFICER_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('payments')
      .where('status', '==', 'PENDING_APPROVAL')
      .get();

    const payments = await Promise.all(snap.docs.map(d => enrichPayment(d)));
    // Sort newest first
    payments.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

    const totalNgwee = payments.reduce((s, p) => s + (p.amount_ngwee || 0), 0);
    return ok(res, {
      count: payments.length,
      total_amount_ngwee: totalNgwee,
      total_amount_zmw: (totalNgwee / 100).toFixed(2),
      payments,
    }, 'Approval queue fetched.');
  } catch (err) {
    console.error('[payments/queue]', err);
    return fail(res, 'Failed to fetch payment queue.', 500);
  }
});

// ── GET /api/v1/payments/summary ─────────────────────────────────────────────
router.get('/summary', requireRole(...OFFICER_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('payments').get();
    const byStatus = {};
    let totalPaidNgwee = 0;
    let totalPendingNgwee = 0;

    snap.docs.forEach(d => {
      const p = d.data();
      const st = p.status || 'PENDING_APPROVAL';
      byStatus[st] = (byStatus[st] || 0) + 1;
      if (st === 'COMPLETED') totalPaidNgwee += p.amountNgwee || 0;
      if (st === 'PENDING_APPROVAL' || st === 'APPROVED' || st === 'READY_FOR_DISBURSEMENT') {
        totalPendingNgwee += p.amountNgwee || 0;
      }
    });

    return ok(res, {
      total_payments: snap.size,
      by_status: Object.entries(byStatus).map(([status, count]) => ({ status, count })),
      total_paid_ngwee: totalPaidNgwee,
      total_paid_zmw: (totalPaidNgwee / 100).toFixed(2),
      total_pending_ngwee: totalPendingNgwee,
      total_pending_zmw: (totalPendingNgwee / 100).toFixed(2),
    }, 'Payment summary fetched.');
  } catch (err) {
    console.error('[payments/summary]', err);
    return fail(res, 'Failed to fetch payment summary.', 500);
  }
});

// ── GET /api/v1/payments/:id ─────────────────────────────────────────────────
router.get('/:id', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('payments').doc(req.params.id).get();
    if (!snap.exists) return fail(res, 'Payment not found.', 404);
    return ok(res, await enrichPayment(snap), 'Payment fetched.');
  } catch (err) {
    return fail(res, 'Failed to fetch payment.', 500);
  }
});

// ── PUT /api/v1/payments/:id/approve ─────────────────────────────────────────
router.put('/:id/approve', requireRole(...APPROVER_ROLES), async (req, res) => {
  try {
    const ref = db.collection('payments').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'Payment not found.', 404);

    const current = snap.data();
    if (current.status !== 'PENDING_APPROVAL') {
      return fail(res, `Cannot approve payment in status ${current.status}.`, 400);
    }

    await ref.update({
      status: 'APPROVED',
      approvedBy: req.user.uid,
      approvedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const updated = await ref.get();
    return ok(res, await enrichPayment(updated),
      'Payment approved. Gateway disbursement not enabled — mark ready or complete manually.');
  } catch (err) {
    console.error('[payments/approve]', err);
    return fail(res, 'Failed to approve payment.', 500);
  }
});

// ── POST /api/v1/payments/batch-approve ──────────────────────────────────────
router.post('/batch-approve', requireRole(...APPROVER_ROLES), [
  body('paymentIds').isArray({ min: 1 }).withMessage('paymentIds array is required.'),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const { paymentIds } = req.body;
    let approvedCount = 0;
    const batch = db.batch();

    for (const id of paymentIds) {
      const ref = db.collection('payments').doc(id);
      const snap = await ref.get();
      if (snap.exists && snap.data().status === 'PENDING_APPROVAL') {
        batch.update(ref, {
          status: 'APPROVED',
          approvedBy: req.user.uid,
          approvedAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        approvedCount++;
      }
    }

    if (approvedCount > 0) {
      await batch.commit();
    }

    return ok(res, { approved_count: approvedCount },
      `Successfully approved ${approvedCount} payment(s).`);
  } catch (err) {
    console.error('[payments/batch-approve]', err);
    return fail(res, 'Failed to batch approve payments.', 500);
  }
});

// ── PUT /api/v1/payments/:id/reject ──────────────────────────────────────────
router.put('/:id/reject', requireRole(...APPROVER_ROLES), [
  body('reason').optional().trim(),
], async (req, res) => {
  try {
    const ref = db.collection('payments').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'Payment not found.', 404);

    if (snap.data().status !== 'PENDING_APPROVAL') {
      return fail(res, 'Only pending payments can be rejected.', 400);
    }

    await ref.update({
      status: 'REJECTED',
      notes: req.body.reason || snap.data().notes || 'Rejected by officer',
      approvedBy: req.user.uid,
      approvedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const updated = await ref.get();
    return ok(res, await enrichPayment(updated), 'Payment rejected.');
  } catch (err) {
    return fail(res, 'Failed to reject payment.', 500);
  }
});

// ── PUT /api/v1/payments/:id/ready ───────────────────────────────────────────
// Marks approved payment as ready for future gateway disbursement (no API call).
router.put('/:id/ready', requireRole(...APPROVER_ROLES), async (req, res) => {
  try {
    const ref = db.collection('payments').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'Payment not found.', 404);

    if (snap.data().status !== 'APPROVED') {
      return fail(res, 'Only APPROVED payments can be marked ready for disbursement.', 400);
    }

    await ref.update({
      status: 'READY_FOR_DISBURSEMENT',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const updated = await ref.get();
    return ok(res, await enrichPayment(updated),
      'Payment ready for disbursement. Payment gateway integration is not configured.');
  } catch (err) {
    return fail(res, 'Failed to update payment.', 500);
  }
});

// ── PUT /api/v1/payments/:id/complete ────────────────────────────────────────
// Demo/manual completion without calling MoMo/Airtel/Zamtel APIs.
router.put('/:id/complete', requireRole(...APPROVER_ROLES), [
  body('mobileMoneyRef').optional().trim(),
  body('disbursementChannel').optional().isIn(['MTN_MOMO', 'AIRTEL_MONEY', 'ZAMTEL_MONEY', 'BANK', 'CASH', 'MANUAL']),
], async (req, res) => {
  try {
    const ref = db.collection('payments').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'Payment not found.', 404);

    const st = snap.data().status;
    if (!['APPROVED', 'READY_FOR_DISBURSEMENT'].includes(st)) {
      return fail(res, 'Payment must be APPROVED or READY_FOR_DISBURSEMENT before completion.', 400);
    }

    await ref.update({
      status: 'COMPLETED',
      mobileMoneyRef: req.body.mobileMoneyRef || `MANUAL-${Date.now()}`,
      disbursementChannel: req.body.disbursementChannel || 'MANUAL',
      completedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const updated = await ref.get();
    return ok(res, await enrichPayment(updated),
      'Payment marked completed (manual — no payment gateway called).');
  } catch (err) {
    console.error('[payments/complete]', err);
    return fail(res, 'Failed to complete payment.', 500);
  }
});

// ── POST /api/v1/payments/batch/:batchId/approve ─────────────────────────────
router.post('/batch/:batchId/approve', requireRole(...APPROVER_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('payments')
      .where('batchId', '==', req.params.batchId)
      .where('status', '==', 'PENDING_APPROVAL')
      .get();

    if (snap.empty) return fail(res, 'No pending payments found for this batch.', 404);

    const batch = db.batch();
    snap.docs.forEach(d => {
      batch.update(d.ref, {
        status: 'APPROVED',
        approvedBy: req.user.uid,
        approvedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });
    await batch.commit();

    return ok(res, {
      batch_id: req.params.batchId,
      approved_count: snap.size,
    }, `${snap.size} payments approved.`);
  } catch (err) {
    console.error('[payments/batch/approve]', err);
    return fail(res, 'Failed to approve batch.', 500);
  }
});

module.exports = router;
