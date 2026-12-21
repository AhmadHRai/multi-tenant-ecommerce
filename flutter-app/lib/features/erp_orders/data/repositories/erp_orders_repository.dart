import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/models/paginated_response.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';

class ErpOrderDetail {
  final BuyerOrder order;
  final List<ShipmentTracking> shipments;

  const ErpOrderDetail({
    required this.order,
    this.shipments = const [],
  });
}

class ErpOrdersRepository {
  final Dio _dio;

  const ErpOrdersRepository(this._dio);

  Future<Either<Failure, PaginatedResponse<BuyerOrder>>> fetchVendorOrders(
    String vendorId, {
    String? status,
    int page = 1,
    int limit = 20,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorOrders(vendorId),
        queryParameters: <String, dynamic>{
          'page': page,
          'limit': limit,
          if (status != null && status.isNotEmpty) 'status': status,
        },
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpOrdersRepository.fetchVendorOrders',
        ),
        BuyerOrder.fromJson,
      );
    });
  }

  Future<Either<Failure, ErpOrderDetail>> fetchOrderDetail(
    String vendorId,
    String orderId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorOrderById(vendorId, orderId),
      );
      final data = JsonReader.requireMap(
        res.data,
        context: 'ErpOrdersRepository.fetchOrderDetail',
      );
      final r = JsonReader(data, 'ErpOrderDetail');
      final shipments =
          r.optList<ShipmentTracking>('shipments', ShipmentTracking.fromJson) ??
              const <ShipmentTracking>[];
      return ErpOrderDetail(
        order: BuyerOrder.fromJson(data),
        shipments: shipments,
      );
    });
  }

  Future<Either<Failure, void>> updateOrderStatus({
    required String vendorId,
    required String orderId,
    required String status,
    bool? restock,
  }) {
    return guardRepositoryCall(() async {
      await _dio.patch<void>(
        ApiEndpoints.vendorOrderStatus(vendorId, orderId),
        data: <String, dynamic>{
          'status': status,
          if (restock != null) 'restock': restock,
        },
      );
    });
  }

  Future<Either<Failure, void>> createShipment({
    required String vendorId,
    required String orderId,
    required String carrier,
    required String trackingNumber,
    required String idempotencyKey,
    String? trackingUrl,
    String? notes,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorOrderShipments(vendorId, orderId),
        data: <String, dynamic>{
          'carrier': carrier.trim(),
          'trackingNumber': trackingNumber.trim(),
          if (trackingUrl != null && trackingUrl.trim().isNotEmpty)
            'trackingUrl': trackingUrl.trim(),
          if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
        },
        options: Options(headers: {'Idempotency-Key': idempotencyKey}),
      );
    });
  }

  Future<Either<Failure, void>> addShipmentEvent({
    required String vendorId,
    required String orderId,
    required String shipmentId,
    required String status,
    required String title,
    String? description,
    String? location,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorOrderShipmentEvents(vendorId, orderId, shipmentId),
        data: <String, dynamic>{
          'status': status.trim(),
          'title': title.trim(),
          if (description != null && description.trim().isNotEmpty)
            'description': description.trim(),
          if (location != null && location.trim().isNotEmpty)
            'location': location.trim(),
        },
      );
    });
  }

  Future<Either<Failure, void>> manageReturn({
    required String vendorId,
    required String orderId,
    required bool approve,
    bool restock = true,
  }) {
    return guardRepositoryCall(() async {
      await _dio.patch<void>(
        ApiEndpoints.vendorOrderStatus(vendorId, orderId),
        data: <String, dynamic>{
          'status': approve ? 'return_approved' : 'return_rejected',
          'restock': approve && restock,
        },
      );
    });
  }
}
