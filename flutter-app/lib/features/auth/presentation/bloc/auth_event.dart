import 'package:equatable/equatable.dart';
import '../../domain/entities/auth_user.dart';

abstract class AuthEvent extends Equatable {
  const AuthEvent();

  @override
  List<Object?> get props => [];
}

class AuthStarted extends AuthEvent {
  const AuthStarted();
}

class AuthLoginRequested extends AuthEvent {
  final String email;
  final String password;

  const AuthLoginRequested({required this.email, required this.password});

  @override
  List<Object?> get props => [email, password];
}

class AuthRegisterRequested extends AuthEvent {
  final String name;
  final String email;
  final String password;

  const AuthRegisterRequested({
    required this.name,
    required this.email,
    required this.password,
  });

  @override
  List<Object?> get props => [name, email, password];
}

class AuthLogoutRequested extends AuthEvent {
  final bool revokeAll;

  const AuthLogoutRequested({this.revokeAll = false});

  @override
  List<Object?> get props => [revokeAll];
}

class AuthSessionExpired extends AuthEvent {
  const AuthSessionExpired();
}

class AuthMembershipsRefreshed extends AuthEvent {
  const AuthMembershipsRefreshed();
}

class AuthActiveVendorChanged extends AuthEvent {
  final String vendorId;

  const AuthActiveVendorChanged(this.vendorId);

  @override
  List<Object?> get props => [vendorId];
}

class AuthAppModeSwitched extends AuthEvent {
  final bool toMerchant;

  const AuthAppModeSwitched({required this.toMerchant});

  @override
  List<Object?> get props => [toMerchant];
}

class AuthWarningsDismissed extends AuthEvent {
  const AuthWarningsDismissed();
}

class AuthProfileUpdated extends AuthEvent {
  final AuthUser user;

  const AuthProfileUpdated(this.user);

  @override
  List<Object?> get props => [user];
}
