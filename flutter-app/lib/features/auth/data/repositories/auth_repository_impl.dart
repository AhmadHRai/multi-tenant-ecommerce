import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/config/app_env.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../../../core/push/push_notification_service.dart';
import '../../../../core/storage/app_preferences.dart';
import '../../../../core/storage/secure_token_storage.dart';
import '../../domain/entities/auth_user.dart';
import '../../domain/repositories/auth_repository.dart';

class AuthRepositoryImpl implements AuthRepository {
  final Dio _dio;
  final TokenStorage _tokenStorage;
  final AppPreferences _prefs;
  final PushNotificationService _pushService;
  final String Function() _appVersionProvider;

  const AuthRepositoryImpl({
    required Dio dio,
    required TokenStorage tokenStorage,
    required AppPreferences prefs,
    required PushNotificationService pushService,
    required String Function() appVersionProvider,
  })  : _dio = dio,
        _tokenStorage = tokenStorage,
        _prefs = prefs,
        _pushService = pushService,
        _appVersionProvider = appVersionProvider;

  @override
  Future<bool> hasStoredSession() async {
    final access = await _tokenStorage.getAccessToken();
    final refresh = await _tokenStorage.getRefreshToken();
    return (access != null && access.isNotEmpty) ||
        (refresh != null && refresh.isNotEmpty);
  }

  @override
  Future<Either<Failure, AuthSessionResult>> hydrateSession() {
    return guardRepositoryCall(() async {
      final results = await Future.wait<Response<dynamic>>([
        _dio.get<Map<String, dynamic>>(ApiEndpoints.usersMe),
        _dio.get<List<dynamic>>(ApiEndpoints.vendorsMe),
      ]);

      final userData = JsonReader.requireMap(
        results[0].data,
        context: 'AuthRepository.hydrateSession.usersMe',
      );
      final user = AuthUser.fromJson(userData);
      final memberships = JsonReader.requireObjectList<VendorMembership>(
        results[1].data,
        context: 'AuthRepository.hydrateSession.vendorsMe',
        parser: VendorMembership.fromJson,
      );

      return AuthSessionResult(user: user, memberships: memberships);
    });
  }

  @override
  Future<Either<Failure, AuthSessionResult>> login({
    required String email,
    required String password,
  }) {
    return guardRepositoryCall(() async {
      final response = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.authLogin,
        data: <String, dynamic>{
          'email': email.trim(),
          'password': password,
          'platform': AppEnv.platformName,
          'appVersion': _appVersionProvider(),
        },
      );
      return _handleAuthResponse(
        JsonReader.requireMap(response.data, context: 'AuthRepository.login'),
      );
    });
  }

  @override
  Future<Either<Failure, AuthSessionResult>> register({
    required String name,
    required String email,
    required String password,
  }) {
    return guardRepositoryCall(() async {
      final response = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.authRegister,
        data: <String, dynamic>{
          'name': name.trim(),
          'email': email.trim(),
          'password': password,
          'platform': AppEnv.platformName,
          'appVersion': _appVersionProvider(),
        },
      );
      return _handleAuthResponse(
        JsonReader.requireMap(response.data, context: 'AuthRepository.register'),
      );
    });
  }

  Future<AuthSessionResult> _handleAuthResponse(
    Map<String, dynamic> body,
  ) async {
    final r = JsonReader(body, 'AuthResponse');
    final access = r.reqString('access_token').trim();
    final refresh = r.reqString('refresh_token').trim();
    if (access.isEmpty || refresh.isEmpty) {
      throw const FormatException(
        'Authentication response missing access_token or refresh_token.',
      );
    }
    await _tokenStorage.saveTokens(accessToken: access, refreshToken: refresh);
    // Clear guest_id now that login/register merged any guest cart items.
    await _prefs.clearGuestId();

    final userJson = r.reqMap('user');
    final user = AuthUser.fromJson(userJson);
    final warnings = r.optStringList('cartMergeWarnings') ?? const <String>[];

    // Fetch canonical `/v1/vendors/me` so pending/suspended vendors are included.
    List<VendorMembership> memberships;
    try {
      final vendorRes = await _dio.get<List<dynamic>>(ApiEndpoints.vendorsMe);
      memberships = JsonReader.requireObjectList<VendorMembership>(
        vendorRes.data,
        context: 'AuthRepository.vendorsMe',
        parser: VendorMembership.fromJson,
      );
    } on DioException {
      final ur = JsonReader(userJson, 'AuthResponse.user');
      memberships = ur.optList<VendorMembership>(
            'memberships',
            VendorMembership.fromJson,
          ) ??
          const <VendorMembership>[];
    }

    return AuthSessionResult(
      user: user,
      memberships: memberships,
      cartMergeWarnings: warnings,
    );
  }

  @override
  Future<Either<Failure, List<VendorMembership>>> fetchMyMemberships() {
    return guardRepositoryCall(() async {
      final response = await _dio.get<List<dynamic>>(ApiEndpoints.vendorsMe);
      return JsonReader.requireObjectList<VendorMembership>(
        response.data,
        context: 'AuthRepository.fetchMyMemberships',
        parser: VendorMembership.fromJson,
      );
    });
  }

  @override
  Future<Either<Failure, void>> forgotPassword({required String email}) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.authForgotPassword,
        data: <String, dynamic>{'email': email.trim()},
      );
    });
  }

  @override
  Future<Either<Failure, void>> resetPassword({
    required String token,
    required String newPassword,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.authResetPassword,
        data: <String, dynamic>{
          'token': token.trim(),
          'newPassword': newPassword,
        },
      );
    });
  }

  @override
  Future<void> logout({bool revokeAll = false}) async {
    final refreshToken = await _tokenStorage.getRefreshToken();
    try {
      await _pushService.unregisterCurrentDevice();
      if (revokeAll) {
        await _dio.post<void>(
          ApiEndpoints.authLogoutAll,
          data: const <String, dynamic>{'unregisterDevices': true},
        );
      } else if (refreshToken != null && refreshToken.isNotEmpty) {
        await _dio.post<void>(
          ApiEndpoints.authLogout,
          data: <String, dynamic>{'refresh_token': refreshToken},
        );
      }
    } catch (_) {
      // Always complete local logout even if network revocation fails.
    } finally {
      await _tokenStorage.clearTokens();
      await _prefs.clearUserSessionPrefs();
    }
  }

  @override
  Future<void> clearLocalTokens() => _tokenStorage.clearTokens();
}
