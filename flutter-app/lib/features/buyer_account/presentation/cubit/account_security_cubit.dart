import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failures.dart';
import '../../../auth/domain/entities/auth_user.dart';
import '../../data/repositories/buyer_account_repository.dart';

class AccountSecurityState extends Equatable {
  final bool isLoadingSessions;
  final bool isSubmitting;
  final Failure? sessionsFailure;
  final List<ActiveSessionItem> sessions;

  const AccountSecurityState({
    this.isLoadingSessions = false,
    this.isSubmitting = false,
    this.sessionsFailure,
    this.sessions = const [],
  });

  AccountSecurityState copyWith({
    bool? isLoadingSessions,
    bool? isSubmitting,
    Failure? sessionsFailure,
    bool clearSessionsFailure = false,
    List<ActiveSessionItem>? sessions,
  }) {
    return AccountSecurityState(
      isLoadingSessions: isLoadingSessions ?? this.isLoadingSessions,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      sessionsFailure: clearSessionsFailure
          ? null
          : (sessionsFailure ?? this.sessionsFailure),
      sessions: sessions ?? this.sessions,
    );
  }

  @override
  List<Object?> get props => [
        isLoadingSessions,
        isSubmitting,
        sessionsFailure,
        sessions,
      ];
}

class AccountSecurityCubit extends Cubit<AccountSecurityState> {
  final BuyerAccountRepository _repository;

  AccountSecurityCubit(this._repository) : super(const AccountSecurityState());

  Future<void> loadSessions() async {
    emit(state.copyWith(isLoadingSessions: true, clearSessionsFailure: true));
    final res = await _repository.fetchActiveSessions();
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoadingSessions: false, sessionsFailure: f)),
      (page) => emit(
        state.copyWith(isLoadingSessions: false, sessions: page.data),
      ),
    );
  }

  Future<Either<Failure, AuthUser>> updateProfile({
    required String name,
    String? phone,
  }) async {
    emit(state.copyWith(isSubmitting: true));
    final res = await _repository.updateProfile(name: name, phone: phone);
    if (!isClosed) emit(state.copyWith(isSubmitting: false));
    return res;
  }

  Future<Either<Failure, void>> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    emit(state.copyWith(isSubmitting: true));
    final res = await _repository.changePassword(
      currentPassword: currentPassword,
      newPassword: newPassword,
    );
    if (!isClosed) emit(state.copyWith(isSubmitting: false));
    return res;
  }

  Future<Either<Failure, void>> deleteAccount({
    required String password,
  }) async {
    emit(state.copyWith(isSubmitting: true));
    final res = await _repository.deleteAccount(password: password);
    if (!isClosed) emit(state.copyWith(isSubmitting: false));
    return res;
  }

  Future<Either<Failure, void>> applyAsVendor({
    required String name,
    required String slug,
    String? description,
  }) async {
    emit(state.copyWith(isSubmitting: true));
    final res = await _repository.applyAsVendor(
      name: name,
      slug: slug,
      description: description,
    );
    if (!isClosed) emit(state.copyWith(isSubmitting: false));
    return res;
  }
}
