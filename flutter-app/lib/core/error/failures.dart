import 'package:equatable/equatable.dart';

/// Immutable domain failures returned as the `Left` side of `Either<Failure, T>`.
abstract class Failure extends Equatable {
  final String message;
  final String? code;

  const Failure({required this.message, this.code});

  @override
  List<Object?> get props => [message, code];
}

class ServerFailure extends Failure {
  final int? statusCode;

  const ServerFailure({
    required super.message,
    super.code = 'SERVER_ERROR',
    this.statusCode,
  });

  @override
  List<Object?> get props => [message, code, statusCode];
}

class NetworkFailure extends Failure {
  const NetworkFailure({
    super.message = 'Unable to reach the server',
    super.code = 'NETWORK_ERROR',
  });
}

class UnauthorizedFailure extends Failure {
  const UnauthorizedFailure({
    super.message = 'Session expired',
    super.code = 'UNAUTHORIZED',
  });
}

class ForbiddenFailure extends Failure {
  const ForbiddenFailure({
    super.message = 'Permission denied',
    super.code = 'FORBIDDEN',
  });
}

class NotFoundFailure extends Failure {
  const NotFoundFailure({
    super.message = 'Resource not found',
    super.code = 'NOT_FOUND',
  });
}

class ConflictFailure extends Failure {
  const ConflictFailure({
    required super.message,
    super.code = 'CONFLICT',
  });
}

class ValidationFailure extends Failure {
  final List<String> messages;

  const ValidationFailure({
    required super.message,
    this.messages = const [],
    super.code = 'VALIDATION_ERROR',
  });

  @override
  List<Object?> get props => [message, code, messages];
}

class RateLimitFailure extends Failure {
  final int? retryAfterSeconds;

  const RateLimitFailure({
    super.message = 'Too many requests',
    this.retryAfterSeconds,
    super.code = 'RATE_LIMITED',
  });

  @override
  List<Object?> get props => [message, code, retryAfterSeconds];
}

class CacheFailure extends Failure {
  const CacheFailure({
    super.message = 'Local storage error',
    super.code = 'CACHE_ERROR',
  });
}

class ParsingFailure extends Failure {
  const ParsingFailure({
    required super.message,
    super.code = 'PARSING_ERROR',
  });
}
