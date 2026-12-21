import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/config/api_endpoints.dart';
import 'package:mtecom_app/core/network/dio_client.dart';
import 'package:mtecom_app/core/storage/app_preferences.dart';
import 'package:mtecom_app/core/storage/secure_token_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _InMemoryTokenStorage implements TokenStorage {
  String? access;
  String? refresh;

  _InMemoryTokenStorage({this.access, this.refresh});

  @override
  Future<String?> getAccessToken() async => access;

  @override
  Future<String?> getRefreshToken() async => refresh;

  @override
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    access = accessToken;
    refresh = refreshToken;
  }

  @override
  Future<void> clearTokens() async {
    access = null;
    refresh = null;
  }
}

class _StubAdapter implements HttpClientAdapter {
  final Future<ResponseBody> Function(RequestOptions options) handler;

  _StubAdapter(this.handler);

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) =>
      handler(options);

  @override
  void close({bool force = false}) {}
}

ResponseBody _jsonResponse(int statusCode, Map<String, dynamic> body) {
  return ResponseBody.fromString(
    jsonEncode(body),
    statusCode,
    headers: {
      Headers.contentTypeHeader: [Headers.jsonContentType],
    },
  );
}

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  test('5 concurrent 401 responses trigger exactly 1 single-flight refresh', () async {
    final sp = await SharedPreferences.getInstance();
    final prefs = AppPreferences(sp);
    final storage = _InMemoryTokenStorage(
      access: 'expired-access',
      refresh: 'valid-refresh',
    );

    var refreshCalls = 0;
    var expiredCalls = 0;

    final adapter = _StubAdapter((options) async {
      if (options.path == ApiEndpoints.authRefresh) {
        refreshCalls++;
        await Future<void>.delayed(const Duration(milliseconds: 40));
        return _jsonResponse(200, {
          'access_token': 'fresh-access',
          'refresh_token': 'fresh-refresh',
          'expires_in': 900,
        });
      }
      if (options.headers['Authorization'] == 'Bearer fresh-access') {
        return _jsonResponse(200, {'ok': true, 'path': options.path});
      }
      return _jsonResponse(401, {'message': 'Unauthorized'});
    });

    final dio = DioClientFactory.create(
      tokenStorage: storage,
      preferences: prefs,
      appVersionProvider: () => '1.0.0',
      onSessionExpired: () async => expiredCalls++,
      baseUrl: 'http://localhost:3000/v1',
      httpClientAdapter: adapter,
    );

    final results = await Future.wait(
      List.generate(5, (i) => dio.get<Map<String, dynamic>>('/orders/$i')),
    );

    expect(refreshCalls, 1);
    expect(expiredCalls, 0);
    expect(storage.access, 'fresh-access');
    expect(storage.refresh, 'fresh-refresh');
    for (final r in results) {
      expect(r.statusCode, 200);
      expect(r.data?['ok'], isTrue);
    }
  });

  test('403 on resource endpoint does NOT expire session, 403 on refresh DOES', () async {
    final sp = await SharedPreferences.getInstance();
    final prefs = AppPreferences(sp);
    final storage = _InMemoryTokenStorage(
      access: 'valid-access',
      refresh: 'valid-refresh',
    );
    var expiredCalls = 0;

    final adapter = _StubAdapter((options) async {
      if (options.path == '/vendors/v1/orders') {
        return _jsonResponse(403, {'message': 'Missing orders:read'});
      }
      if (options.path == '/users/me') {
        return _jsonResponse(401, {'message': 'Expired'});
      }
      if (options.path == ApiEndpoints.authRefresh) {
        return _jsonResponse(403, {'message': 'Account suspended'});
      }
      return _jsonResponse(200, {});
    });

    final dio = DioClientFactory.create(
      tokenStorage: storage,
      preferences: prefs,
      appVersionProvider: () => '1.0.0',
      onSessionExpired: () async => expiredCalls++,
      baseUrl: 'http://localhost:3000/v1',
      httpClientAdapter: adapter,
    );

    // RBAC 403 must keep session intact
    await expectLater(
      () => dio.get<Map<String, dynamic>>('/vendors/v1/orders'),
      throwsA(isA<DioException>()),
    );
    expect(expiredCalls, 0);
    expect(storage.access, 'valid-access');

    // Refresh 403 (suspended/deleted account) must expire session
    await expectLater(
      () => dio.get<Map<String, dynamic>>('/users/me'),
      throwsA(isA<DioException>()),
    );
    expect(expiredCalls, 1);
    expect(storage.access, isNull);
    expect(storage.refresh, isNull);
  });

  test('GuestIdInterceptor attaches x-guest-id only when unauthenticated or on login', () async {
    final sp = await SharedPreferences.getInstance();
    final prefs = AppPreferences(sp);
    final storage = _InMemoryTokenStorage();
    final seenGuestHeaders = <String, String?>{};

    final adapter = _StubAdapter((options) async {
      seenGuestHeaders[options.path] = options.headers['x-guest-id']?.toString();
      return _jsonResponse(200, {'ok': true});
    });

    final dio = DioClientFactory.create(
      tokenStorage: storage,
      preferences: prefs,
      appVersionProvider: () => '1.0.0',
      onSessionExpired: () async {},
      baseUrl: 'http://localhost:3000/v1',
      httpClientAdapter: adapter,
    );

    // Unauthenticated cart call generates and sends guest_id
    await dio.get<Map<String, dynamic>>(ApiEndpoints.cart);
    expect(seenGuestHeaders[ApiEndpoints.cart], isNotNull);

    // Login carries the same guest_id for cart merge
    await dio.post<Map<String, dynamic>>(ApiEndpoints.authLogin, data: {});
    expect(seenGuestHeaders[ApiEndpoints.authLogin], seenGuestHeaders[ApiEndpoints.cart]);

    // Authenticated normal request must NOT send x-guest-id
    await storage.saveTokens(accessToken: 'tok', refreshToken: 'ref');
    await dio.get<Map<String, dynamic>>(ApiEndpoints.orders);
    expect(seenGuestHeaders[ApiEndpoints.orders], isNull);
  });

  test('Unauthenticated guest 401 does NOT expire session or clear guest_id', () async {
    final sp = await SharedPreferences.getInstance();
    final prefs = AppPreferences(sp);
    final guestId = await prefs.getOrCreateGuestId();
    final storage = _InMemoryTokenStorage();
    var expiredCalls = 0;

    final adapter = _StubAdapter((options) async {
      return _jsonResponse(401, {'message': 'Unauthorized'});
    });

    final dio = DioClientFactory.create(
      tokenStorage: storage,
      preferences: prefs,
      appVersionProvider: () => '1.0.0',
      onSessionExpired: () async => expiredCalls++,
      baseUrl: 'http://localhost:3000/v1',
      httpClientAdapter: adapter,
    );

    await expectLater(
      () => dio.get<Map<String, dynamic>>(ApiEndpoints.orders),
      throwsA(isA<DioException>()),
    );
    expect(expiredCalls, 0);
    expect(prefs.getGuestIdOrNull(), guestId);
  });

  test('403 account suspended/deleted triggers immediate session expiry', () async {
    final sp = await SharedPreferences.getInstance();
    final prefs = AppPreferences(sp);
    final storage = _InMemoryTokenStorage(
      access: 'active-jwt',
      refresh: 'valid-refresh',
    );
    var expiredCalls = 0;

    final adapter = _StubAdapter((options) async {
      if (options.path == ApiEndpoints.orders) {
        return _jsonResponse(403, {'message': 'Your account has been suspended'});
      }
      return _jsonResponse(200, {});
    });

    final dio = DioClientFactory.create(
      tokenStorage: storage,
      preferences: prefs,
      appVersionProvider: () => '1.0.0',
      onSessionExpired: () async => expiredCalls++,
      baseUrl: 'http://localhost:3000/v1',
      httpClientAdapter: adapter,
    );

    await expectLater(
      () => dio.get<Map<String, dynamic>>(ApiEndpoints.orders),
      throwsA(isA<DioException>()),
    );
    expect(expiredCalls, 1);
    expect(storage.access, isNull);
    expect(storage.refresh, isNull);
  });

  test('403 with structured errorCode ACCOUNT_SUSPENDED expires session, generic /users/me 403 does not', () async {
    final sp = await SharedPreferences.getInstance();
    final prefs = AppPreferences(sp);
    final storage = _InMemoryTokenStorage(
      access: 'active-jwt',
      refresh: 'valid-refresh',
    );
    var expiredCalls = 0;

    final adapter = _StubAdapter((options) async {
      if (options.path == ApiEndpoints.usersMe) {
        return _jsonResponse(403, {'message': 'Temporarily forbidden'});
      }
      if (options.path == ApiEndpoints.orders) {
        return _jsonResponse(403, {
          'errorCode': 'ACCOUNT_SUSPENDED',
          'message': 'Forbidden',
        });
      }
      return _jsonResponse(200, {});
    });

    final dio = DioClientFactory.create(
      tokenStorage: storage,
      preferences: prefs,
      appVersionProvider: () => '1.0.0',
      onSessionExpired: () async => expiredCalls++,
      baseUrl: 'http://localhost:3000/v1',
      httpClientAdapter: adapter,
    );

    await expectLater(
      () => dio.get<Map<String, dynamic>>(ApiEndpoints.usersMe),
      throwsA(isA<DioException>()),
    );
    expect(expiredCalls, 0);
    expect(storage.access, 'active-jwt');

    await expectLater(
      () => dio.get<Map<String, dynamic>>(ApiEndpoints.orders),
      throwsA(isA<DioException>()),
    );
    expect(expiredCalls, 1);
    expect(storage.access, isNull);
  });

  test('401 on /auth/logout and /auth/logout-all bypasses refresh retry', () async {
    final sp = await SharedPreferences.getInstance();
    final prefs = AppPreferences(sp);
    final storage = _InMemoryTokenStorage(
      access: 'expired-jwt',
      refresh: 'valid-refresh',
    );
    var refreshCalls = 0;

    final adapter = _StubAdapter((options) async {
      if (options.path == ApiEndpoints.authRefresh) {
        refreshCalls++;
        return _jsonResponse(200, {
          'access_token': 'new',
          'refresh_token': 'new',
        });
      }
      return _jsonResponse(401, {'message': 'Unauthorized'});
    });

    final dio = DioClientFactory.create(
      tokenStorage: storage,
      preferences: prefs,
      appVersionProvider: () => '1.0.0',
      onSessionExpired: () async {},
      baseUrl: 'http://localhost:3000/v1',
      httpClientAdapter: adapter,
    );

    await expectLater(
      () => dio.post<void>(ApiEndpoints.authLogout, data: {'refresh_token': 'x'}),
      throwsA(isA<DioException>()),
    );
    await expectLater(
      () => dio.post<void>(ApiEndpoints.authLogoutAll, data: const {}),
      throwsA(isA<DioException>()),
    );
    expect(refreshCalls, 0);
  });

  test('401 on FormData request clones FormData and retries cleanly', () async {
    final sp = await SharedPreferences.getInstance();
    final prefs = AppPreferences(sp);
    final storage = _InMemoryTokenStorage(
      access: 'expired-jwt',
      refresh: 'valid-refresh',
    );
    var uploadAttempts = 0;

    final adapter = _StubAdapter((options) async {
      if (options.path == ApiEndpoints.authRefresh) {
        return _jsonResponse(200, {
          'access_token': 'fresh-jwt',
          'refresh_token': 'fresh-refresh',
        });
      }
      if (options.path == ApiEndpoints.uploads) {
        uploadAttempts++;
        if (options.headers['Authorization'] == 'Bearer fresh-jwt') {
          return _jsonResponse(200, {'url': 'https://cdn.example/img.png'});
        }
        return _jsonResponse(401, {'message': 'Unauthorized'});
      }
      return _jsonResponse(200, {});
    });

    final dio = DioClientFactory.create(
      tokenStorage: storage,
      preferences: prefs,
      appVersionProvider: () => '1.0.0',
      onSessionExpired: () async {},
      baseUrl: 'http://localhost:3000/v1',
      httpClientAdapter: adapter,
    );

    final formData = FormData.fromMap({
      'file': MultipartFile.fromBytes([1, 2, 3, 4], filename: 'test.png'),
    });
    final res = await dio.post<Map<String, dynamic>>(
      ApiEndpoints.uploads,
      data: formData,
    );
    expect(uploadAttempts, 2);
    expect(res.statusCode, 200);
    expect(res.data?['url'], 'https://cdn.example/img.png');
  });
}
