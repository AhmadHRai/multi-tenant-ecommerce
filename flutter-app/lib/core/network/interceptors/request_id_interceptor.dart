import 'package:dio/dio.dart';
import 'package:uuid/uuid.dart';
import '../../config/app_env.dart';

/// Attaches `x-request-id`, `x-platform`, and `x-app-version` to every request.
class RequestIdInterceptor extends Interceptor {
  final Uuid _uuid;
  final String Function() _appVersionProvider;

  RequestIdInterceptor({
    required String Function() appVersionProvider,
    Uuid? uuid,
  })  : _appVersionProvider = appVersionProvider,
        _uuid = uuid ?? const Uuid();

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    options.headers.putIfAbsent('x-request-id', _uuid.v4);
    options.headers['x-platform'] = AppEnv.platformName;
    final version = _appVersionProvider();
    if (version.isNotEmpty) {
      options.headers['x-app-version'] = version;
    }
    handler.next(options);
  }
}
