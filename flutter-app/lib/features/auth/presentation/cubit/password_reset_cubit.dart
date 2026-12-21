import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failures.dart';
import '../../domain/repositories/auth_repository.dart';

class PasswordResetState extends Equatable {
  final bool isSubmitting;
  final bool emailSent;

  const PasswordResetState({
    this.isSubmitting = false,
    this.emailSent = false,
  });

  PasswordResetState copyWith({
    bool? isSubmitting,
    bool? emailSent,
  }) {
    return PasswordResetState(
      isSubmitting: isSubmitting ?? this.isSubmitting,
      emailSent: emailSent ?? this.emailSent,
    );
  }

  @override
  List<Object?> get props => [isSubmitting, emailSent];
}

class PasswordResetCubit extends Cubit<PasswordResetState> {
  final AuthRepository _repository;

  PasswordResetCubit(this._repository) : super(const PasswordResetState());

  Future<Either<Failure, void>> sendResetEmail(String email) async {
    emit(state.copyWith(isSubmitting: true));
    final res = await _repository.forgotPassword(email: email.trim());
    if (isClosed) return res;
    emit(
      state.copyWith(
        isSubmitting: false,
        emailSent: res.isRight() ? true : state.emailSent,
      ),
    );
    return res;
  }

  Future<Either<Failure, void>> resetPassword({
    required String token,
    required String newPassword,
  }) async {
    emit(state.copyWith(isSubmitting: true));
    final res = await _repository.resetPassword(
      token: token.trim(),
      newPassword: newPassword,
    );
    if (!isClosed) emit(state.copyWith(isSubmitting: false));
    return res;
  }
}
