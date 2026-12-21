import 'dart:async';
import 'package:dio/dio.dart';
import '../../config/api_endpoints.dart';
import '../../storage/secure_token_storage.dart';

/// Injects `Authorization: Bearer <accessToken>` and performs single-flight
/// refresh token rotation on `401 Unauthorized` responses.
class AuthRefreshInterceptor extends Interceptor {
  static const String _retriedKey = '_mtecom_auth_retried';

  final TokenStorage _tokenStorage;
  final Dio _retryDio;
  final Dio _refreshDio;
  final Future<void> Function() _onSessionExpired;

  Completer<String?>? _refreshCompleter;

  AuthRefreshInterceptor({
    required TokenStorage tokenStorage,
    required Dio retryDio,
    required Dio refreshDio,
    required Future<void> Function() onSessionExpired,
  })  : _tokenStorage = tokenStorage,
        _retryDio = retryDio,
        _refreshDio = refreshDio,
        _onSessionExpired = onSessionExpired;

  static bool _isAuthBypassRoute(String path) {
    return path == ApiEndpoints.authLogin ||
        path == ApiEndpoints.authRegister ||
        path == ApiEndpoints.authRefresh ||
        path == ApiEndpoints.authLogout ||
        path == ApiEndpoints.authLogoutAll ||
        path == ApiEndpoints.authForgotPassword ||
        path == ApiEndpoints.authResetPassword;
  }

  static bool _shouldAttachBearer(String path) {
    return !_isAuthBypassRoute(path) ||
        path == ApiEndpoints.authLogout ||
        path == ApiEndpoints.authLogoutAll;
  }

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    if (_shouldAttachBearer(options.path)) {
      final token = await _tokenStorage.getAccessToken();
      if (token != null && token.isNotEmpty) {
        options.headers['Authorization'] = 'Bearer $token';
      }
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final statusCode = err.response?.statusCode;
    final options = err.requestOptions;

    if (statusCode == 403 && _isAccountRevoked403(err)) {
      await _expireSession();
      handler.next(err);
      return;
    }

    if (statusCode != 401 ||
        _isAuthBypassRoute(options.path) ||
        options.extra[_retriedKey] == true) {
      handler.next(err);
      return;
    }

    final failedBearer = options.headers['Authorization']?.toString();
    final failedToken =
        failedBearer != null && failedBearer.startsWith('Bearer ')
            ? failedBearer.substring(7)
            : null;

    // Unauthenticated guest hitting a 401 must NOT trigger session expiry or wipe guest cart.
    if (failedToken == null) {
      final hasRefresh = await _tokenStorage.getRefreshToken();
      if (hasRefresh == null || hasRefresh.isEmpty) {
        handler.next(err);
        return;
      }
    }

    final refreshedAccessToken = await _refreshSingleFlight(failedToken);
    if (refreshedAccessToken == null || refreshedAccessToken.isEmpty) {
      handler.next(err);
      return;
    }

    try {
      options.headers['Authorization'] = 'Bearer $refreshedAccessToken';
      options.extra[_retriedKey] = true;
      if (options.data is FormData) {
        options.data = (options.data as FormData).clone();
      }
      final replayed = await _retryDio.fetch<dynamic>(options);
      handler.resolve(replayed);
    } on DioException catch (replayError) {
      handler.next(replayError);
    } catch (_) {
      handler.next(err);
    }
  }

  Future<String?> _refreshSingleFlight(String? failedAccessToken) async {
    final existing = _refreshCompleter;
    if (existing != null) {
      return existing.future;
    }

    final completer = Completer<String?>();
    _refreshCompleter = completer;

    try {
      final currentAccess = await _tokenStorage.getAccessToken();
      if (currentAccess != null &&
          currentAccess.isNotEmpty &&
          failedAccessToken != null &&
          currentAccess != failedAccessToken) {
        // Another caller already rotated the token before we acquired the lock.
        completer.complete(currentAccess);
        return currentAccess;
      }

      final refreshToken = await _tokenStorage.getRefreshToken();
      if (refreshToken == null || refreshToken.isEmpty) {
        await _expireSession();
        completer.complete(null);
        return null;
      }

      final response = await _refreshDio.post<Map<String, dynamic>>(
        ApiEndpoints.authRefresh,
        data: <String, dynamic>{'refresh_token': refreshToken},
      );

      final body = response.data;
      final newAccess = body?['access_token']?.toString();
      final newRefresh = body?['refresh_token']?.toString();

      if (newAccess == null ||
          newAccess.isEmpty ||
          newRefresh == null ||
          newRefresh.isEmpty) {
        await _expireSession();
        completer.complete(null);
        return null;
      }

      await _tokenStorage.saveTokens(
        accessToken: newAccess,
        refreshToken: newRefresh,
      );
      completer.complete(newAccess);
      return newAccess;
    } on DioException catch (refreshErr) {
      final code = refreshErr.response?.statusCode;
      if (code == 409) {
        // Backend 10s rotation grace conflict: check if storage already has a newer token.
        await Future<void>.delayed(const Duration(milliseconds: 150));
        final latestAccess = await _tokenStorage.getAccessToken();
        if (latestAccess != null &&
            latestAccess.isNotEmpty &&
            latestAccess != failedAccessToken) {
          completer.complete(latestAccess);
          return latestAccess;
        }
        await _expireSession();
        completer.complete(null);
        return null;
      }
      if (code == 401 || code == 403) {
        // Invalid/expired/reused refresh token OR suspended/deleted account.
        await _expireSession();
        completer.complete(null);
        return null;
      }
      // Transient network / 5xx error during refresh: keep tokens, fail current call.
      completer.complete(null);
      return null;
    } catch (_) {
      completer.complete(null);
      return null;
    } finally {
      _refreshCompleter = null;
    }
  }

  bool _isAccountRevoked403(DioException err) {
    final data = err.response?.data;
    var rawMessage = '';
    if (data is Map<String, dynamic>) {
      final errorCode = data['errorCode']?.toString().toUpperCase();
      if (errorCode == 'ACCOUNT_SUSPENDED' ||
          errorCode == 'ACCOUNT_DELETED') {
        return true;
      }
      final msg = data['message'];
      if (msg is List) {
        rawMessage = msg.join(' ');
      } else if (msg != null) {
        rawMessage = msg.toString();
      }
    } else if (data is String) {
      rawMessage = data;
    }
    final normalized = rawMessage.toLowerCase();
    return normalized.contains('account has been suspended') ||
        normalized.contains('account has been deleted');
  }

  Future<void> _expireSession() async {
    await _tokenStorage.clearTokens();
    await _onSessionExpired();
  }
}
