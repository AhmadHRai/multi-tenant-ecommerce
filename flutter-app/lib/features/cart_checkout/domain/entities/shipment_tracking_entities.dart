import 'package:equatable/equatable.dart';
import '../../../../core/parsing/json_reader.dart';

class ShipmentEventItem extends Equatable {
  final String id;
  final String status;
  final String title;
  final String? description;
  final String? location;
  final DateTime occurredAt;

  const ShipmentEventItem({
    required this.id,
    required this.status,
    required this.title,
    this.description,
    this.location,
    required this.occurredAt,
  });

  factory ShipmentEventItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ShipmentEventItem');
    return ShipmentEventItem(
      id: r.reqString('id'),
      status: r.reqString('status'),
      title: r.reqString('title'),
      description: r.optString('description'),
      location: r.optString('location'),
      occurredAt: r.reqDateTime('occurredAt'),
    );
  }

  @override
  List<Object?> get props => [id, status, title, description, location, occurredAt];
}

class ShipmentTracking extends Equatable {
  final String id;
  final String carrier;
  final String trackingNumber;
  final String? trackingUrl;
  final List<ShipmentEventItem> events;

  const ShipmentTracking({
    required this.id,
    required this.carrier,
    required this.trackingNumber,
    this.trackingUrl,
    this.events = const [],
  });

  factory ShipmentTracking.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ShipmentTracking');
    return ShipmentTracking(
      id: r.reqString('id'),
      carrier: r.reqString('carrier'),
      trackingNumber: r.reqString('trackingNumber'),
      trackingUrl: r.optString('trackingUrl'),
      events: r.optList<ShipmentEventItem>('events', ShipmentEventItem.fromJson) ??
          const [],
    );
  }

  @override
  List<Object?> get props => [id, carrier, trackingNumber, trackingUrl, events];
}

class OrderStatusHistoryEntry extends Equatable {
  final String status;
  final String? note;
  final DateTime createdAt;

  const OrderStatusHistoryEntry({
    required this.status,
    this.note,
    required this.createdAt,
  });

  factory OrderStatusHistoryEntry.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'OrderStatusHistoryEntry');
    return OrderStatusHistoryEntry(
      status: r.reqString('status'),
      note: r.optString('note'),
      createdAt: r.reqDateTime('changedAt', aliases: const ['createdAt']),
    );
  }

  @override
  List<Object?> get props => [status, note, createdAt];
}

class OrderTrackingInfo extends Equatable {
  final String orderId;
  final String status;
  final List<OrderStatusHistoryEntry> statusHistory;
  final List<ShipmentTracking> shipments;

  const OrderTrackingInfo({
    required this.orderId,
    required this.status,
    this.statusHistory = const [],
    this.shipments = const [],
  });

  factory OrderTrackingInfo.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'OrderTrackingInfo');
    return OrderTrackingInfo(
      orderId: r.reqString('orderId', aliases: const ['id']),
      status: r.reqString('status'),
      statusHistory: r.optList<OrderStatusHistoryEntry>(
            'statusHistory',
            OrderStatusHistoryEntry.fromJson,
          ) ??
          const [],
      shipments:
          r.optList<ShipmentTracking>('shipments', ShipmentTracking.fromJson) ??
              const [],
    );
  }

  @override
  List<Object?> get props => [orderId, status, statusHistory, shipments];
}
