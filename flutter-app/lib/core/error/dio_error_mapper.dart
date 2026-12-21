import 'package:dio/dio.dart';
import 'exceptions.dart';

/// Maps [DioException] responses from `nestjs-api` (`{ statusCode, error, message }`)
/// into typed [AppException] instances.
class DioErrorMapper {
  DioErrorMapper._();

  static AppException map(DioException error) {
    switch (error.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.connectionError:
        return const NetworkException();
      case DioExceptionType.cancel:
        return const NetworkException(message: 'Request cancelled');
      case DioExceptionType.badCertificate:
        return const NetworkException(message: 'SSL certificate error');
      case DioExceptionType.badResponse:
        return _mapResponse(error.response);
      default:
        if (error.response != null) {
          return _mapResponse(error.response);
        }
        return const NetworkException();
    }
  }

  static AppException _mapResponse(Response<dynamic>? response) {
    final status = response?.statusCode;
    final data = response?.data;

    final parsed = _extractMessages(data);
    final primaryMessage = parsed.isNotEmpty
        ? parsed.first
        : (response?.statusMessage ?? 'Request failed');

    switch (status) {
      case 400:
      case 422:
        return ValidationException(
          message: primaryMessage,
          messages: parsed,
          statusCode: status,
        );
      case 401:
        return UnauthorizedException(message: primaryMessage);
      case 403:
        return ForbiddenException(message: primaryMessage);
      case 404:
        return NotFoundException(message: primaryMessage);
      case 409:
        return ConflictException(message: primaryMessage);
      case 429:
        final retryHeader = response?.headers.value('retry-after');
        final retrySeconds =
            retryHeader != null ? int.tryParse(retryHeader) : null;
        return RateLimitException(
          message: primaryMessage,
          retryAfterSeconds: retrySeconds,
        );
      default:
        return ServerException(
          message: primaryMessage,
          statusCode: status,
        );
    }
  }

  static List<String> _extractMessages(Object? data) {
    if (data is Map<String, dynamic>) {
      final rawMessage = data['message'];
      if (rawMessage is String && rawMessage.trim().isNotEmpty) {
        return [rawMessage.trim()];
      }
      if (rawMessage is List) {
        final list = rawMessage
            .map((e) => e?.toString().trim() ?? '')
            .where((s) => s.isNotEmpty)
            .toList(growable: false);
        if (list.isNotEmpty) return list;
      }
      final err = data['error'];
      if (err is String && err.trim().isNotEmpty) {
        return [err.trim()];
      }
    } else if (data is String && data.trim().isNotEmpty) {
      return [data.trim()];
    }
    return const [];
  }
}
