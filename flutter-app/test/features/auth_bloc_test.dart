import 'package:bloc_test/bloc_test.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:mocktail/mocktail.dart';
import 'package:mtecom_app/core/error/failures.dart';
import 'package:mtecom_app/core/push/push_notification_service.dart';
import 'package:mtecom_app/core/storage/app_preferences.dart';
import 'package:mtecom_app/features/auth/domain/entities/auth_user.dart';
import 'package:mtecom_app/features/auth/domain/repositories/auth_repository.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_bloc.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_event.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_state.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _MockAuthRepository extends Mock implements AuthRepository {}

class _MockPushService extends Mock implements PushNotificationService {}

void main() {
  late _MockAuthRepository repo;
  late _MockPushService push;
  late AppPreferences prefs;

  const sampleUser = AuthUser(
    id: 'u1',
    email: 'merchant@demo.local',
    name: 'Demo Merchant',
    platformRole: 'buyer',
    status: 'active',
  );

  const activeMembership = VendorMembership(
    id: 'm1',
    vendorId: 'v1',
    status: 'active',
    role: VendorRoleSummary(
      id: 'r1',
      slug: 'owner',
      name: 'Owner',
      permissions: ['*'],
    ),
    vendor: VendorSummary(
      id: 'v1',
      slug: 'demo-store',
      name: 'Demo Store',
      status: 'active',
    ),
  );

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    prefs = AppPreferences(await SharedPreferences.getInstance());
    repo = _MockAuthRepository();
    push = _MockPushService();
    when(
      () => push.registerIfAvailable(
        featureEnabled: any(named: 'featureEnabled'),
        appVersion: any(named: 'appVersion'),
      ),
    ).thenAnswer((_) async {});
  });

  blocTest<AuthBloc, AuthState>(
    'hydrates session on AuthStarted and resolves active vendor',
    build: () {
      when(() => repo.hasStoredSession()).thenAnswer((_) async => true);
      when(() => repo.hydrateSession()).thenAnswer(
        (_) async => const Right(
          AuthSessionResult(
            user: sampleUser,
            memberships: [activeMembership],
          ),
        ),
      );
      return AuthBloc(
        repository: repo,
        prefs: prefs,
        pushService: push,
        pushFeatureEnabled: () => true,
        appVersionProvider: () => '1.0.0',
      );
    },
    act: (bloc) => bloc.add(const AuthStarted()),
    expect: () => [
      isA<AuthState>()
          .having((s) => s.status, 'status', AuthStatus.authenticated)
          .having((s) => s.activeVendorId, 'activeVendorId', 'v1'),
    ],
  );

  test('logout notifies registered listeners and wipes state', () async {
    when(() => repo.logout(revokeAll: any(named: 'revokeAll')))
        .thenAnswer((_) async {});
    var wiped = false;
    final bloc = AuthBloc(
      repository: repo,
      prefs: prefs,
      pushService: push,
      pushFeatureEnabled: () => true,
      appVersionProvider: () => '1.0.0',
    )..registerLogoutListener(() => wiped = true);

    bloc.add(const AuthLogoutRequested());
    await Future<void>.delayed(const Duration(milliseconds: 20));
    expect(wiped, isTrue);
    expect(bloc.state.status, AuthStatus.unauthenticated);
    await bloc.close();
  });

  blocTest<AuthBloc, AuthState>(
    'emits offlineRetry without clearing tokens on cold-start NetworkFailure',
    build: () {
      when(() => repo.hasStoredSession()).thenAnswer((_) async => true);
      when(() => repo.hydrateSession()).thenAnswer(
        (_) async => const Left(NetworkFailure(message: 'No internet')),
      );
      return AuthBloc(
        repository: repo,
        prefs: prefs,
        pushService: push,
        pushFeatureEnabled: () => true,
        appVersionProvider: () => '1.0.0',
      );
    },
    act: (bloc) => bloc.add(const AuthStarted()),
    expect: () => [
      isA<AuthState>()
          .having((s) => s.status, 'status', AuthStatus.offlineRetry)
          .having((s) => s.failure, 'failure', isA<NetworkFailure>()),
    ],
    verify: (_) {
      verifyNever(() => repo.clearLocalTokens());
    },
  );

  blocTest<AuthBloc, AuthState>(
    'AuthProfileUpdated updates user in-place without re-hydrating',
    build: () {
      when(() => repo.hasStoredSession()).thenAnswer((_) async => true);
      when(() => repo.hydrateSession()).thenAnswer(
        (_) async => const Right(
          AuthSessionResult(
            user: sampleUser,
            memberships: [activeMembership],
          ),
        ),
      );
      return AuthBloc(
        repository: repo,
        prefs: prefs,
        pushService: push,
        pushFeatureEnabled: () => true,
        appVersionProvider: () => '1.0.0',
      );
    },
    act: (bloc) async {
      bloc.add(const AuthStarted());
      await Future<void>.delayed(const Duration(milliseconds: 20));
      bloc.add(
        const AuthProfileUpdated(
          AuthUser(
            id: 'u1',
            email: 'merchant@demo.local',
            name: 'Updated Name',
            phone: '+1-555-0199',
            platformRole: 'buyer',
            status: 'active',
          ),
        ),
      );
    },
    expect: () => [
      isA<AuthState>()
          .having((s) => s.status, 'status', AuthStatus.authenticated)
          .having((s) => s.user?.name, 'user.name', 'Demo Merchant'),
      isA<AuthState>()
          .having((s) => s.status, 'status', AuthStatus.authenticated)
          .having((s) => s.user?.name, 'user.name', 'Updated Name')
          .having((s) => s.user?.phone, 'user.phone', '+1-555-0199'),
    ],
  );
}
