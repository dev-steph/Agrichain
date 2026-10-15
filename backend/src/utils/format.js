// Shared formatters — map Firestore documents to the snake_case shapes the admin portal expects.

function formatTimestamp(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (val.toDate && typeof val.toDate === 'function') return val.toDate().toISOString();
  if (val._seconds != null) return new Date(val._seconds * 1000).toISOString();
  return null;
}

function formatFarmer(doc) {
  const d = doc.data ? { id: doc.id, ...doc.data() } : doc;
  return {
    farmer_id: d.farmerId || d.id,
    full_name: d.fullName || '',
    nrc_number: d.nrcNumber || '',
    phone: d.phone || null,
    district: d.district || null,
    province: d.province || null,
    created_at: formatTimestamp(d.createdAt),
  };
}

function formatFarmerProfile(doc, farms = [], production = []) {
  const base = formatFarmer(doc);
  return {
    ...base,
    farms: farms.map(f => {
      const d = f.data ? { id: f.id, ...f.data() } : f;
      return {
        farm_id: d.farmId || d.id,
        crop_type: d.cropType || null,
        size_hectares: d.sizeHectares ?? null,
        soil_type: d.soilType || null,
        gps_lat: d.location?.lat ?? d.gpsLat ?? null,
        gps_lng: d.location?.lng ?? d.gpsLng ?? null,
      };
    }),
    production: production.map(r => {
      const d = r.data ? { id: r.id, ...r.data() } : r;
      return {
        record_id: d.recordId || d.id,
        season: d.season || '',
        crop_yield_kg: d.cropYieldKg ?? 0,
        quality_grade: d.qualityGrade || null,
        recorded_at: formatTimestamp(d.recordedAt),
      };
    }),
  };
}

function formatVoucher(doc) {
  const d = doc.data ? { id: doc.id, ...doc.data() } : doc;
  return {
    voucher_id: d.voucherId || d.id,
    voucherRef: d.voucherId || d.id,
    farmer_id: d.farmerId,
    cycle_id: d.cycleId,
    input_type: d.inputType,
    status: d.status,
    qr_code_data: d.qrCodeImage || null,
    issued_at: formatTimestamp(d.issuedAt),
    redeemed_at: formatTimestamp(d.redeemedAt),
  };
}

function formatStorage(doc) {
  const d = doc.data ? { id: doc.id, ...doc.data() } : doc;
  const capacity = d.capacityKg || 0;
  const stock = d.currentStockKg || 0;
  const pct = capacity > 0 ? Math.round((stock / capacity) * 1000) / 10 : 0;
  return {
    facility_id: d.facilityId || d.id,
    name: d.name || 'Unnamed Facility',
    district_name: d.districtName || d.district || null,
    capacity_kg: capacity,
    current_stock_kg: stock,
    utilizationPct: pct,
    alert: pct >= 85,
  };
}

function formatDelivery(doc, extras = {}) {
  const d = doc.data ? { id: doc.id, ...doc.data() } : doc;
  return {
    delivery_id: d.deliveryId || d.id,
    qr_code: d.qrCode || d.deliveryId || d.id,
    farmer_id: d.farmerId,
    farmer_name: extras.farmerName || null,
    crop_type: extras.cropType || d.commodityType || null,
    registration_plate: extras.registrationPlate || null,
    driver_name: extras.driverName || null,
    status: d.status,
    weight_kg: d.weightKg ?? null,
    scheduled_at: d.scheduledDate || formatTimestamp(d.scheduledDate),
  };
}

function formatCheckpoint(doc) {
  const d = doc.data ? { id: doc.id, ...doc.data() } : doc;
  return {
    record_id: d.checkpointId || d.id,
    checkpoint_type: d.status,
    weight_kg: d.weightKg ?? 0,
    quality_grade: d.qualityGrade || null,
    location_name: d.locationName || null,
    recorded_at: formatTimestamp(d.loggedAt),
  };
}

const INPUT_TYPE_MAP = {
  SEEDS: 'Seed',
  FERTILIZER: 'Fertilizer',
  EQUIPMENT: 'Mixed',
  Seed: 'Seed',
  Fertilizer: 'Fertilizer',
  Mixed: 'Mixed',
};

function normalizeInputType(type) {
  return INPUT_TYPE_MAP[type] || type;
}

function countByField(items, field) {
  const counts = {};
  items.forEach(item => {
    const key = item[field] || 'Unknown';
    counts[key] = (counts[key] || 0) + 1;
  });
  return Object.entries(counts).map(([status, count]) => ({ status, count }));
}

function isToday(timestamp) {
  if (!timestamp) return false;
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const now = new Date();
  return date.toDateString() === now.toDateString();
}

module.exports = {
  formatTimestamp,
  formatFarmer,
  formatFarmerProfile,
  formatVoucher,
  formatStorage,
  formatDelivery,
  formatCheckpoint,
  normalizeInputType,
  countByField,
  isToday,
};
