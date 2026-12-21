import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/push/push_notification_service.dart';
import '../../../../core/storage/app_preferences.dart';
import '../../domain/entities/auth_user.dart';
import '../../domain/repositories/auth_repository.dart';
import 'auth_event.dart';
import 'auth_state.dart';

class AuthBloc extends Bloc<AuthEvent, AuthState> {
  final AuthRepository _repository;
  final AppPreferences _prefs;
  final PushNotificationService _pushService;
  final bool Function() _pushFeatureEnabled;
  final String Function() _appVersionProvider;
  final List<void Function()> _onLogoutListeners = <void Function()>[];
  final List<void Function()> _onAuthenticatedListeners = <void Function()>[];

  AuthBloc({
    required AuthRepository repository,
    required AppPreferences prefs,
    required PushNotificationService pushService,
    required bool Function() pushFeatureEnabled,
    required String Function() appVersionProvider,
  })  : _repository = repository,
        _prefs = prefs,
        _pushService = pushService,
        _pushFeatureEnabled = pushFeatureEnabled,
        _appVersionProvider = appVersionProvider,
        super(AuthState.unknown()) {
    on<AuthStarted>(_onStarted, transformer: droppable());
    on<AuthLoginRequested>(_onLogin, transformer: droppable());
    on<AuthRegisterRequested>(_onRegister, transformer: droppable());
    on<AuthLogoutRequested>(_onLogout, transformer: droppable());
    on<AuthSessionExpired>(_onSessionExpired, transformer: droppable());
    on<AuthMembershipsRefreshed>(
      _onMembershipsRefreshed,
      transformer: droppable(),
    );
    on<AuthActiveVendorChanged>(_onActiveVendorChanged);
    on<AuthAppModeSwitched>(_onAppModeSwitched);
    on<AuthWarningsDismissed>(_onWarningsDismissed);
    on<AuthProfileUpdated>(_onProfileUpdated);
  }

  /// Registers a callback invoked on logout or session expiry so feature BLoCs
  /// can wipe in-memory caches immediately.
  void registerLogoutListener(void Function() listener) {
    _onLogoutListeners.add(listener);
  }

  /// Registers a callback invoked when authentication completes (login, register,
  /// or cold-start hydration) so cart/wishlist reload merged server data.
  void registerAuthenticatedListener(void Function() listener) {
    _onAuthenticatedListeners.add(listener);
  }

  void _notifyLogoutListeners() {
    for (final listener in _onLogoutListeners) {
      listener();
    }
  }

  void _notifyAuthenticatedListeners() {
    for (final listener in _onAuthenticatedListeners) {
      listener();
    }
  }

  Future<void> _onStarted(AuthStarted event, Emitter<AuthState> emit) async {
    final hasSession = await _repository.hasStoredSession();
    if (!hasSession) {
      emit(AuthState.unauthenticated());
      return;
    }

    final result = await _repository.hydrateSession();
    await result.fold(
      (failure) async {
        // Transient offline failure on cold-start: do NOT emit unauthenticated
        // while JWTs remain in storage, avoiding AuthRefreshInterceptor /
        // GuestIdInterceptor split-brain.
        if (failure is NetworkFailure) {
          emit(AuthState.offlineRetry(failure: failure));
          return;
        }
        // Clear tokens on definitive auth/account rejection or fatal hydration
        // error to prevent split-brain where interceptors keep sending a
        // revoked Bearer token while UI is guest.
        await _repository.clearLocalTokens();
        await _prefs.clearUserSessionPrefs();
        _pushService.clearLocalState();
        emit(AuthState.unauthenticated(failure: failure));
      },
      (session) async {
        final activeId = await _resolveAndPersistActiveVendor(
          session.memberships,
        );
        final preferMerchant = _prefs.isMerchantModePreferred() &&
            session.memberships.isNotEmpty;
        emit(
          AuthState(
            status: AuthStatus.authenticated,
            user: session.user,
            memberships: session.memberships,
            activeVendorId: activeId,
            appMode: preferMerchant ? AppMode.merchant : AppMode.buyer,
          ),
        );
        _notifyAuthenticatedListeners();
        await _pushService.registerIfAvailable(
          featureEnabled: _pushFeatureEnabled(),
          appVersion: _appVersionProvider(),
        );
      },
    );
  }

  Future<void> _onLogin(
    AuthLoginRequested event,
    Emitter<AuthState> emit,
  ) async {
    emit(state.copyWith(isSubmitting: true, clearFailure: true));
    final result = await _repository.login(
      email: event.email,
      password: event.password,
    );
    await result.fold(
      (failure) async {
        emit(state.copyWith(isSubmitting: false, failure: failure));
      },
      (session) async {
        final activeId = await _resolveAndPersistActiveVendor(
          session.memberships,
        );
        emit(
          AuthState(
            status: AuthStatus.authenticated,
            user: session.user,
            memberships: session.memberships,
            activeVendorId: activeId,
            appMode: AppMode.buyer,
            cartMergeWarnings: session.cartMergeWarnings,
          ),
        );
        _notifyAuthenticatedListeners();
        await _pushService.registerIfAvailable(
          featureEnabled: _pushFeatureEnabled(),
          appVersion: _appVersionProvider(),
        );
      },
    );
  }

  Future<void> _onRegister(
    AuthRegisterRequested event,
    Emitter<AuthState> emit,
  ) async {
    emit(state.copyWith(isSubmitting: true, clearFailure: true));
    final result = await _repository.register(
      name: event.name,
      email: event.email,
      password: event.password,
    );
    await result.fold(
      (failure) async {
        emit(state.copyWith(isSubmitting: false, failure: failure));
      },
      (session) async {
        emit(
          AuthState(
            status: AuthStatus.authenticated,
            user: session.user,
            memberships: session.memberships,
            appMode: AppMode.buyer,
            cartMergeWarnings: session.cartMergeWarnings,
          ),
        );
        _notifyAuthenticatedListeners();
        await _pushService.registerIfAvailable(
          featureEnabled: _pushFeatureEnabled(),
          appVersion: _appVersionProvider(),
        );
      },
    );
  }

  Future<void> _onLogout(
    AuthLogoutRequested event,
    Emitter<AuthState> emit,
  ) async {
    await _repository.logout(revokeAll: event.revokeAll);
    _pushService.clearLocalState();
    _notifyLogoutListeners();
    emit(AuthState.unauthenticated());
  }

  Future<void> _onSessionExpired(
    AuthSessionExpired event,
    Emitter<AuthState> emit,
  ) async {
    if (!state.isAuthenticated &&
        state.status != AuthStatus.unknown &&
        state.status != AuthStatus.offlineRetry) {
      return;
    }
    await _repository.clearLocalTokens();
    await _prefs.clearUserSessionPrefs();
    _pushService.clearLocalState();
    _notifyLogoutListeners();
    emit(AuthState.unauthenticated());
  }

  Future<void> _onMembershipsRefreshed(
    AuthMembershipsRefreshed event,
    Emitter<AuthState> emit,
  ) async {
    if (!state.isAuthenticated) return;
    final result = await _repository.fetchMyMemberships();
    await result.fold((_) async {}, (memberships) async {
      final activeId = await _resolveAndPersistActiveVendor(memberships);
      emit(
        state.copyWith(
          memberships: memberships,
          activeVendorId: activeId,
          clearActiveVendorId: activeId == null,
        ),
      );
    });
  }

  Future<void> _onActiveVendorChanged(
    AuthActiveVendorChanged event,
    Emitter<AuthState> emit,
  ) async {
    final exists = state.memberships.any((m) => m.vendorId == event.vendorId);
    if (!exists) return;
    await _prefs.setActiveVendorId(event.vendorId);
    emit(state.copyWith(activeVendorId: event.vendorId));
  }

  Future<void> _onAppModeSwitched(
    AuthAppModeSwitched event,
    Emitter<AuthState> emit,
  ) async {
    if (!state.isAuthenticated) return;
    final nextMode = event.toMerchant ? AppMode.merchant : AppMode.buyer;
    await _prefs.setMerchantModePreferred(event.toMerchant);
    emit(state.copyWith(appMode: nextMode));
  }

  void _onWarningsDismissed(
    AuthWarningsDismissed event,
    Emitter<AuthState> emit,
  ) {
    emit(state.copyWith(cartMergeWarnings: const []));
  }

  void _onProfileUpdated(
    AuthProfileUpdated event,
    Emitter<AuthState> emit,
  ) {
    if (!state.isAuthenticated) return;
    emit(state.copyWith(user: event.user));
  }

  Future<String?> _resolveAndPersistActiveVendor(
    List<VendorMembership> memberships,
  ) async {
    if (memberships.isEmpty) {
      await _prefs.setActiveVendorId(null);
      return null;
    }
    final stored = _prefs.getActiveVendorId();
    if (stored != null && memberships.any((m) => m.vendorId == stored)) {
      return stored;
    }
    // Prefer an active operational store if available, else first membership.
    final preferred = memberships.firstWhere(
      (m) => m.canOperateStore,
      orElse: () => memberships.first,
    );
    await _prefs.setActiveVendorId(preferred.vendorId);
    return preferred.vendorId;
  }
}
