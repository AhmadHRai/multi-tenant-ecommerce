import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../data/repositories/app_config_repository.dart';
import '../../domain/entities/app_config.dart';

enum AppGateStatus { loading, ready, maintenance, forceUpdate }

class AppConfigState extends Equatable {
  final AppGateStatus status;
  final AppConfig config;
  final DateTime? lastCheckedAt;

  const AppConfigState({
    required this.status,
    required this.config,
    this.lastCheckedAt,
  });

  factory AppConfigState.initial() => const AppConfigState(
        status: AppGateStatus.loading,
        config: AppConfig.fallback,
      );

  @override
  List<Object?> get props => [status, config, lastCheckedAt];
}

/// Checks `GET /v1/app/config` on startup and app resume (throttled every 5 min).
///
/// Fails open with cached/default config on transient network errors so offline
/// users are not bricked, while blocking cleanly on maintenance or force update.
class AppConfigCubit extends Cubit<AppConfigState> {
  static const Duration _resumeThrottle = Duration(minutes: 5);

  final AppConfigRepository _repository;
  final String Function() _appVersionProvider;
  final DateTime Function() _nowProvider;
  bool _isChecking = false;

  AppConfigCubit({
    required AppConfigRepository repository,
    required String Function() appVersionProvider,
    DateTime Function()? nowProvider,
  })  : _repository = repository,
        _appVersionProvider = appVersionProvider,
        _nowProvider = nowProvider ?? DateTime.now,
        super(AppConfigState.initial());

  Future<void> check({bool force = false}) async {
    if (_isChecking) return;
    final now = _nowProvider();
    final last = state.lastCheckedAt;
    if (!force &&
        last != null &&
        now.difference(last) < _resumeThrottle &&
        state.status == AppGateStatus.ready) {
      return;
    }

    _isChecking = true;
    try {
      final result = await _repository.fetchConfig(
        appVersion: _appVersionProvider(),
      );

      result.fold(
        (_) {
          // Always fail-open to ready on offline/network errors (never brick
          // offline users with stale cached forceUpdate/maintenanceMode),
          // while preserving cached featureFlags.
          final cached = _repository.getCachedConfig() ?? AppConfig.fallback;
          emit(
            AppConfigState(
              status: AppGateStatus.ready,
              config: AppConfig(
                platform: cached.platform,
                minSupportedVersion: cached.minSupportedVersion,
                latestVersion: cached.latestVersion,
                forceUpdate: false,
                maintenanceMode: false,
                featureFlags: cached.featureFlags,
              ),
              lastCheckedAt: now,
            ),
          );
        },
        (config) {
          emit(
            AppConfigState(
              status: _resolveStatus(config),
              config: config,
              lastCheckedAt: now,
            ),
          );
        },
      );
    } finally {
      _isChecking = false;
    }
  }

  static AppGateStatus _resolveStatus(AppConfig config) {
    if (config.maintenanceMode) return AppGateStatus.maintenance;
    if (config.forceUpdate) return AppGateStatus.forceUpdate;
    return AppGateStatus.ready;
  }
}
