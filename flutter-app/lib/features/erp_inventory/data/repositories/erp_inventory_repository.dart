import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/models/paginated_response.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../domain/entities/erp_inventory_entities.dart';

export '../../domain/entities/erp_inventory_entities.dart';

class ErpInventoryRepository {
  final Dio _dio;

  const ErpInventoryRepository(this._dio);

  Future<Either<Failure, PaginatedResponse<StockLevelItem>>> fetchStockLevels(
    String vendorId, {
    bool lowStockOnly = false,
    String? warehouseId,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorInventoryLevels(vendorId),
        queryParameters: <String, dynamic>{
          'page': 1,
          'limit': 50,
          if (lowStockOnly) 'lowStockOnly': true,
          if (warehouseId != null && warehouseId.isNotEmpty)
            'warehouseId': warehouseId,
        },
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpInventoryRepository.fetchStockLevels',
        ),
        StockLevelItem.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> adjustStock({
    required String vendorId,
    required String variantId,
    required String warehouseId,
    required String idempotencyKey,
    int? delta,
    int? cycleCountTarget,
    String reason = 'correction',
    String? note,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorInventoryAdjust(vendorId),
        data: <String, dynamic>{
          'variantId': variantId,
          'warehouseId': warehouseId,
          if (delta != null) 'delta': delta,
          if (cycleCountTarget != null) 'cycleCountTarget': cycleCountTarget,
          'reason': reason,
          if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
        },
        options: Options(headers: {'Idempotency-Key': idempotencyKey}),
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<StockMovementItem>>> fetchMovements(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorInventoryMovements(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpInventoryRepository.fetchMovements',
        ),
        StockMovementItem.fromJson,
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<WarehouseItem>>> fetchWarehouses(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorWarehouses(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpInventoryRepository.fetchWarehouses',
        ),
        WarehouseItem.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> createWarehouse(
    String vendorId, {
    required String name,
    required String code,
    bool isDefault = false,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorWarehouses(vendorId),
        data: {'name': name.trim(), 'code': code.trim(), 'isDefault': isDefault},
      );
    });
  }

  Future<Either<Failure, void>> setDefaultWarehouse(
    String vendorId,
    String warehouseId,
  ) {
    return guardRepositoryCall(() async {
      await _dio.patch<void>(
        ApiEndpoints.vendorWarehouseById(vendorId, warehouseId),
        data: const {'isDefault': true},
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<SupplierItem>>> fetchSuppliers(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorSuppliers(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpInventoryRepository.fetchSuppliers',
        ),
        SupplierItem.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> createSupplier(
    String vendorId, {
    required String name,
    String? email,
    String? phone,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorSuppliers(vendorId),
        data: <String, dynamic>{
          'name': name.trim(),
          if (email != null && email.trim().isNotEmpty) 'email': email.trim(),
          if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
        },
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<PurchaseOrderItem>>>
      fetchPurchaseOrders(String vendorId) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorPurchaseOrders(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpInventoryRepository.fetchPurchaseOrders',
        ),
        PurchaseOrderItem.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> markPoOrdered(String vendorId, String poId) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorPurchaseOrderMarkOrdered(vendorId, poId),
      );
    });
  }

  Future<Either<Failure, void>> receivePoGoods({
    required String vendorId,
    required String poId,
    required List<Map<String, dynamic>> items,
    required String idempotencyKey,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorPurchaseOrderReceive(vendorId, poId),
        data: items.isEmpty ? const <String, dynamic>{} : {'items': items},
        options: Options(headers: {'Idempotency-Key': idempotencyKey}),
      );
    });
  }

  Future<Either<Failure, void>> cancelPo(String vendorId, String poId) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorPurchaseOrderCancel(vendorId, poId),
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<StockTransferItem>>> fetchTransfers(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorTransfers(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpInventoryRepository.fetchTransfers',
        ),
        StockTransferItem.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> dispatchTransfer({
    required String vendorId,
    required String transferId,
    required String idempotencyKey,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorTransferDispatch(vendorId, transferId),
        options: Options(headers: {'Idempotency-Key': idempotencyKey}),
      );
    });
  }

  Future<Either<Failure, void>> completeTransfer({
    required String vendorId,
    required String transferId,
    required String idempotencyKey,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorTransferComplete(vendorId, transferId),
        options: Options(headers: {'Idempotency-Key': idempotencyKey}),
      );
    });
  }

  Future<Either<Failure, void>> cancelTransfer(
    String vendorId,
    String transferId,
  ) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorTransferCancel(vendorId, transferId),
      );
    });
  }
}
