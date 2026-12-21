import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failures.dart';
import '../entities/auth_user.dart';

abstract class AuthRepository {
  Future<bool> hasStoredSession();

  Future<Either<Failure, AuthSessionResult>> hydrateSession();

  Future<Either<Failure, AuthSessionResult>> login({
    required String email,
    required String password,
  });

  Future<Either<Failure, AuthSessionResult>> register({
    required String name,
    required String email,
    required String password,
  });

  Future<Either<Failure, List<VendorMembership>>> fetchMyMemberships();

  Future<Either<Failure, void>> forgotPassword({required String email});

  Future<Either<Failure, void>> resetPassword({
    required String token,
    required String newPassword,
  });

  Future<void> logout({bool revokeAll = false});

  Future<void> clearLocalTokens();
}
