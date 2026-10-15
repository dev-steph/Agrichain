// lib/services/auth_api.dart
import 'api_client.dart';

class AuthApi {
  AuthApi._();
  static final AuthApi instance = AuthApi._();
  final _api = ApiClient.instance;

  Future<Map<String, dynamic>> login({
    required String email,
    required String password,
    required String role,
  }) async {
    final data = await _api.post(
      '/auth/login',
      body: {'email': email, 'password': password, 'role': role},
      auth: false,
    );
    _api.setTokens(
      accessToken: data['accessToken'] as String?,
      refreshToken: data['refreshToken'] as String?,
    );
    return data;
  }

  Future<Map<String, dynamic>> register(Map<String, dynamic> payload) async {
    final data = await _api.post('/auth/register', body: payload, auth: false);
    if (data['accessToken'] != null) {
      _api.setTokens(
        accessToken: data['accessToken'] as String?,
        refreshToken: data['refreshToken'] as String?,
      );
    }
    return data;
  }

  Future<void> logout() async {
    try {
      await _api.post('/auth/logout', body: {});
    } catch (_) {}
    _api.clearTokens();
  }

  Future<Map<String, dynamic>> me() async {
    return _api.get('/auth/me');
  }
}
