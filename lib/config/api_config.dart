// lib/config/api_config.dart
// Override at build time: flutter run --dart-define=API_BASE=http://10.0.2.2:3001
// Android emulator → host machine: http://10.0.2.2:3001
// iOS simulator / Windows / Chrome: http://localhost:3001

class ApiConfig {
  static const String baseUrl = String.fromEnvironment(
    'API_BASE',
    defaultValue: 'http://localhost:3001',
  );
}
