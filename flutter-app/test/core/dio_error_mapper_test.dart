import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/error/dio_error_mapper.dart';
import 'package:mtecom_app/core/error/exceptions.dart';

DioException _badResponse(
  int statusCode,
  Object? data, {
  Map<String, List<String>>? headers,
}) {
  final req = RequestOptions(path: '/test');
  return DioException(
    requestOptions: req,
    type: DioExceptionType.badResponse,
    response: Response<dynamic>(
      requestOptions: req,
      statusCode: statusCode,
      data: data,
      headers: Headers.fromMap(headers ?? const {}),
    ),
  );
}

void main() {
  group('DioErrorMapper (NestJS contract)', () {
    test('maps 400 with string[] ValidationPipe messages', () {
      final ex = DioErrorMapper.map(
        _badResponse(400, {
          'statusCode': 400,
          'error': 'Bad Request',
          'message': ['email must be an email', 'password is too short'],
        }),
      );
      expect(ex, isA<ValidationException>());
      final v = ex as ValidationException;
      expect(v.message, 'email must be an email');
      expect(v.messages, ['email must be an email', 'password is too short']);
    });

    test('maps 401, 403, 404, 409, 429, 500 cleanly', () {
      expect(
        DioErrorMapper.map(_badResponse(401, {'message': 'Invalid credentials'})),
        isA<UnauthorizedException>(),
      );
      expect(
        DioErrorMapper.map(_badResponse(403, {'message': 'Missing permission'})),
        isA<ForbiddenException>(),
      );
      expect(
        DioErrorMapper.map(_badResponse(404, {'message': 'Not found'})),
        isA<NotFoundException>(),
      );
      expect(
        DioErrorMapper.map(_badResponse(409, {'message': 'Duplicate value'})),
        isA<ConflictException>(),
      );
      final rateEx = DioErrorMapper.map(
        _badResponse(
          429,
          {'message': 'ThrottlerException: Too Many Requests'},
          headers: {
            'retry-after': ['60'],
          },
        ),
      );
      expect(rateEx, isA<RateLimitException>());
      expect((rateEx as RateLimitException).retryAfterSeconds, 60);
      expect(
        DioErrorMapper.map(_badResponse(500, {'message': 'Internal error'})),
        isA<ServerException>(),
      );
    });

    test('maps connection timeout to NetworkException', () {
      final ex = DioErrorMapper.map(
        DioException(
          requestOptions: RequestOptions(path: '/test'),
          type: DioExceptionType.connectionTimeout,
        ),
      );
      expect(ex, isA<NetworkException>());
    });
  });
}
