import 'package:equatable/equatable.dart';
import '../../../../core/error/failures.dart';
import '../../domain/entities/auth_user.dart';

enum AuthStatus { unknown, unauthenticated, authenticated, offlineRetry }

enum AppMode { buyer, merchant }

class AuthState extends Equatable {
  final AuthStatus status;
  final AuthUser? user;
  final List<VendorMembership> memberships;
  final String? activeVendorId;
  final AppMode appMode;
  final bool isSubmitting;
  final Failure? failure;
  final List<String> cartMergeWarnings;

  const AuthState({
    required this.status,
    this.user,
    this.memberships = const [],
    this.activeVendorId,
    this.appMode = AppMode.buyer,
    this.isSubmitting = false,
    this.failure,
    this.cartMergeWarnings = const [],
  });

  factory AuthState.unknown() => const AuthState(status: AuthStatus.unknown);

  factory AuthState.unauthenticated({Failure? failure}) => AuthState(
        status: AuthStatus.unauthenticated,
        failure: failure,
      );

  factory AuthState.offlineRetry({Failure? failure}) => AuthState(
        status: AuthStatus.offlineRetry,
        failure: failure,
      );

  bool get isAuthenticated =>
      status == AuthStatus.authenticated && user != null;

  bool get hasAnyVendorMembership => memberships.isNotEmpty;

  VendorMembership? get activeMembership {
    if (memberships.isEmpty) return null;
    if (activeVendorId != null) {
      for (final m in memberships) {
        if (m.vendorId == activeVendorId) return m;
      }
    }
    return memberships.first;
  }

  AuthState copyWith({
    AuthStatus? status,
    AuthUser? user,
    bool clearUser = false,
    List<VendorMembership>? memberships,
    String? activeVendorId,
    bool clearActiveVendorId = false,
    AppMode? appMode,
    bool? isSubmitting,
    Failure? failure,
    bool clearFailure = false,
    List<String>? cartMergeWarnings,
  }) {
    return AuthState(
      status: status ?? this.status,
      user: clearUser ? null : (user ?? this.user),
      memberships: memberships ?? this.memberships,
      activeVendorId: clearActiveVendorId
          ? null
          : (activeVendorId ?? this.activeVendorId),
      appMode: appMode ?? this.appMode,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      failure: clearFailure ? null : (failure ?? this.failure),
      cartMergeWarnings: cartMergeWarnings ?? this.cartMergeWarnings,
    );
  }

  @override
  List<Object?> get props => [
        status,
        user,
        memberships,
        activeVendorId,
        appMode,
        isSubmitting,
        failure,
        cartMergeWarnings,
      ];
}
