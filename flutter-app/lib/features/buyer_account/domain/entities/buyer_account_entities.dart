import 'package:equatable/equatable.dart';
import '../../../../core/parsing/json_reader.dart';

class NotificationItem extends Equatable {
  final String id;
  final String title;
  final String message;
  final bool isRead;
  final DateTime createdAt;

  const NotificationItem({
    required this.id,
    required this.title,
    required this.message,
    required this.isRead,
    required this.createdAt,
  });

  NotificationItem copyWith({bool? isRead}) {
    return NotificationItem(
      id: id,
      title: title,
      message: message,
      isRead: isRead ?? this.isRead,
      createdAt: createdAt,
    );
  }

  static String _formatNotificationType(String? rawType) {
    final cleaned = rawType?.trim() ?? '';
    if (cleaned.isEmpty) return 'Notification';
    return cleaned
        .split('_')
        .where((part) => part.isNotEmpty)
        .map((part) => part[0].toUpperCase() + part.substring(1).toLowerCase())
        .join(' ');
  }

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'NotificationItem');
    final explicitTitle = (r.optString('title') ?? '').trim();
    final title = explicitTitle.isNotEmpty
        ? explicitTitle
        : _formatNotificationType(r.optString('type'));
    final isRead = json.containsKey('readAt')
        ? r.optDateTime('readAt') != null
        : (r.optBool('isRead') ?? false);
    return NotificationItem(
      id: r.reqString('id'),
      title: title,
      message: r.reqString('message'),
      isRead: isRead,
      createdAt: r.reqDateTime('createdAt'),
    );
  }

  @override
  List<Object?> get props => [id, title, message, isRead, createdAt];
}

class ActiveSessionItem extends Equatable {
  final String id;
  final String? deviceName;
  final String? platform;
  final String? appVersion;
  final String? ipAddress;
  final DateTime createdAt;

  const ActiveSessionItem({
    required this.id,
    this.deviceName,
    this.platform,
    this.appVersion,
    this.ipAddress,
    required this.createdAt,
  });

  factory ActiveSessionItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ActiveSessionItem');
    return ActiveSessionItem(
      id: r.reqString('id'),
      deviceName: r.optString('deviceName'),
      platform: r.optString('platform'),
      appVersion: r.optString('appVersion'),
      ipAddress: r.optString('ipAddress'),
      createdAt: r.reqDateTime('createdAt'),
    );
  }

  @override
  List<Object?> get props => [
        id,
        deviceName,
        platform,
        appVersion,
        ipAddress,
        createdAt,
      ];
}
