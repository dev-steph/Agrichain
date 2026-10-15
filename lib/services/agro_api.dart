// lib/services/agro_api.dart — Farmers, FISP, Logistics, Payments
import 'api_client.dart';

class AgroApi {
  AgroApi._();
  static final AgroApi instance = AgroApi._();
  final _api = ApiClient.instance;

  // ── Farmers ──────────────────────────────────────────────────────────────
  Future<Map<String, dynamic>> listFarmers({
    String? search,
    String? province,
    int page = 1,
    int limit = 20,
  }) {
    return _api.get('/api/v1/farmers/list', query: {
      if (search != null && search.isNotEmpty) 'search': search,
      if (province != null && province.isNotEmpty) 'province': province,
      'page': page,
      'limit': limit,
    });
  }

  Future<Map<String, dynamic>> registerFarmer(Map<String, dynamic> body) {
    return _api.post('/api/v1/farmers/register', body: body);
  }

  Future<Map<String, dynamic>> getFarmer(String id) {
    return _api.get('/api/v1/farmers/$id');
  }

  Future<Map<String, dynamic>> addFarm(String farmerId, Map<String, dynamic> body) {
    return _api.post('/api/v1/farmers/$farmerId/farms', body: body);
  }

  Future<Map<String, dynamic>> addProduction(
    String farmerId,
    Map<String, dynamic> body,
  ) {
    return _api.post('/api/v1/farmers/$farmerId/production-records', body: body);
  }

  // ── FISP ─────────────────────────────────────────────────────────────────
  Future<Map<String, dynamic>> checkEligibilityByNrc(String nrcNumber) {
    return _api.post('/api/v1/fisp/eligibility-check', body: {'nrcNumber': nrcNumber});
  }

  Future<Map<String, dynamic>> listCycles() {
    return _api.get('/api/v1/fisp/cycles');
  }

  Future<Map<String, dynamic>> generateVoucher({
    required String farmerId,
    required String inputType,
    String? cycleId,
  }) {
    return _api.post('/api/v1/fisp/vouchers/generate', body: {
      'farmerId': farmerId,
      'inputType': inputType,
      if (cycleId != null) 'cycleId': cycleId,
    });
  }

  Future<Map<String, dynamic>> listVouchers({String? farmerId, String? status}) {
    return _api.get('/api/v1/fisp/vouchers', query: {
      if (farmerId != null) 'farmerId': farmerId,
      if (status != null) 'status': status,
    });
  }

  Future<Map<String, dynamic>> getVoucher(String id) {
    return _api.get('/api/v1/fisp/vouchers/$id');
  }

  Future<Map<String, dynamic>> redeemVoucher(String id) {
    return _api.post('/api/v1/fisp/vouchers/$id/redeem', body: {});
  }

  // ── Logistics ────────────────────────────────────────────────────────────
  Future<Map<String, dynamic>> listDeliveries({
    String? status,
    String? transporterId,
    int page = 1,
  }) {
    return _api.get('/api/v1/logistics/deliveries', query: {
      if (status != null) 'status': status,
      if (transporterId != null) 'transporterId': transporterId,
      'page': page,
      'limit': 20,
    });
  }

  Future<Map<String, dynamic>> scheduleDelivery(Map<String, dynamic> body) {
    return _api.post('/api/v1/logistics/deliveries', body: body);
  }

  Future<Map<String, dynamic>> logCheckpoint(
    String deliveryId,
    Map<String, dynamic> body,
  ) {
    return _api.post('/api/v1/logistics/deliveries/$deliveryId/checkpoints', body: body);
  }

  Future<Map<String, dynamic>> trackByQr(String qr) {
    return _api.get('/api/v1/logistics/tracking/${Uri.encodeComponent(qr)}');
  }

  Future<Map<String, dynamic>> listStorage() {
    return _api.get('/api/v1/logistics/storage');
  }

  Future<Map<String, dynamic>> listTrucks() {
    return _api.get('/api/v1/logistics/trucks');
  }

  // ── Payments (no gateway) ────────────────────────────────────────────────
  Future<Map<String, dynamic>> paymentHistory({String? farmerId, String? status}) {
    return _api.get('/api/v1/payments/history', query: {
      if (farmerId != null) 'farmerId': farmerId,
      if (status != null) 'status': status,
      'limit': 50,
    });
  }

  Future<Map<String, dynamic>> paymentQueue() {
    return _api.get('/api/v1/payments/queue');
  }

  Future<Map<String, dynamic>> calculatePayment({
    required double weightKg,
    required String commodityType,
  }) {
    return _api.post('/api/v1/payments/calculate', body: {
      'weightKg': weightKg,
      'commodityType': commodityType,
    });
  }

  Future<Map<String, dynamic>> initiatePayment(Map<String, dynamic> body) {
    return _api.post('/api/v1/payments/initiate', body: body);
  }

  Future<Map<String, dynamic>> getMarketPrices() {
    return _api.get('/api/v1/payments/prices');
  }

  Future<Map<String, dynamic>> dashboardAnalytics() {
    return _api.get('/api/v1/analytics/dashboard');
  }
}
