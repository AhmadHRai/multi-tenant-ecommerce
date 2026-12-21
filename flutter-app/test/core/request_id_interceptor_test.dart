import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/config/app_env.dart';
import 'package:mtecom_app/core/network/interceptors/request_id_interceptor.dart';

class _CapturingAdapter implements HttpClientAdapter {
  final List<Map<String, dynamic>> capturedHeaders = <Map<String, dynamic>>[];

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    capturedHeaders.add(Map<String, dynamic>.from(options.headers));
    return ResponseBody.fromString(
      jsonEncode(<String, dynamic>{'ok': true}),
      200,
      headers: <String, List<String>>{
        Headers.contentTypeHeader: <String>[Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

void main() {
  final uuidV4Pattern = RegExp(
    r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
    caseSensitive: false,
  );

  test('attaches x-request-id UUID v4, x-platform, and x-app-version headers', () async {
    final adapter = _CapturingAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
      ..httpClientAdapter = adapter
      ..interceptors.add(
        RequestIdInterceptor(appVersionProvider: () => '2.3.4'),
      );

    await dio.get<Map<String, dynamic>>('/app/config');
    await dio.get<Map<String, dynamic>>('/products');

    expect(adapter.capturedHeaders, hasLength(2));
    final first = adapter.capturedHeaders[0];
    final second = adapter.capturedHeaders[1];

    expect(first['x-request-id'], isA<String>());
    expect(uuidV4Pattern.hasMatch(first['x-request-id'] as String), isTrue);
    expect(second['x-request-id'], isA<String>());
    expect(uuidV4Pattern.hasMatch(second['x-request-id'] as String), isTrue);
    expect(first['x-request-id'], isNot(equals(second['x-request-id'])));

    expect(first['x-platform'], AppEnv.platformName);
    expect(first['x-app-version'], '2.3.4');
  });

  test('preserves caller-supplied x-request-id header', () async {
    final adapter = _CapturingAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
      ..httpClientAdapter = adapter
      ..interceptors.add(
        RequestIdInterceptor(appVersionProvider: () => '1.0.0'),
      );

    await dio.get<Map<String, dynamic>>(
      '/orders',
      options: Options(headers: <String, dynamic>{'x-request-id': 'custom-req-42'}),
    );

    expect(adapter.capturedHeaders.single['x-request-id'], 'custom-req-42');
  });

  test('omits x-app-version when appVersionProvider returns empty string', () async {
    final adapter = _CapturingAdapter();
    final dio = Dio(BaseOptions(baseUrl: 'http://localhost:3000/v1'))
      ..httpClientAdapter = adapter
      ..interceptors.add(
        RequestIdInterceptor(appVersionProvider: () => ''),
      );

    await dio.get<Map<String, dynamic>>('/app/config');

    expect(adapter.capturedHeaders.single.containsKey('x-app-version'), isFalse);
    expect(adapter.capturedHeaders.single['x-platform'], AppEnv.platformName);
  });
}
