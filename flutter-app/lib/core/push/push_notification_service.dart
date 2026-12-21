import 'package:dio/dio.dart';
import '../config/api_endpoints.dart';
import '../config/app_env.dart';

/// Provider abstraction for native push tokens (FCM / APNs).
///
/// Ships with [NoOpPushTokenProvider] until Firebase credentials are configured.
abstract class PushTokenProvider {
  Future<String?> getDeviceToken();
}

class NoOpPushTokenProvider implements PushTokenProvider {
  const NoOpPushTokenProvider();

  @override
  Future<String?> getDeviceToken() async => null;
}

/// Registers and unregisters push tokens with `nestjs-api` `/v1/notifications/devices`.
class PushNotificationService {
  final Dio _dio;
  final PushTokenProvider _tokenProvider;
  String? _registeredToken;

  PushNotificationService({
    required Dio dio,
    required PushTokenProvider tokenProvider,
  })  : _dio = dio,
        _tokenProvider = tokenProvider;

  Future<void> registerIfAvailable({
    required bool featureEnabled,
    String? appVersion,
  }) async {
    if (!featureEnabled) return;
    final token = await _tokenProvider.getDeviceToken();
    if (token == null || token.isEmpty) return;
    try {
      await _dio.post<void>(
        ApiEndpoints.notificationDevices,
        data: <String, dynamic>{
          'token': token,
          'platform': AppEnv.platformName,
          if (appVersion != null && appVersion.isNotEmpty)
            'appVersion': appVersion,
        },
      );
      _registeredToken = token;
    } catch (_) {
      // Non-fatal: push registration should never block sign-in.
    }
  }

  Future<void> unregisterCurrentDevice() async {
    final token = _registeredToken ?? await _tokenProvider.getDeviceToken();
    if (token == null || token.isEmpty) return;
    try {
      await _dio.post<void>(
        ApiEndpoints.notificationDevicesUnregister,
        data: <String, dynamic>{'token': token},
      );
    } catch (_) {
      // Non-fatal on logout.
    } finally {
      _registeredToken = null;
    }
  }

  /// Resets in-memory registered token state on forced session expiry.
  void clearLocalState() {
    _registeredToken = null;
  }
}
