// Shared helpers: keep FRA farmer registry in sync with login accounts.
const { db, admin } = require('../firebase');

/**
 * Create or link a farmers/{id} registry record for a login user with role Farmer.
 * Returns farmerId or null if no NRC provided.
 */
async function ensureFarmerRegistryEntry({
  uid,
  fullName,
  nrc,
  phone,
  province,
  farmSize,
  cropType,
  registeredBy,
}) {
  const nrcNumber = (nrc || '').trim();
  if (!nrcNumber) return null;

  const existing = await db.collection('farmers')
    .where('nrcNumber', '==', nrcNumber)
    .limit(1)
    .get();

  if (!existing.empty) {
    const doc = existing.docs[0];
    const updates = {
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };
    if (uid) updates.linkedUserId = uid;
    if (fullName) updates.fullName = fullName;
    if (phone) updates.phone = phone;
    if (province) updates.province = province;
    // Undelete if previously soft-deleted
    updates.deletedAt = null;
    await doc.ref.update(updates);
    return doc.id;
  }

  const farmerRef = db.collection('farmers').doc();
  await farmerRef.set({
    farmerId: farmerRef.id,
    nrcNumber,
    fullName: fullName || 'Unknown',
    phone: phone || null,
    province: province || null,
    linkedUserId: uid || null,
    registeredBy: registeredBy || uid || null,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    deletedAt: null,
  });

  const size = farmSize != null && farmSize !== '' ? parseFloat(farmSize) : NaN;
  if ((cropType && String(cropType).trim()) || !Number.isNaN(size)) {
    const farmRef = farmerRef.collection('farms').doc();
    await farmRef.set({
      farmId: farmRef.id,
      cropType: (cropType && String(cropType).trim()) || 'Maize',
      sizeHectares: Number.isNaN(size) ? 1 : size,
      soilType: null,
      location: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  }

  return farmerRef.id;
}

/**
 * Soft-delete farmer registry rows linked to a user (by uid and/or NRC).
 */
async function softDeleteFarmersForUser({ uid, nrc }) {
  const ids = new Set();

  if (uid) {
    const byLink = await db.collection('farmers').where('linkedUserId', '==', uid).get();
    byLink.docs.forEach(d => ids.add(d.id));
  }
  if (nrc) {
    const byNrc = await db.collection('farmers').where('nrcNumber', '==', nrc).get();
    byNrc.docs.forEach(d => ids.add(d.id));
  }

  const now = admin.firestore.FieldValue.serverTimestamp();
  await Promise.all([...ids].map(id =>
    db.collection('farmers').doc(id).update({
      deletedAt: now,
      updatedAt: now,
    })
  ));

  return ids.size;
}

/**
 * Soft-delete one farmer by id.
 */
async function softDeleteFarmer(farmerId) {
  const ref = db.collection('farmers').doc(farmerId);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.update({
    deletedAt: admin.firestore.FieldValue.serverTimestamp(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });
  return true;
}

module.exports = {
  ensureFarmerRegistryEntry,
  softDeleteFarmersForUser,
  softDeleteFarmer,
};
