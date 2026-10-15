// src/routes/logistics.js — Module 4: Produce Tracking & Logistics

const express = require('express');
const { body, validationResult } = require('express-validator');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const { db, admin } = require('../firebase');
const { verifyToken } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { formatStorage, formatDelivery, formatCheckpoint } = require('../utils/format');

const router = express.Router();
router.use(verifyToken);

const ALL_ROLES = ['Farmer', 'Agent', 'Dealer', 'Transporter', 'Administrator', 'FARMER', 'FIELD_AGENT', 'FISP_OFFICER', 'FRA_ADMIN', 'SUPER_ADMIN'];
const LOGISTICS_ROLES = ['Transporter', 'Agent', 'Administrator', 'FIELD_AGENT', 'FRA_ADMIN', 'SUPER_ADMIN'];

function ok(res, data, message = 'Success', pagination, status = 200) {
  const body = { success: true, data, message };
  if (pagination) body.pagination = pagination;
  return res.status(status).json(body);
}
function fail(res, message, status = 400) { return res.status(status).json({ success: false, data: null, message }); }
function handleValidation(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) { fail(res, errors.array().map(e => e.msg).join(' '), 422); return false; }
  return true;
}

async function enrichDelivery(doc) {
  const d = { id: doc.id, ...doc.data() };
  let farmerName = null;
  let cropType = d.commodityType || null;

  if (d.farmerId) {
    const farmerSnap = await db.collection('farmers').doc(d.farmerId).get();
    if (farmerSnap.exists) {
      farmerName = farmerSnap.data().fullName;
      const farmsSnap = await db.collection('farmers').doc(d.farmerId).collection('farms').limit(1).get();
      if (!farmsSnap.empty && farmsSnap.docs[0].data().cropType) {
        cropType = farmsSnap.docs[0].data().cropType;
      }
    }
  }

  let driverName = null;
  let registrationPlate = null;
  if (d.transporterId) {
    const userSnap = await db.collection('users').doc(d.transporterId).get();
    if (userSnap.exists) {
      const u = userSnap.data();
      driverName = u.fullName;
      registrationPlate = u.vehicleReg || null;
    }
  }

  return formatDelivery(d, { farmerName, cropType, registrationPlate, driverName });
}

// ── GET /api/v1/logistics/storage ────────────────────────────────────────────
router.get('/storage', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('storageFacilities').get();
    return ok(res, snap.docs.map(d => formatStorage({ id: d.id, ...d.data() })), 'Storage facilities fetched.');
  } catch (err) {
    return fail(res, 'Failed to fetch storage facilities.', 500);
  }
});

// ── GET /api/v1/logistics/storage/:id/inventory ────────────────────────────────
router.get('/storage/:id/inventory', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('storageFacilities').doc(req.params.id).get();
    if (!snap.exists) return fail(res, 'Storage facility not found.', 404);

    const facility = formatStorage({ id: snap.id, ...snap.data() });
    const deliveriesSnap = await db.collection('deliveries')
      .where('destinationId', '==', req.params.id)
      .where('status', '==', 'DELIVERED')
      .get();

    const inventory = deliveriesSnap.docs.map(d => ({
      delivery_id: d.id,
      commodity: d.data().commodityType,
      weight_kg: d.data().weightKg || 0,
      delivered_at: d.data().scheduledDate || null,
    }));

    return ok(res, { facility, inventory, totalItems: inventory.length }, 'Storage inventory fetched.');
  } catch (err) {
    return fail(res, 'Failed to fetch storage inventory.', 500);
  }
});

// ── GET /api/v1/logistics/trucks ─────────────────────────────────────────────
router.get('/trucks', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('users').where('role', '==', 'Transporter').get();
    const trucks = snap.docs.map(d => {
      const u = d.data();
      return {
        transporter_id: d.id,
        driver_name: u.fullName,
        registration_plate: u.vehicleReg || null,
        phone: u.phone || null,
        province: u.province || null,
      };
    });
    return ok(res, trucks, 'Trucks fetched.');
  } catch (err) {
    return fail(res, 'Failed to fetch trucks.', 500);
  }
});

// ── GET /api/v1/logistics/deliveries ─────────────────────────────────────────
router.get('/deliveries', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const { status, transporterId, page = 1, limit: lim = 20 } = req.query;
    const limitN = Math.min(parseInt(lim), 50);

    const snap = await db.collection('deliveries').get();
    let docs = snap.docs;

    if (status) docs = docs.filter(d => (d.data().status || '') === status);
    if (transporterId) docs = docs.filter(d => (d.data().transporterId || '') === transporterId);

    // Sort by scheduledDate desc in memory
    docs.sort((a, b) => {
      const ta = new Date(a.data().scheduledDate || 0).getTime();
      const tb = new Date(b.data().scheduledDate || 0).getTime();
      return tb - ta;
    });

    const total = docs.length;
    const offset = (parseInt(page) - 1) * limitN;
    const paged = docs.slice(offset, offset + limitN);

    const enriched = await Promise.all(paged.map(d => enrichDelivery(d)));

    return ok(res, enriched, 'Deliveries fetched.', {
      page: parseInt(page),
      limit: limitN,
      total,
      pages: Math.ceil(total / limitN) || 1,
    });
  } catch (err) {
    console.error('[logistics/deliveries]', err);
    return fail(res, 'Failed to fetch deliveries.', 500);
  }
});

// ── POST /api/v1/logistics/deliveries ────────────────────────────────────────
router.post('/deliveries', requireRole('Agent', 'FIELD_AGENT', 'Administrator', 'FRA_ADMIN', 'SUPER_ADMIN'), [
  body('farmerId').trim().notEmpty(),
  body('transporterId').trim().notEmpty(),
  body('commodityType').trim().notEmpty(),
  body('weightKg').isFloat({ min: 1 }),
  body('scheduledDate').isISO8601(),
  body('destinationId').trim().notEmpty(),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const { farmerId, transporterId, commodityType, weightKg, scheduledDate, destinationId } = req.body;

    const qrData = { dId: uuidv4(), fId: farmerId, tId: transporterId, t: Date.now() };
    const qrCodeImage = await QRCode.toDataURL(JSON.stringify(qrData));

    const dRef = db.collection('deliveries').doc();
    const delivery = {
      deliveryId: dRef.id,
      farmerId,
      transporterId,
      commodityType,
      weightKg: parseFloat(weightKg),
      scheduledDate: new Date(scheduledDate).toISOString(),
      destinationId,
      status: 'SCHEDULED',
      qrCode: dRef.id,
      qrCodeImage,
      qrDataStr: JSON.stringify(qrData),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      createdBy: req.user.uid,
    };
    await dRef.set(delivery);

    const enriched = await enrichDelivery({ id: dRef.id, data: () => delivery });
    return ok(res, enriched, 'Delivery scheduled successfully.', null, 201);
  } catch (err) {
    return fail(res, 'Failed to schedule delivery.', 500);
  }
});

// ── GET /api/v1/logistics/tracking/:qr ─────────────────────────────────────────
router.get('/tracking/:qr', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const qr = req.params.qr.trim();
    let deliveryDoc = null;

    const byId = await db.collection('deliveries').doc(qr).get();
    if (byId.exists) {
      deliveryDoc = byId;
    } else {
      const allSnap = await db.collection('deliveries').get();
      deliveryDoc = allSnap.docs.find(d => {
        const data = d.data();
        return data.qrCode === qr || data.qrDataStr?.includes(qr) || data.deliveryId === qr;
      }) || null;
    }

    if (!deliveryDoc) return fail(res, 'No delivery found for this QR code.', 404);

    const delivery = await enrichDelivery(deliveryDoc);
    const cpSnap = await db.collection('deliveries').doc(deliveryDoc.id)
      .collection('checkpoints').orderBy('loggedAt', 'asc').get();

    const checkpoints = cpSnap.docs.map(d => {
      const cp = formatCheckpoint({ id: d.id, ...d.data() });
      cp.weight_kg = deliveryDoc.data().weightKg || cp.weight_kg;
      return cp;
    });

    return ok(res, { delivery, checkpoints }, 'Tracking info fetched.');
  } catch (err) {
    console.error('[logistics/tracking]', err);
    return fail(res, 'Failed to track delivery.', 500);
  }
});

// ── GET /api/v1/logistics/deliveries/:id/checkpoints ─────────────────────────
router.get('/deliveries/:id/checkpoints', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('deliveries').doc(req.params.id)
      .collection('checkpoints').orderBy('loggedAt', 'asc').get();
    return ok(res, snap.docs.map(d => formatCheckpoint({ id: d.id, ...d.data() })), 'Checkpoints fetched.');
  } catch (err) {
    return fail(res, 'Failed to fetch checkpoints.', 500);
  }
});

// ── POST /api/v1/logistics/deliveries/:id/checkpoints ────────────────────────
router.post('/deliveries/:id/checkpoints', requireRole(...LOGISTICS_ROLES), [
  body('status').isIn(['COLLECTED', 'IN_TRANSIT', 'DELIVERED', 'REJECTED', 'SCHEDULED', 'AT_COLLECTION', 'AT_STORAGE']),
  body('locationName').trim().notEmpty(),
  body('notes').optional().trim(),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const dRef = db.collection('deliveries').doc(req.params.id);
    const dSnap = await dRef.get();
    if (!dSnap.exists) return fail(res, 'Delivery not found.', 404);

    const { status, locationName, notes } = req.body;

    const cRef = dRef.collection('checkpoints').doc();
    const checkpoint = {
      checkpointId: cRef.id,
      status,
      locationName,
      notes: notes || null,
      loggedBy: req.user.uid,
      loggedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await cRef.set(checkpoint);

    await dRef.update({
      status,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    if (status === 'DELIVERED') {
      const delivery = dSnap.data();
      if (delivery.destinationId) {
        const destRef = db.collection('storageFacilities').doc(delivery.destinationId);
        await destRef.update({
          currentStockKg: admin.firestore.FieldValue.increment(delivery.weightKg),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    }

    return ok(res, formatCheckpoint({ id: cRef.id, ...checkpoint, loggedAt: new Date() }), 'Checkpoint logged successfully.', null, 201);
  } catch (err) {
    return fail(res, 'Failed to log checkpoint.', 500);
  }
});

module.exports = router;
