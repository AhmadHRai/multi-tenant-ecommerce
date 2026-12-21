import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/config/api_endpoints.dart';
import 'package:mtecom_app/core/error/failures.dart';
import 'package:mtecom_app/core/push/push_notification_service.dart';
import 'package:mtecom_app/core/storage/app_preferences.dart';
import 'package:mtecom_app/core/storage/secure_token_storage.dart';
import 'package:mtecom_app/features/auth/data/repositories/auth_repository_impl.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _InMemoryTokenStorage implements TokenStorage {
  String? accessToken;
  String? refreshToken;
  int clearCalls = 0;

  _InMemoryTokenStorage({this.accessToken, this.refreshToken});

  @override
  Future<String?> getAccessToken() async => accessToken;

  @override
  Future<String?> getRefreshToken() async => refreshToken;

  @override
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
  }

  @override
  Future<void> clearTokens() async {
    clearCalls++;
    accessToken = null;
    refreshToken = null;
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

class _FakePushService extends PushNotificationService {
  final bool shouldThrowOnUnregister;
  int unregisterCalls = 0;

  _FakePushService({
    required super.dio,
    this.shouldThrowOnUnregister = false,
  }) : super(tokenProvider: const NoOpPushTokenProvider());

  @override
  Future<void> unregisterCurrentDevice() async {
    unregisterCalls++;
    if (shouldThrowOnUnregister) {
      throw StateError('Push unregister failed');
    }
  }
}

ResponseBody _jsonBody(int statusCode, Object body) {
  return ResponseBody.fromString(
    jsonEncode(body),
    statusCode,
    headers: <String, List<String>>{
      Headers.contentTypeHeader: <String>[Headers.jsonContentType],
    },
  );
}

Map<String, dynamic> _validMembershipJson() => <String, dynamic>{
      'id': 'mem-1',
      'vendorId': 'ven-1',
      'status': 'active',
      'role': <String, dynamic>{
        'id': 'role-1',
        'slug': 'owner',
        'name': 'Owner',
        'permissions': <String>['orders:read'],
      },
      'vendor': <String, dynamic>{
        'id': 'ven-1',
        'slug': 'acme',
        'name': 'Acme',
        'status': 'active',
      },
    };

Map<String, dynamic> _validUserJson() => <String, dynamic>{
      'id': 'usr-1',
      'email': 'merchant@example.com',
      'name': 'Merchant Owner',
      'platformRole': 'buyer',
      'status': 'active',
      'memberships': <Map<String, dynamic>>[_validMembershipJson()],
    };

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  group('AuthRepositoryImpl.login', () {
    test('saves tokens, clears guest_id, and fetches canonical /vendors/me', () async {
      final sp = await SharedPreferences.getInstance();
      final prefs = AppPreferences(sp);
      await prefs.getOrCreateGuestId();
      expect(prefs.getGuestIdOrNull(), isNotNull);

      final storage = _InMemoryTokenStorage();
      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
        ..httpClientAdapter = _StubAdapter((options) async {
          if (options.path == ApiEndpoints.authLogin) {
            return _jsonBody(200, <String, dynamic>{
              'access_token': 'acc-123',
              'refresh_token': 'ref-456',
              'user': _validUserJson(),
              'cartMergeWarnings': <String>['Item out of stock'],
            });
          }
          if (options.path == ApiEndpoints.vendorsMe) {
            return _jsonBody(200, <Map<String, dynamic>>[_validMembershipJson()]);
          }
          return _jsonBody(404, <String, dynamic>{'message': 'Not found'});
        });

      final repo = AuthRepositoryImpl(
        dio: dio,
        tokenStorage: storage,
        prefs: prefs,
        pushService: _FakePushService(dio: dio),
        appVersionProvider: () => '1.0.0',
      );

      final result = await repo.login(
        email: ' merchant@example.com ',
        password: 'Password123!',
      );

      result.fold(
        (f) => fail('Expected Right, got $f'),
        (session) {
          expect(session.user.email, 'merchant@example.com');
          expect(session.memberships, hasLength(1));
          expect(session.cartMergeWarnings, ['Item out of stock']);
        },
      );
      expect(storage.accessToken, 'acc-123');
      expect(storage.refreshToken, 'ref-456');
      expect(prefs.getGuestIdOrNull(), isNull);
    });

    test('returns ParsingFailure when login response is corrupt or missing tokens', () async {
      final sp = await SharedPreferences.getInstance();
      final prefs = AppPreferences(sp);
      final storage = _InMemoryTokenStorage();

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
        ..httpClientAdapter = _StubAdapter((options) async {
          return _jsonBody(200, <String, dynamic>{
            'access_token': 'acc-123',
            // missing refresh_token
            'user': _validUserJson(),
          });
        });

      final repo = AuthRepositoryImpl(
        dio: dio,
        tokenStorage: storage,
        prefs: prefs,
        pushService: _FakePushService(dio: dio),
        appVersionProvider: () => '1.0.0',
      );

      final result = await repo.login(
        email: 'merchant@example.com',
        password: 'Password123!',
      );

      result.fold(
        (failure) => expect(failure, isA<ParsingFailure>()),
        (_) => fail('Expected ParsingFailure on corrupt auth response'),
      );
      expect(storage.accessToken, isNull);
      expect(storage.refreshToken, isNull);
    });

    test('returns ParsingFailure when login user payload is malformed', () async {
      final sp = await SharedPreferences.getInstance();
      final prefs = AppPreferences(sp);
      final storage = _InMemoryTokenStorage();

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
        ..httpClientAdapter = _StubAdapter((options) async {
          return _jsonBody(200, <String, dynamic>{
            'access_token': 'acc-123',
            'refresh_token': 'ref-456',
            'user': <String, dynamic>{'id': 'usr-1'}, // missing email & name
          });
        });

      final repo = AuthRepositoryImpl(
        dio: dio,
        tokenStorage: storage,
        prefs: prefs,
        pushService: _FakePushService(dio: dio),
        appVersionProvider: () => '1.0.0',
      );

      final result = await repo.login(
        email: 'merchant@example.com',
        password: 'Password123!',
      );

      result.fold(
        (failure) => expect(failure, isA<ParsingFailure>()),
        (_) => fail('Expected ParsingFailure on malformed user payload'),
      );
    });
  });

  group('AuthRepositoryImpl.hydrateSession', () {
    test('hydrates user and vendor memberships in parallel', () async {
      final sp = await SharedPreferences.getInstance();
      final prefs = AppPreferences(sp);
      final storage = _InMemoryTokenStorage(
        accessToken: 'acc-1',
        refreshToken: 'ref-1',
      );

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
        ..httpClientAdapter = _StubAdapter((options) async {
          if (options.path == ApiEndpoints.usersMe) {
            return _jsonBody(200, _validUserJson());
          }
          if (options.path == ApiEndpoints.vendorsMe) {
            return _jsonBody(200, <Map<String, dynamic>>[_validMembershipJson()]);
          }
          return _jsonBody(404, <String, dynamic>{});
        });

      final repo = AuthRepositoryImpl(
        dio: dio,
        tokenStorage: storage,
        prefs: prefs,
        pushService: _FakePushService(dio: dio),
        appVersionProvider: () => '1.0.0',
      );

      final result = await repo.hydrateSession();
      result.fold(
        (f) => fail('Expected Right, got $f'),
        (session) {
          expect(session.user.id, 'usr-1');
          expect(session.memberships.single.vendorId, 'ven-1');
        },
      );
    });

    test('returns ParsingFailure when /users/me payload is corrupt', () async {
      final sp = await SharedPreferences.getInstance();
      final prefs = AppPreferences(sp);
      final storage = _InMemoryTokenStorage(accessToken: 'acc-1');

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
        ..httpClientAdapter = _StubAdapter((options) async {
          if (options.path == ApiEndpoints.usersMe) {
            return _jsonBody(200, <String, dynamic>{'id': 999});
          }
          if (options.path == ApiEndpoints.vendorsMe) {
            return _jsonBody(200, const <Object?>[]);
          }
          return _jsonBody(404, <String, dynamic>{});
        });

      final repo = AuthRepositoryImpl(
        dio: dio,
        tokenStorage: storage,
        prefs: prefs,
        pushService: _FakePushService(dio: dio),
        appVersionProvider: () => '1.0.0',
      );

      final result = await repo.hydrateSession();
      result.fold(
        (failure) => expect(failure, isA<ParsingFailure>()),
        (_) => fail('Expected ParsingFailure'),
      );
    });
  });

  group('AuthRepositoryImpl.logout atomic wipe', () {
    test('revokes token on server and atomically clears TokenStorage + AppPreferences', () async {
      final sp = await SharedPreferences.getInstance();
      final prefs = AppPreferences(sp);
      await prefs.setActiveVendorId('ven-1');
      await prefs.setMerchantModePreferred(true);
      await prefs.getOrCreateGuestId();

      final storage = _InMemoryTokenStorage(
        accessToken: 'acc-1',
        refreshToken: 'ref-1',
      );
      String? logoutPath;
      Object? logoutPayload;

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
        ..httpClientAdapter = _StubAdapter((options) async {
          logoutPath = options.path;
          logoutPayload = options.data;
          return _jsonBody(200, <String, dynamic>{'success': true});
        });
      final push = _FakePushService(dio: dio);

      final repo = AuthRepositoryImpl(
        dio: dio,
        tokenStorage: storage,
        prefs: prefs,
        pushService: push,
        appVersionProvider: () => '1.0.0',
      );

      await repo.logout();

      expect(push.unregisterCalls, 1);
      expect(logoutPath, ApiEndpoints.authLogout);
      expect(logoutPayload, <String, dynamic>{'refresh_token': 'ref-1'});
      expect(storage.accessToken, isNull);
      expect(storage.refreshToken, isNull);
      expect(storage.clearCalls, 1);
      expect(prefs.getActiveVendorId(), isNull);
      expect(prefs.getGuestIdOrNull(), isNull);
      expect(prefs.isMerchantModePreferred(), isFalse);
    });

    test('revokeAll posts /auth/logout-all and wipes local state', () async {
      final sp = await SharedPreferences.getInstance();
      final prefs = AppPreferences(sp);
      await prefs.setActiveVendorId('ven-1');
      await prefs.setMerchantModePreferred(true);

      final storage = _InMemoryTokenStorage(
        accessToken: 'acc-1',
        refreshToken: 'ref-1',
      );
      String? logoutPath;

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
        ..httpClientAdapter = _StubAdapter((options) async {
          logoutPath = options.path;
          return _jsonBody(200, <String, dynamic>{'success': true});
        });

      final repo = AuthRepositoryImpl(
        dio: dio,
        tokenStorage: storage,
        prefs: prefs,
        pushService: _FakePushService(dio: dio),
        appVersionProvider: () => '1.0.0',
      );

      await repo.logout(revokeAll: true);

      expect(logoutPath, ApiEndpoints.authLogoutAll);
      expect(storage.accessToken, isNull);
      expect(storage.refreshToken, isNull);
      expect(prefs.getActiveVendorId(), isNull);
      expect(prefs.isMerchantModePreferred(), isFalse);
    });

    test('atomically wipes TokenStorage + AppPreferences even when network logout and push fail', () async {
      final sp = await SharedPreferences.getInstance();
      final prefs = AppPreferences(sp);
      await prefs.setActiveVendorId('ven-1');
      await prefs.setMerchantModePreferred(true);
      await prefs.getOrCreateGuestId();

      final storage = _InMemoryTokenStorage(
        accessToken: 'acc-1',
        refreshToken: 'ref-1',
      );

      final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
        ..httpClientAdapter = _StubAdapter((options) async {
          throw DioException(
            requestOptions: options,
            type: DioExceptionType.connectionError,
            message: 'Offline',
          );
        });
      final push = _FakePushService(dio: dio, shouldThrowOnUnregister: true);

      final repo = AuthRepositoryImpl(
        dio: dio,
        tokenStorage: storage,
        prefs: prefs,
        pushService: push,
        appVersionProvider: () => '1.0.0',
      );

      await repo.logout();

      expect(push.unregisterCalls, 1);
      expect(storage.accessToken, isNull);
      expect(storage.refreshToken, isNull);
      expect(storage.clearCalls, 1);
      expect(prefs.getActiveVendorId(), isNull);
      expect(prefs.getGuestIdOrNull(), isNull);
      expect(prefs.isMerchantModePreferred(), isFalse);
    });
  });
}
