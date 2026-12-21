import 'package:bloc_test/bloc_test.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:mocktail/mocktail.dart';
import 'package:mtecom_app/core/error/failures.dart';
import 'package:mtecom_app/features/app_config/data/repositories/app_config_repository.dart';
import 'package:mtecom_app/features/app_config/domain/entities/app_config.dart';
import 'package:mtecom_app/features/app_config/presentation/cubit/app_config_cubit.dart';

class _MockAppConfigRepository extends Mock implements AppConfigRepository {}

void main() {
  late _MockAppConfigRepository repo;

  setUp(() {
    repo = _MockAppConfigRepository();
  });

  blocTest<AppConfigCubit, AppConfigState>(
    'emits maintenance when maintenanceMode is true',
    build: () {
      when(() => repo.fetchConfig(appVersion: any(named: 'appVersion')))
          .thenAnswer(
        (_) async => const Right(
          AppConfig(
            platform: 'android',
            minSupportedVersion: '1.0.0',
            latestVersion: '1.0.0',
            forceUpdate: false,
            maintenanceMode: true,
            maintenanceMessage: 'Upgrading DB',
          ),
        ),
      );
      return AppConfigCubit(
        repository: repo,
        appVersionProvider: () => '1.0.0',
      );
    },
    act: (cubit) => cubit.check(force: true),
    expect: () => [
      isA<AppConfigState>()
          .having((s) => s.status, 'status', AppGateStatus.maintenance)
          .having((s) => s.config.maintenanceMessage, 'msg', 'Upgrading DB'),
    ],
  );

  blocTest<AppConfigCubit, AppConfigState>(
    'fails open with cached/default ready config on network failure',
    build: () {
      when(() => repo.fetchConfig(appVersion: any(named: 'appVersion')))
          .thenAnswer((_) async => const Left(NetworkFailure()));
      when(() => repo.getCachedConfig()).thenReturn(null);
      return AppConfigCubit(
        repository: repo,
        appVersionProvider: () => '1.0.0',
      );
    },
    act: (cubit) => cubit.check(force: true),
    expect: () => [
      isA<AppConfigState>()
          .having((s) => s.status, 'status', AppGateStatus.ready),
    ],
  );
}
