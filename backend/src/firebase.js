// src/firebase.js
// Initialize Firebase Admin SDK.
// Reads serviceAccountKey.json from the backend root directory.
// Download from: Firebase Console → Project Settings → Service Accounts → Generate new private key

const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

const keyPath = path.join(__dirname, '..', 'serviceAccountKey.json');

if (!fs.existsSync(keyPath)) {
  console.error('[firebase] ✗ serviceAccountKey.json not found at:', keyPath);
  console.error('[firebase] Download it from: Firebase Console → Project Settings → Service Accounts → Generate new private key');
  process.exit(1);
}

const serviceAccount = require(keyPath);

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

const db = admin.firestore();
const auth = admin.auth();

// Convenience: get a document by ID, returns null if missing
async function getDoc(collection, id) {
  const snap = await db.collection(collection).doc(id).get();
  if (!snap.exists) return null;
  return { id: snap.id, ...snap.data() };
}

// Convenience: query a collection with optional filters array of [field, op, value]
async function getDocs(collection, filters = [], orderBy = null, limitN = null) {
  let q = db.collection(collection);
  for (const [field, op, value] of filters) {
    q = q.where(field, op, value);
  }
  if (orderBy) q = q.orderBy(orderBy[0], orderBy[1] || 'asc');
  if (limitN) q = q.limit(limitN);
  const snap = await q.get();
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

module.exports = { admin, db, auth, getDoc, getDocs };
