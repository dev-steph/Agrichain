// src/middleware/auth.js
// Verifies Firebase ID tokens from both the Flutter app and the React admin portal.
const { admin } = require('../firebase');

async function verifyToken(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Missing Authorization header.' });
  }
  const idToken = header.split('Bearer ')[1];
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      // role stored as a custom claim set at registration
      role: decoded.role || 'Farmer',
    };
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token. Please log in again.' });
  }
}

module.exports = { verifyToken };
