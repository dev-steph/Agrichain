// src/routes/users.js — Admin user management

const express = require('express');
const { body, validationResult } = require('express-validator');
const { admin, db } = require('../firebase');
const { verifyToken } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { formatTimestamp } = require('../utils/format');
const { softDeleteFarmersForUser, ensureFarmerRegistryEntry } = require('../utils/farmerRegistry');

const router = express.Router();
router.use(verifyToken);

const ADMIN_ROLES = ['FRA_ADMIN', 'SUPER_ADMIN', 'Administrator'];
const VALID_ROLES = [
  'Farmer', 'Agent', 'Dealer', 'Transporter', 'Administrator',
  'FARMER', 'FIELD_AGENT', 'FISP_OFFICER', 'FRA_ADMIN', 'SUPER_ADMIN',
];

function ok(res, data, message = 'Success', pagination) {
  const body = { success: true, data, message };
  if (pagination) body.pagination = pagination;
  return res.json(body);
}
function fail(res, message, status = 400) {
  return res.status(status).json({ success: false, data: null, message });
}

function formatUser(doc) {
  const d = doc.data ? { id: doc.id, ...doc.data() } : doc;
  return {
    user_id: d.uid || d.id,
    full_name: d.fullName || '',
    email: d.email || '',
    role: d.role || 'Farmer',
    phone: d.phone || null,
    province: d.province || null,
    department: d.department || null,
    created_at: formatTimestamp(d.createdAt),
  };
}

// ── GET /api/v1/users/list ───────────────────────────────────────────────────
router.get('/list', requireRole(...ADMIN_ROLES), async (req, res) => {
  try {
    const { search, role, page = 1, limit: lim = 20 } = req.query;
    const limitN = Math.min(parseInt(lim), 50);

    const snap = await db.collection('users').get();
    let docs = snap.docs;

    if (role) docs = docs.filter(d => d.data().role === role);
    if (search) {
      const s = search.toLowerCase();
      docs = docs.filter(d => {
        const u = d.data();
        return (u.fullName || '').toLowerCase().includes(s) ||
               (u.email || '').toLowerCase().includes(s) ||
               (u.nrc || '').toLowerCase().includes(s);
      });
    }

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
    const offset = (parseInt(page) - 1) * limitN;
    const paged = docs.slice(offset, offset + limitN).map(d => formatUser(d));

    return ok(res, paged, 'Users fetched.', {
      page: parseInt(page), limit: limitN, total,
      pages: Math.ceil(total / limitN) || 1,
    });
  } catch (err) {
    console.error('[users/list]', err);
    return fail(res, 'Failed to fetch users.', 500);
  }
});

// ── POST /api/v1/users/create ─────────────────────────────────────────────────
router.post('/create', requireRole('SUPER_ADMIN', 'FRA_ADMIN'), [
  body('fullName').trim().notEmpty().withMessage('Full name is required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
  body('role').isIn(VALID_ROLES).withMessage('Invalid role.'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return fail(res, errors.array().map(e => e.msg).join(' '), 422);

  const { fullName, email, password, role, nrc, province, phone, agencyName, vehicleReg, department } = req.body;

  try {
    const fbUser = await admin.auth().createUser({ email, password, displayName: fullName });
    await admin.auth().setCustomUserClaims(fbUser.uid, { role });

    const profile = {
      uid: fbUser.uid,
      fullName,
      email,
      role,
      nrc: nrc || null,
      province: province || null,
      phone: phone || null,
      agencyName: agencyName || null,
      vehicleReg: vehicleReg || null,
      department: department || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await db.collection('users').doc(fbUser.uid).set(profile);

    return ok(res, formatUser({ id: fbUser.uid, ...profile, createdAt: new Date() }),
      'User created successfully.', null, 201);
  } catch (err) {
    if (err.code === 'auth/email-already-exists') {
      return fail(res, 'A user with this email already exists.', 409);
    }
    console.error('[users/create]', err);
    return fail(res, 'Failed to create user.', 500);
  }
});

// ── PUT /api/v1/users/:id/role ─────────────────────────────────────────────────
router.put('/:id/role', requireRole('SUPER_ADMIN', 'FRA_ADMIN'), [
  body('role').isIn(VALID_ROLES).withMessage('Invalid role.'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return fail(res, errors.array().map(e => e.msg).join(' '), 422);

  try {
    const { role } = req.body;
    const uid = req.params.id;

    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) return fail(res, 'User not found.', 404);

    await admin.auth().setCustomUserClaims(uid, { role });
    await db.collection('users').doc(uid).update({
      role,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return ok(res, formatUser({ id: uid, ...userSnap.data(), role }), 'User role updated.');
  } catch (err) {
    console.error('[users/role]', err);
    return fail(res, 'Failed to update user role.', 500);
  }
});

// ── DELETE /api/v1/users/:id ───────────────────────────────────────────────────
// Also soft-deletes linked farmer registry rows so they leave the Farmers page.
router.delete('/:id', requireRole('SUPER_ADMIN'), async (req, res) => {
  try {
    const uid = req.params.id;
    if (uid === req.user.uid) return fail(res, 'Cannot delete your own account.', 400);

    const userSnap = await db.collection('users').doc(uid).get();
    const profile = userSnap.exists ? userSnap.data() : {};

    let farmersRemoved = 0;
    try {
      farmersRemoved = await softDeleteFarmersForUser({
        uid,
        nrc: profile.nrc || null,
      });
    } catch (e) {
      console.error('[users/delete] farmer cleanup:', e);
    }

    try {
      await admin.auth().deleteUser(uid);
    } catch (e) {
      if (e.code !== 'auth/user-not-found') throw e;
    }
    if (userSnap.exists) await db.collection('users').doc(uid).delete();

    return ok(res, { user_id: uid, farmers_removed: farmersRemoved },
      farmersRemoved > 0
        ? `User deleted and ${farmersRemoved} linked farmer record(s) removed from registry.`
        : 'User deleted.');
  } catch (err) {
    console.error('[users/delete]', err);
    return fail(res, 'Failed to delete user.', 500);
  }
});

// ── POST /api/v1/users/sync-farmers ────────────────────────────────────────────
// Backfill: create farmers registry rows for every Farmer login that is missing one.
router.post('/sync-farmers', requireRole('SUPER_ADMIN', 'FRA_ADMIN'), async (req, res) => {
  try {
    const snap = await db.collection('users').get();
    let created = 0;
    let linked = 0;
    let skipped = 0;

    for (const doc of snap.docs) {
      const u = doc.data();
      if (u.role !== 'Farmer' && u.role !== 'FARMER') {
        skipped++;
        continue;
      }
      if (!u.nrc) {
        skipped++;
        continue;
      }
      const before = await db.collection('farmers').where('nrcNumber', '==', u.nrc).limit(1).get();
      const id = await ensureFarmerRegistryEntry({
        uid: doc.id,
        fullName: u.fullName,
        nrc: u.nrc,
        phone: u.phone,
        province: u.province,
        farmSize: u.farmSize,
        cropType: u.cropType,
        registeredBy: req.user.uid,
      });
      if (id) {
        if (before.empty) created++;
        else linked++;
        await db.collection('users').doc(doc.id).update({ farmerId: id });
      }
    }

    return ok(res, { created, linked, skipped },
      `Synced farmers: ${created} created, ${linked} linked, ${skipped} skipped.`);
  } catch (err) {
    console.error('[users/sync-farmers]', err);
    return fail(res, 'Failed to sync farmers.', 500);
  }
});

module.exports = router;
