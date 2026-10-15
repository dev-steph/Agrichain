// src/routes/farmers.js — Module 1: Farmer & Farm Registry
// All routes under /api/v1/farmers

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const { db, admin } = require('../firebase');
const { verifyToken } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { formatFarmer, formatFarmerProfile } = require('../utils/format');

const router = express.Router();
router.use(verifyToken);

const ALL_ROLES = ['Farmer', 'Agent', 'Dealer', 'Transporter', 'Administrator', 'FARMER', 'FIELD_AGENT', 'FISP_OFFICER', 'FRA_ADMIN', 'SUPER_ADMIN'];
const WRITE_ROLES = ['Agent', 'Administrator', 'FIELD_AGENT', 'FRA_ADMIN', 'SUPER_ADMIN'];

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
  if (!errors.isEmpty()) { fail(res, errors.array().map(e => e.msg).join(' '), 422); return false; }
  return true;
}

function sortByCreatedAtDesc(docs) {
  return docs.sort((a, b) => {
    const ta = a.createdAt?.toDate ? a.createdAt.toDate().getTime()
      : a.createdAt?._seconds ? a.createdAt._seconds * 1000
      : a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt?.toDate ? b.createdAt.toDate().getTime()
      : b.createdAt?._seconds ? b.createdAt._seconds * 1000
      : b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return tb - ta;
  });
}

// ── GET /api/v1/farmers/list ─────────────────────────────────────────────────
router.get('/list', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const { search, province, limit: lim = 20, page = 1 } = req.query;
    const limitN = Math.min(parseInt(lim, 10) || 20, 50);

    // Load all then filter/sort client-side so missing createdAt / soft-deletes
    // never hide newly registered farmers (orderBy alone can drop docs).
    const snapshot = await db.collection('farmers').get();
    let docs = snapshot.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .filter(f => !f.deletedAt);

    if (province) {
      docs = docs.filter(f => (f.province || '') === province);
    }

    if (search) {
      const s = search.toLowerCase();
      docs = docs.filter(f =>
        (f.fullName || '').toLowerCase().includes(s) ||
        (f.nrcNumber || '').toLowerCase().includes(s) ||
        (f.phone || '').toLowerCase().includes(s)
      );
    }

    sortByCreatedAtDesc(docs);

    const total = docs.length;
    const offset = (parseInt(page, 10) - 1) * limitN;
    const paged = docs.slice(offset, offset + limitN).map(d => formatFarmer(d));

    return ok(res, paged, 'Farmers fetched.', {
      page: parseInt(page, 10), limit: limitN, total,
      pages: Math.ceil(total / limitN) || 1,
    });
  } catch (err) {
    console.error('[farmers/list]', err);
    return fail(res, 'Failed to fetch farmers.', 500);
  }
});

// ── POST /api/v1/farmers/register ────────────────────────────────────────────
router.post('/register', requireRole(...WRITE_ROLES), [
  body('nrcNumber').trim().notEmpty().withMessage('NRC Number is required.'),
  body('fullName').trim().notEmpty().withMessage('Full name is required.'),
  body('phone').optional().trim(),
  body('province').optional().trim(),
  body('district').optional().trim(),
  body('biometricHash').optional().trim(),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const { nrcNumber, fullName, phone, province, district, biometricHash } = req.body;

    // Active (non-deleted) duplicate check
    const existing = await db.collection('farmers').where('nrcNumber', '==', nrcNumber).limit(5).get();
    const active = existing.docs.find(d => !d.data().deletedAt);
    if (active) return fail(res, `Farmer with NRC ${nrcNumber} is already registered.`, 409);

    // Re-activate soft-deleted record with same NRC if present
    const soft = existing.docs.find(d => d.data().deletedAt);
    if (soft) {
      await soft.ref.update({
        fullName,
        phone: phone || null,
        province: province || null,
        district: district || null,
        biometricHash: biometricHash || null,
        deletedAt: null,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        registeredBy: req.user.uid,
      });
      const data = { id: soft.id, ...soft.data(), fullName, phone, province, district, deletedAt: null };
      return ok(res, formatFarmer(data), 'Farmer re-registered successfully.', null, 201);
    }

    const farmerRef = db.collection('farmers').doc();
    const farmer = {
      farmerId: farmerRef.id,
      nrcNumber,
      fullName,
      phone: phone || null,
      province: province || null,
      district: district || null,
      biometricHash: biometricHash || null,
      registeredBy: req.user.uid,
      linkedUserId: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      deletedAt: null,
    };
    await farmerRef.set(farmer);
    return ok(res, formatFarmer({ id: farmerRef.id, ...farmer, createdAt: new Date() }),
      'Farmer registered successfully.', null, 201);
  } catch (err) {
    console.error('[farmers/register]', err);
    return fail(res, 'Registration failed.', 500);
  }
});

// ── DELETE /api/v1/farmers/:id ────────────────────────────────────────────────
router.delete('/:id', requireRole(...WRITE_ROLES), async (req, res) => {
  try {
    const { softDeleteFarmer } = require('../utils/farmerRegistry');
    const okDel = await softDeleteFarmer(req.params.id);
    if (!okDel) return fail(res, 'Farmer not found.', 404);
    return ok(res, { farmer_id: req.params.id }, 'Farmer removed from registry.');
  } catch (err) {
    console.error('[farmers/delete]', err);
    return fail(res, 'Failed to delete farmer.', 500);
  }
});

// ── GET /api/v1/farmers/:id ───────────────────────────────────────────────────
router.get('/:id', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('farmers').doc(req.params.id).get();
    if (!snap.exists || snap.data().deletedAt) return fail(res, 'Farmer not found.', 404);

    // Fetch sub-collections
    const [farmsSnap, productionSnap] = await Promise.all([
      db.collection('farmers').doc(req.params.id).collection('farms').get(),
      db.collection('farmers').doc(req.params.id).collection('productionRecords').get(),
    ]);

    const farmer = formatFarmerProfile(
      { id: snap.id, ...snap.data() },
      farmsSnap.docs,
      productionSnap.docs,
    );

    return ok(res, farmer, 'Farmer profile fetched.');
  } catch (err) {
    return fail(res, 'Failed to fetch farmer.', 500);
  }
});

// ── PUT /api/v1/farmers/:id ───────────────────────────────────────────────────
router.put('/:id', requireRole(...WRITE_ROLES), async (req, res) => {
  try {
    const ref = db.collection('farmers').doc(req.params.id);
    const snap = await ref.get();
    if (!snap.exists) return fail(res, 'Farmer not found.', 404);
    const allowed = ['fullName', 'phone', 'province', 'biometricHash'];
    const updates = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
    updates.updatedAt = admin.firestore.FieldValue.serverTimestamp();
    await ref.update(updates);
    return ok(res, { id: req.params.id, ...updates }, 'Farmer updated.');
  } catch (err) {
    return fail(res, 'Failed to update farmer.', 500);
  }
});

// ── GET /api/v1/farmers/:id/farms ─────────────────────────────────────────────
router.get('/:id/farms', requireRole(...ALL_ROLES), async (req, res) => {
  try {
    const snap = await db.collection('farmers').doc(req.params.id).collection('farms').get();
    return ok(res, snap.docs.map(d => ({ id: d.id, ...d.data() })), 'Farms fetched.');
  } catch (err) {
    return fail(res, 'Failed to fetch farms.', 500);
  }
});

// ── POST /api/v1/farmers/:id/farms ────────────────────────────────────────────
router.post('/:id/farms', requireRole(...WRITE_ROLES), [
  body('cropType').trim().notEmpty().withMessage('Crop type is required.'),
  body('sizeHectares').isFloat({ min: 0 }).withMessage('Size in hectares is required.'),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const farmer = await db.collection('farmers').doc(req.params.id).get();
    if (!farmer.exists) return fail(res, 'Farmer not found.', 404);

    const { cropType, sizeHectares, soilType, location } = req.body;
    const farmRef = db.collection('farmers').doc(req.params.id).collection('farms').doc();
    const farm = {
      farmId: farmRef.id,
      cropType,
      sizeHectares: parseFloat(sizeHectares),
      soilType: soilType || null,
      location: location || null, // Text-based location, no GPS
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await farmRef.set(farm);
    return ok(res, { id: farmRef.id, ...farm }, 'Farm added.', 201);
  } catch (err) {
    return fail(res, 'Failed to add farm.', 500);
  }
});

// ── POST /api/v1/farmers/:id/production-records ───────────────────────────────
router.post('/:id/production-records', requireRole(...WRITE_ROLES), [
  body('season').trim().notEmpty().withMessage('Season is required.'),
  body('cropYieldKg').isInt({ min: 0 }).withMessage('Crop yield in kg is required.'),
], async (req, res) => {
  if (!handleValidation(req, res)) return;
  try {
    const farmer = await db.collection('farmers').doc(req.params.id).get();
    if (!farmer.exists) return fail(res, 'Farmer not found.', 404);

    const { season, cropYieldKg, qualityGrade } = req.body;
    const recRef = db.collection('farmers').doc(req.params.id).collection('productionRecords').doc();
    const record = {
      recordId: recRef.id,
      season,
      cropYieldKg: parseInt(cropYieldKg),
      qualityGrade: qualityGrade || null,
      recordedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await recRef.set(record);
    return ok(res, { id: recRef.id, ...record }, 'Production record added.', 201);
  } catch (err) {
    return fail(res, 'Failed to add production record.', 500);
  }
});

module.exports = router;
