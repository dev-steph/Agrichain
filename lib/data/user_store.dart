// lib/data/user_store.dart
// Auth via AgroChain backend (Firebase Auth under the hood).

import 'package:shared_preferences/shared_preferences.dart';
import '../services/api_client.dart';
import '../services/auth_api.dart';

class AppUser {
  final String id;
  final String role;
  final String fullName;
  final String email;
  final String nrc;
  final String province;
  final String phone;
  final String? farmSize;
  final String? cropType;
  final String? agencyName;
  final String? vehicleReg;
  final String? department;

  const AppUser({
    required this.id,
    required this.role,
    required this.fullName,
    required this.email,
    required this.nrc,
    required this.province,
    required this.phone,
    this.farmSize,
    this.cropType,
    this.agencyName,
    this.vehicleReg,
    this.department,
  });

  String get initials {
    final parts = fullName.trim().split(' ');
    if (parts.length >= 2) return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
    return fullName.isNotEmpty ? fullName[0].toUpperCase() : '?';
  }

  factory AppUser.fromJson(Map<String, dynamic> j) {
    return AppUser(
      id: (j['id'] ?? j['uid'] ?? '').toString(),
      role: (j['role'] ?? 'Farmer').toString(),
      fullName: (j['fullName'] ?? j['full_name'] ?? '').toString(),
      email: (j['email'] ?? '').toString(),
      nrc: (j['nrc'] ?? '').toString(),
      province: (j['province'] ?? '').toString(),
      phone: (j['phone'] ?? '').toString(),
      farmSize: j['farmSize']?.toString() ?? j['farm_size']?.toString(),
      cropType: j['cropType']?.toString() ?? j['crop_type']?.toString(),
      agencyName: j['agencyName']?.toString() ?? j['agency_name']?.toString(),
      vehicleReg: j['vehicleReg']?.toString() ?? j['vehicle_reg']?.toString(),
      department: j['department']?.toString(),
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'role': role,
        'fullName': fullName,
        'email': email,
        'nrc': nrc,
        'province': province,
        'phone': phone,
        'farmSize': farmSize,
        'cropType': cropType,
        'agencyName': agencyName,
        'vehicleReg': vehicleReg,
        'department': department,
      };
}

class UserStore {
  UserStore._();
  static final UserStore instance = UserStore._();

  AppUser? _currentUser;
  AppUser? get currentUser => _currentUser;

  static const _kRefresh = 'agrochain_refresh_token';
  static const _kUser = 'agrochain_user_json';

  /// Returns null on success, error string on failure.
  Future<String?> register(AppUser user, String password) async {
    try {
      final data = await AuthApi.instance.register({
        'fullName': user.fullName,
        'email': user.email,
        'password': password,
        'role': user.role,
        'nrc': user.nrc,
        'province': user.province,
        'phone': user.phone,
        if (user.farmSize != null) 'farmSize': user.farmSize,
        if (user.cropType != null) 'cropType': user.cropType,
        if (user.agencyName != null) 'agencyName': user.agencyName,
        if (user.vehicleReg != null) 'vehicleReg': user.vehicleReg,
        if (user.department != null) 'department': user.department,
      });

      final u = data['user'];
      if (u is Map<String, dynamic>) {
        _currentUser = AppUser.fromJson(u);
        await _persistSession(data['refreshToken'] as String?);
      }
      return null;
    } on ApiException catch (e) {
      return e.message;
    } catch (e) {
      return 'Registration failed. Is the backend running?';
    }
  }

  /// Returns null on success, error string on failure.
  Future<String?> login(String email, String password, String role) async {
    try {
      final data = await AuthApi.instance.login(
        email: email,
        password: password,
        role: role,
      );
      final u = data['user'];
      if (u is! Map<String, dynamic>) {
        return 'Login succeeded but profile was missing.';
      }
      _currentUser = AppUser.fromJson(u);
      await _persistSession(data['refreshToken'] as String?);
      return null;
    } on ApiException catch (e) {
      return e.message;
    } catch (e) {
      return 'Login failed. Check network and that the backend API is running.';
    }
  }

  Future<void> logout() async {
    await AuthApi.instance.logout();
    _currentUser = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kRefresh);
    await prefs.remove(_kUser);
  }

  Future<bool> tryRestoreSession() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final rt = prefs.getString(_kRefresh);
      if (rt == null) return false;
      ApiClient.instance.setTokens(refreshToken: rt);
      final ok = await ApiClient.instance.refreshAccessToken();
      if (!ok) {
        await prefs.remove(_kRefresh);
        await prefs.remove(_kUser);
        return false;
      }
      final me = await AuthApi.instance.me();
      _currentUser = AppUser.fromJson(me);
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> _persistSession(String? refreshToken) async {
    final prefs = await SharedPreferences.getInstance();
    if (refreshToken != null) await prefs.setString(_kRefresh, refreshToken);
    if (_currentUser != null) {
      // Store lightweight flags only — full profile from /auth/me on restore
      await prefs.setString(_kUser, _currentUser!.role);
    }
  }

  String homeRouteForRole(String role) {
    switch (role) {
      case 'Administrator':
      case 'FRA_ADMIN':
      case 'SUPER_ADMIN':
        return '/admin_dashboard';
      case 'Farmer':
      case 'FARMER':
        return '/farmer';
      case 'Agent':
      case 'FIELD_AGENT':
        return '/agent';
      case 'Dealer':
        return '/dealer';
      case 'Transporter':
        return '/transporter';
      case 'FISP_OFFICER':
        return '/agent'; // officers use field agent tools on mobile
      default:
        return '/user_dashboard';
    }
  }
}
