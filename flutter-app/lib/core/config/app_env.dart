import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb, kReleaseMode;

/// Compile-time and platform-aware environment configuration.
///
/// Override at build/run time via:
/// `flutter run --dart-define=API_BASE_URL=http://192.168.1.10:3000`
class AppEnv {
  AppEnv._();

  static const String _definedBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: '',
  );

  static const String androidStoreUrl = String.fromEnvironment(
    'ANDROID_STORE_URL',
    defaultValue: '',
  );

  static const String iosStoreUrl = String.fromEnvironment(
    'IOS_STORE_URL',
    defaultValue: '',
  );

  /// Normalized API root URL without trailing slash (e.g. `http://10.0.2.2:3000`).
  static String get apiBaseUrl {
    final raw = _definedBaseUrl.trim();
    final String resolved;
    if (raw.isNotEmpty) {
      resolved = raw.endsWith('/') ? raw.substring(0, raw.length - 1) : raw;
    } else if (!kIsWeb && Platform.isAndroid) {
      resolved = 'http://10.0.2.2:3000';
    } else {
      resolved = 'http://localhost:3000';
    }
    if (kReleaseMode && !resolved.startsWith('https://')) {
      throw StateError(
        'API_BASE_URL must use HTTPS in release builds (got "$resolved").',
      );
    }
    return resolved;
  }

  /// Versioned `/v1` API base URL.
  static String get apiV1BaseUrl => '$apiBaseUrl/v1';

  /// Current platform identifier accepted by `nestjs-api`.
  static String get platformName {
    if (kIsWeb) return 'web';
    if (Platform.isAndroid) return 'android';
    if (Platform.isIOS) return 'ios';
    if (Platform.isMacOS) return 'macos';
    if (Platform.isWindows) return 'windows';
    if (Platform.isLinux) return 'linux';
    return 'unknown';
  }

  /// Store update URL for the current platform, or empty string if unconfigured.
  static String get currentStoreUrl {
    if (!kIsWeb && Platform.isAndroid) return androidStoreUrl;
    return iosStoreUrl;
  }
}
