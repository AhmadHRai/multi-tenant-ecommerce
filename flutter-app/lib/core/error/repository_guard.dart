import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import 'dio_error_mapper.dart';
import 'exceptions.dart';
import 'failures.dart';

/// Executes [action] and converts [DioException], [AppException], and unexpected
/// errors into typed domain [Failure] values.
Future<Either<Failure, T>> guardRepositoryCall<T>(
  Future<T> Function() action,
) async {
  try {
    return Right(await action());
  } on DioException catch (e) {
    return Left(_exceptionToFailure(DioErrorMapper.map(e)));
  } on AppException catch (e) {
    return Left(_exceptionToFailure(e));
  } on FormatException catch (e) {
    return Left(ParsingFailure(message: e.message));
  } catch (e) {
    return Left(ServerFailure(message: e.toString()));
  }
}

Failure _exceptionToFailure(AppException e) {
  if (e is ValidationException) {
    return ValidationFailure(message: e.message, messages: e.messages);
  }
  if (e is UnauthorizedException) {
    return UnauthorizedFailure(message: e.message);
  }
  if (e is ForbiddenException) {
    return ForbiddenFailure(message: e.message);
  }
  if (e is NotFoundException) {
    return NotFoundFailure(message: e.message);
  }
  if (e is ConflictException) {
    return ConflictFailure(message: e.message);
  }
  if (e is RateLimitException) {
    return RateLimitFailure(
      message: e.message,
      retryAfterSeconds: e.retryAfterSeconds,
    );
  }
  if (e is NetworkException) {
    return NetworkFailure(message: e.message);
  }
  if (e is CacheException) {
    return CacheFailure(message: e.message);
  }
  if (e is JsonParseException) {
    return ParsingFailure(message: e.message);
  }
  return ServerFailure(message: e.message, statusCode: e.statusCode);
}
