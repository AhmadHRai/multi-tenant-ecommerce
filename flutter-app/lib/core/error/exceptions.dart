/// Low-level exceptions thrown by data sources and mapped into domain [Failure]s.
abstract class AppException implements Exception {
  final String message;
  final int? statusCode;

  const AppException({required this.message, this.statusCode});

  @override
  String toString() => '$runtimeType(statusCode: $statusCode, message: $message)';
}

class ServerException extends AppException {
  const ServerException({required super.message, super.statusCode});
}

class NetworkException extends AppException {
  const NetworkException({super.message = 'Unable to reach the server'});
}

class UnauthorizedException extends AppException {
  const UnauthorizedException({
    super.message = 'Unauthorized',
    super.statusCode = 401,
  });
}

class ForbiddenException extends AppException {
  const ForbiddenException({
    super.message = 'Forbidden',
    super.statusCode = 403,
  });
}

class NotFoundException extends AppException {
  const NotFoundException({
    super.message = 'Not found',
    super.statusCode = 404,
  });
}

class ConflictException extends AppException {
  const ConflictException({
    required super.message,
    super.statusCode = 409,
  });
}

class ValidationException extends AppException {
  final List<String> messages;

  const ValidationException({
    required super.message,
    this.messages = const [],
    super.statusCode = 400,
  });
}

class RateLimitException extends AppException {
  final int? retryAfterSeconds;

  const RateLimitException({
    super.message = 'Too many requests',
    this.retryAfterSeconds,
    super.statusCode = 429,
  });
}

class CacheException extends AppException {
  const CacheException({super.message = 'Local storage error'});
}

class JsonParseException extends AppException {
  final String entity;
  final String field;
  final String expected;
  final Object? actual;

  const JsonParseException({
    required this.entity,
    required this.field,
    required this.expected,
    this.actual,
    required super.message,
  });
}
