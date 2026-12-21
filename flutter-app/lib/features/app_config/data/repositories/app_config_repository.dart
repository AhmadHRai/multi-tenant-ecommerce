import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/config/app_env.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/storage/app_preferences.dart';
import '../../domain/entities/app_config.dart';

abstract class AppConfigRepository {
  Future<Either<Failure, AppConfig>> fetchConfig({required String appVersion});
  AppConfig? getCachedConfig();
}

class AppConfigRepositoryImpl implements AppConfigRepository {
  final Dio _dio;
  final AppPreferences _prefs;

  const AppConfigRepositoryImpl({
    required Dio dio,
    required AppPreferences prefs,
  })  : _dio = dio,
        _prefs = prefs;

  @override
  Future<Either<Failure, AppConfig>> fetchConfig({
    required String appVersion,
  }) {
    return guardRepositoryCall(() async {
      final response = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.appConfig,
        queryParameters: <String, dynamic>{
          'platform': AppEnv.platformName,
          if (appVersion.isNotEmpty) 'currentVersion': appVersion,
        },
      );
      final data = response.data ?? <String, dynamic>{};
      final config = AppConfig.fromJson(data);
      await _prefs.saveCachedAppConfig(config.toJson());
      return config;
    });
  }

  @override
  AppConfig? getCachedConfig() {
    final cached = _prefs.getCachedAppConfig();
    if (cached == null) return null;
    return AppConfig.fromJson(cached);
  }
}
