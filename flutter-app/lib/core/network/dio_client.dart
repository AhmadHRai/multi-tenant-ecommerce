import 'package:dio/dio.dart';
import '../config/app_env.dart';
import '../storage/app_preferences.dart';
import '../storage/secure_token_storage.dart';
import 'interceptors/auth_refresh_interceptor.dart';
import 'interceptors/guest_id_interceptor.dart';
import 'interceptors/request_id_interceptor.dart';

/// Factory creating the primary authenticated [Dio] client and its isolated
/// bare refresh [Dio] instance.
class DioClientFactory {
  DioClientFactory._();

  static BaseOptions _baseOptions({String? baseUrl}) {
    return BaseOptions(
      baseUrl: baseUrl ?? AppEnv.apiV1BaseUrl,
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 25),
      sendTimeout: const Duration(seconds: 25),
      headers: const <String, Object>{
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    );
  }

  static Dio create({
    required TokenStorage tokenStorage,
    required AppPreferences preferences,
    required String Function() appVersionProvider,
    required Future<void> Function() onSessionExpired,
    bool Function()? guestCartEnabled,
    String? baseUrl,
    HttpClientAdapter? httpClientAdapter,
  }) {
    final requestIdInterceptor = RequestIdInterceptor(
      appVersionProvider: appVersionProvider,
    );

    final refreshDio = Dio(_baseOptions(baseUrl: baseUrl));
    if (httpClientAdapter != null) {
      refreshDio.httpClientAdapter = httpClientAdapter;
    }
    refreshDio.interceptors.add(requestIdInterceptor);

    final mainDio = Dio(_baseOptions(baseUrl: baseUrl));
    if (httpClientAdapter != null) {
      mainDio.httpClientAdapter = httpClientAdapter;
    }

    mainDio.interceptors.addAll([
      requestIdInterceptor,
      GuestIdInterceptor(
        prefs: preferences,
        tokenStorage: tokenStorage,
        guestCartEnabled: guestCartEnabled,
      ),
      AuthRefreshInterceptor(
        tokenStorage: tokenStorage,
        retryDio: mainDio,
        refreshDio: refreshDio,
        onSessionExpired: onSessionExpired,
      ),
    ]);

    return mainDio;
  }
}
