import 'package:equatable/equatable.dart';
import '../../../../core/parsing/json_reader.dart';

class AppFeatureFlags extends Equatable {
  final bool pushNotifications;
  final bool guestCart;
  final bool orderCancellation;
  final bool mockPaymentsEnabled;

  const AppFeatureFlags({
    this.pushNotifications = true,
    this.guestCart = true,
    this.orderCancellation = true,
    this.mockPaymentsEnabled = false,
  });

  factory AppFeatureFlags.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const AppFeatureFlags();
    final r = JsonReader(json, 'AppFeatureFlags');
    return AppFeatureFlags(
      pushNotifications: r.optBool('pushNotifications') ?? true,
      guestCart: r.optBool('guestCart') ?? true,
      orderCancellation: r.optBool('orderCancellation') ?? true,
      mockPaymentsEnabled: r.optBool('mockPaymentsEnabled') ?? false,
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'pushNotifications': pushNotifications,
        'guestCart': guestCart,
        'orderCancellation': orderCancellation,
        'mockPaymentsEnabled': mockPaymentsEnabled,
      };

  @override
  List<Object?> get props => [
        pushNotifications,
        guestCart,
        orderCancellation,
        mockPaymentsEnabled,
      ];
}

class AppConfig extends Equatable {
  final String platform;
  final String minSupportedVersion;
  final String latestVersion;
  final bool forceUpdate;
  final bool maintenanceMode;
  final String? maintenanceMessage;
  final AppFeatureFlags featureFlags;

  const AppConfig({
    required this.platform,
    required this.minSupportedVersion,
    required this.latestVersion,
    required this.forceUpdate,
    required this.maintenanceMode,
    this.maintenanceMessage,
    this.featureFlags = const AppFeatureFlags(),
  });

  static const AppConfig fallback = AppConfig(
    platform: 'ios',
    minSupportedVersion: '1.0.0',
    latestVersion: '1.0.0',
    forceUpdate: false,
    maintenanceMode: false,
  );

  factory AppConfig.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'AppConfig');
    return AppConfig(
      platform: r.reqString('platform'),
      minSupportedVersion: r.reqString('minSupportedVersion'),
      latestVersion: r.reqString('latestVersion'),
      forceUpdate: r.reqBool('forceUpdate'),
      maintenanceMode: r.reqBool('maintenanceMode'),
      maintenanceMessage: r.optString('maintenanceMessage'),
      featureFlags: AppFeatureFlags.fromJson(r.optMap('featureFlags')),
    );
  }

  Map<String, dynamic> toJson() => <String, dynamic>{
        'platform': platform,
        'minSupportedVersion': minSupportedVersion,
        'latestVersion': latestVersion,
        'forceUpdate': forceUpdate,
        'maintenanceMode': maintenanceMode,
        'maintenanceMessage': maintenanceMessage,
        'featureFlags': featureFlags.toJson(),
      };

  bool get isBlocked => maintenanceMode || forceUpdate;

  @override
  List<Object?> get props => [
        platform,
        minSupportedVersion,
        latestVersion,
        forceUpdate,
        maintenanceMode,
        maintenanceMessage,
        featureFlags,
      ];
}
