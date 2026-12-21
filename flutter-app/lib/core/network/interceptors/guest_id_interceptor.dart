import 'package:dio/dio.dart';
import '../../config/api_endpoints.dart';
import '../../storage/app_preferences.dart';
import '../../storage/secure_token_storage.dart';

/// Attaches `x-guest-id` ONLY when unauthenticated OR on login/register for
/// automatic guest-cart merging. Never sent on normal authenticated requests.
class GuestIdInterceptor extends Interceptor {
  final AppPreferences _prefs;
  final TokenStorage _tokenStorage;
  final bool Function() _guestCartEnabled;

  GuestIdInterceptor({
    required AppPreferences prefs,
    required TokenStorage tokenStorage,
    bool Function()? guestCartEnabled,
  })  : _prefs = prefs,
        _tokenStorage = tokenStorage,
        _guestCartEnabled = guestCartEnabled ?? _alwaysEnabled;

  static bool _alwaysEnabled() => true;

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    final path = options.path;
    final isAuthMergeRoute =
        path == ApiEndpoints.authLogin || path == ApiEndpoints.authRegister;

    if (isAuthMergeRoute) {
      final guestId = _prefs.getGuestIdOrNull();
      if (guestId != null && guestId.isNotEmpty) {
        options.headers['x-guest-id'] = guestId;
      }
      handler.next(options);
      return;
    }

    final accessToken = await _tokenStorage.getAccessToken();
    if ((accessToken == null || accessToken.isEmpty) && _guestCartEnabled()) {
      // Only create a guest ID when interacting with cart endpoints,
      // otherwise attach existing guest ID if present.
      if (path.startsWith(ApiEndpoints.cart)) {
        options.headers['x-guest-id'] = await _prefs.getOrCreateGuestId();
      } else {
        final existing = _prefs.getGuestIdOrNull();
        if (existing != null && existing.isNotEmpty) {
          options.headers['x-guest-id'] = existing;
        }
      }
    }

    handler.next(options);
  }
}
