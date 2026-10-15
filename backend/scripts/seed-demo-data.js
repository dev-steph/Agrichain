// Seed demo storage facilities + FISP cycle for AgroChain
// Usage: node scripts/seed-demo-data.js
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { db, admin } = require('../src/firebase');

async function main() {
  console.log('Seeding demo data…');

  // FISP cycle
  const cycles = await db.collection('fispCycles').limit(1).get();
  if (cycles.empty) {
    const ref = db.collection('fispCycles').doc();
    await ref.set({
      season: '2025/2026',
      name: 'FISP 2025/2026',
      startDate: admin.firestore.Timestamp.fromDate(new Date('2025-10-01')),
      endDate: admin.firestore.Timestamp.fromDate(new Date('2026-09-30')),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    console.log('  + FISP cycle created:', ref.id);
  } else {
    console.log('  · FISP cycle already exists');
  }

  // Storage facilities
  const storage = await db.collection('storageFacilities').limit(1).get();
  if (storage.empty) {
    const facilities = [
      { name: 'Lusaka FRA Depot', districtName: 'Lusaka', capacityKg: 5000000, currentStockKg: 1200000 },
      { name: 'Chipata Collection Point', districtName: 'Chipata', capacityKg: 2000000, currentStockKg: 800000 },
      { name: 'Choma Storage Facility', districtName: 'Choma', capacityKg: 3000000, currentStockKg: 2700000 },
    ];
    for (const f of facilities) {
      const ref = db.collection('storageFacilities').doc();
      await ref.set({
        facilityId: ref.id,
        ...f,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
      console.log('  + Storage:', f.name);
    }
  } else {
    console.log('  · Storage facilities already exist');
  }

  // Market prices
  const prices = await db.collection('marketPrices').limit(1).get();
  if (prices.empty) {
    const list = [
      { commodityType: 'Maize', pricePerKgNgwee: 450 },
      { commodityType: 'Soya', pricePerKgNgwee: 900 },
      { commodityType: 'Groundnuts', pricePerKgNgwee: 1200 },
      { commodityType: 'Sunflower', pricePerKgNgwee: 700 },
    ];
    for (const p of list) {
      await db.collection('marketPrices').add({
        ...p,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    console.log('  + Market prices seeded');
  } else {
    console.log('  · Market prices already exist');
  }

  console.log('Done.');
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
