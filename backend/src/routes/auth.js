// src/routes/auth.js
// Auth endpoints backed by Firebase Auth + Firestore.
//
// POST /auth/register  — creates Firebase Auth user + Firestore profile
// POST /auth/login     — signs in via Firebase Auth REST API (used by React portal)
// GET  /auth/me        — returns Firestore user profile for the token owner

const express = require('express');
const { body, validationResult } = require('express-validator');
const { admin, db } = require('../firebase');
const { verifyToken } = require('../middleware/auth');
const { ensureFarmerRegistryEntry } = require('../utils/farmerRegistry');

const router = express.Router();

const FIREBASE_API_KEY = process.env.FIREBASE_API_KEY || '';

const VALID_ROLES = [
  // Web portal roles
  'SUPER_ADMIN', 'FRA_ADMIN', 'FISP_OFFICER',
  // Flutter mobile app roles
  'Farmer', 'Agent', 'Dealer', 'Transporter', 'Administrator',
];

function ok(res, data, message = 'Success', status = 200) {
  return res.status(status).json({ success: true, data, message });
}
function fail(res, message, status = 400) {
  return res.status(status).json({ success: false, data: null, message });
}

// ─── POST /auth/register ──────────────────────────────────────────────────────
router.post('/register', [
  body('fullName').trim().notEmpty().withMessage('Full name is required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
  body('role').isIn(VALID_ROLES).withMessage('Invalid role.'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return fail(res, errors.array().map(e => e.msg).join(' '), 422);

  const { fullName, email, password, role, nrc, province, phone,
          farmSize, cropType, agencyName, vehicleReg, department } = req.body;

  try {
    // 1. Create Firebase Auth user
    const fbUser = await admin.auth().createUser({ email, password, displayName: fullName });

    // 2. Set role as a custom claim so it's in every ID token
    await admin.auth().setCustomUserClaims(fbUser.uid, { role });

    // 3. Store full profile in Firestore
    const profile = {
      uid: fbUser.uid,
      fullName,
      email,
      role,
      nrc: nrc || null,
      province: province || null,
      phone: phone || null,
      farmSize: farmSize || null,
      cropType: cropType || null,
      agencyName: agencyName || null,
      vehicleReg: vehicleReg || null,
      department: department || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    await db.collection('users').doc(fbUser.uid).set(profile);

    // 3b. Farmer login accounts must also appear in the FRA farmers registry
    if (role === 'Farmer' || role === 'FARMER') {
      try {
        const farmerId = await ensureFarmerRegistryEntry({
          uid: fbUser.uid,
          fullName,
          nrc,
          phone,
          province,
          farmSize,
          cropType,
          registeredBy: fbUser.uid,
        });
        if (farmerId) {
          await db.collection('users').doc(fbUser.uid).update({ farmerId });
        }
      } catch (regErr) {
        console.error('[/auth/register] farmer registry sync failed:', regErr);
        // Account still created; admin can re-sync from Farmers page
      }
    }

    // 4. Sign in via REST API to get an ID token to return
    const signInRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      }
    );
    const signInData = await signInRes.json();

    if (!signInRes.ok) {
      console.error('[/auth/register] signIn after create failed:', signInData);
      // User created but can't get token yet — return minimal response
      return res.status(201).json({
        accessToken: null,
        refreshToken: null,
        user: { id: fbUser.uid, fullName, email, role },
        message: 'Account created. Please log in.',
      });
    }

    return res.status(201).json({
      accessToken: signInData.idToken,
      refreshToken: signInData.refreshToken,
      user: { id: fbUser.uid, ...profile, createdAt: new Date().toISOString() },
    });
  } catch (err) {
    if (err.code === 'auth/email-already-exists') {
      return fail(res, 'An account with this email already exists.', 409);
    }
    console.error('[/auth/register]', err);
    return fail(res, 'Registration failed. Please try again.', 500);
  }
});

// ─── POST /auth/login — used by React admin portal & Flutter app ─────────────
function roleMatches(accountRole, requestedRole) {
  if (!accountRole || !requestedRole) return true;
  if (accountRole.toUpperCase() === requestedRole.toUpperCase()) return true;
  if (requestedRole === 'Administrator' && (accountRole === 'SUPER_ADMIN' || accountRole === 'FRA_ADMIN')) return true;
  if (requestedRole === 'Agent' && (accountRole === 'FIELD_AGENT' || accountRole === 'FISP_OFFICER')) return true;
  if (requestedRole === 'Farmer' && accountRole === 'FARMER') return true;
  return false;
}

router.post('/login', [
  body('email').trim().notEmpty().withMessage('Email or NRC number is required.'),
  body('password').notEmpty().withMessage('Password is required.'),
  body('role').isIn(VALID_ROLES).withMessage('Invalid role.'),
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return fail(res, errors.array().map(e => e.msg).join(' '), 422);

  let { email, password, role } = req.body;
  email = (email || '').trim();

  if (!FIREBASE_API_KEY) {
    return fail(res, 'Server misconfiguration: FIREBASE_API_KEY not set in .env', 500);
  }

  try {
    // If identifier is an NRC number or phone (no '@'), find their email from Firestore
    if (!email.includes('@')) {
      let userSnap = await db.collection('users').where('nrc', '==', email).limit(1).get();
      if (userSnap.empty) {
        userSnap = await db.collection('users').where('phone', '==', email).limit(1).get();
      }
      if (userSnap.empty) {
        return fail(res, `No registered account found with NRC or phone: ${email}`, 404);
      }
      const foundEmail = userSnap.docs[0].data().email;
      if (!foundEmail) {
        return fail(res, 'User record has no linked email address.', 400);
      }
      email = foundEmail;
    }

    // Sign in via Firebase Auth REST API
    const fbRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      }
    );
    const fbData = await fbRes.json();

    if (!fbRes.ok) {
      const msg = fbData.error?.message || 'Invalid email or password.';
      return fail(res, msg === 'INVALID_LOGIN_CREDENTIALS' ? 'Invalid credentials or password.' : msg, 401);
    }

    // Verify the returned ID token to get custom claims (role)
    const decoded = await admin.auth().verifyIdToken(fbData.idToken);
    const userRole = decoded.role;

    // Role check
    if (userRole && !roleMatches(userRole, role)) {
      return fail(res, `Role mismatch. Your account role is: ${userRole}`, 401);
    }

    // Get Firestore profile
    const profileSnap = await db.collection('users').doc(decoded.uid).get();
    const profile = profileSnap.exists ? profileSnap.data() : {};

    return res.json({
      accessToken: fbData.idToken,
      refreshToken: fbData.refreshToken,
      user: {
        id: decoded.uid,
        fullName: profile.fullName || decoded.name || '',
        email: decoded.email,
        role: userRole || role,
        nrc: profile.nrc || null,
        province: profile.province || null,
        phone: profile.phone || null,
        farmSize: profile.farmSize || null,
        cropType: profile.cropType || null,
        agencyName: profile.agencyName || null,
        vehicleReg: profile.vehicleReg || null,
        department: profile.department || null,
      },
    });
  } catch (err) {
    console.error('[/auth/login]', err);
    return fail(res, 'Login failed. Please try again.', 500);
  }
});

// ─── POST /auth/refresh — exchange Firebase refresh token for a new ID token ──
router.post('/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return fail(res, 'Refresh token is required.', 400);

  if (!FIREBASE_API_KEY) return fail(res, 'Server misconfiguration.', 500);

  try {
    const fbRes = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: refreshToken }),
      }
    );
    const fbData = await fbRes.json();
    if (!fbRes.ok) return fail(res, 'Session expired. Please log in again.', 401);

    return res.json({ accessToken: fbData.id_token, refreshToken: fbData.refresh_token });
  } catch (err) {
    return fail(res, 'Token refresh failed.', 500);
  }
});

// ─── POST /auth/logout — Firebase tokens are stateless; we just acknowledge ───
router.post('/logout', (req, res) => {
  // The client should delete the token locally.
  // For server-side revocation, use admin.auth().revokeRefreshTokens(uid)
  return res.json({ message: 'Logged out successfully.' });
});

// ─── GET /auth/me — return Firestore profile for the current user ─────────────
router.get('/me', verifyToken, async (req, res) => {
  try {
    const snap = await db.collection('users').doc(req.user.uid).get();
    if (!snap.exists) return fail(res, 'User profile not found.', 404);
    const data = snap.data();
    return res.json({ id: snap.id, ...data });
  } catch (err) {
    console.error('[/auth/me]', err);
    return fail(res, 'Failed to fetch profile.', 500);
  }
});

module.exports = router;
