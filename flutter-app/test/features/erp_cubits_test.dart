import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:mocktail/mocktail.dart';
import 'package:mtecom_app/core/error/failures.dart';
import 'package:mtecom_app/core/models/money.dart';
import 'package:mtecom_app/core/models/paginated_response.dart';
import 'package:mtecom_app/core/models/pagination_meta.dart';
import 'package:mtecom_app/features/cart_checkout/domain/entities/cart_entities.dart';
import 'package:mtecom_app/features/erp_catalog/data/repositories/erp_catalog_repository.dart';
import 'package:mtecom_app/features/erp_catalog/presentation/cubit/erp_products_cubit.dart';
import 'package:mtecom_app/features/erp_inventory/data/repositories/erp_inventory_repository.dart';
import 'package:mtecom_app/features/erp_inventory/presentation/cubit/erp_inventory_cubit.dart';
import 'package:mtecom_app/features/erp_inventory/presentation/cubit/erp_supply_chain_cubits.dart';
import 'package:mtecom_app/features/erp_orders/data/repositories/erp_orders_repository.dart';
import 'package:mtecom_app/features/erp_orders/presentation/cubit/erp_order_detail_cubit.dart';
import 'package:mtecom_app/features/marketplace/domain/entities/catalog_entities.dart';

class _MockErpOrdersRepo extends Mock implements ErpOrdersRepository {}

class _MockErpInventoryRepo extends Mock implements ErpInventoryRepository {}

class _MockErpCatalogRepo extends Mock implements ErpCatalogRepository {}

void main() {
  group('ErpOrderDetailCubit', () {
    test('reuses shipmentIdempotencyKey across failed retry and rotates on success', () async {
      final repo = _MockErpOrdersRepo();
      final keys = <String>[];
      var attempt = 0;

      when(
        () => repo.createShipment(
          vendorId: any(named: 'vendorId'),
          orderId: any(named: 'orderId'),
          carrier: any(named: 'carrier'),
          trackingNumber: any(named: 'trackingNumber'),
          idempotencyKey: any(named: 'idempotencyKey'),
          trackingUrl: any(named: 'trackingUrl'),
          notes: any(named: 'notes'),
        ),
      ).thenAnswer((inv) async {
        keys.add(inv.namedArguments[#idempotencyKey] as String);
        attempt++;
        if (attempt == 1) {
          return left(const NetworkFailure(message: 'connection lost'));
        }
        return right(null);
      });

      when(() => repo.fetchOrderDetail('v1', 'o1')).thenAnswer(
        (_) async => right(
          ErpOrderDetail(
            order: BuyerOrder(
              id: 'o1',
              status: 'shipped',
              paymentStatus: 'paid',
              subtotal: const Money.fromCents(5000),
              shippingFee: Money.zero,
              discountAmount: Money.zero,
              total: const Money.fromCents(5000),
              createdAt: DateTime.utc(2026, 1, 1),
            ),
          ),
        ),
      );

      final cubit = ErpOrderDetailCubit(repo);
      final key0 = cubit.state.shipmentIdempotencyKey;

      final first = await cubit.createShipment(
        vendorId: 'v1',
        orderId: 'o1',
        carrier: 'UPS',
        trackingNumber: '1Z999',
      );
      expect(first.isLeft(), isTrue);
      expect(cubit.state.shipmentIdempotencyKey, key0);

      final second = await cubit.createShipment(
        vendorId: 'v1',
        orderId: 'o1',
        carrier: 'UPS',
        trackingNumber: '1Z999',
      );
      expect(second.isRight(), isTrue);
      expect(keys, [key0, key0]);
      expect(cubit.state.shipmentIdempotencyKey, isNot(key0));

      await cubit.close();
    });
  });

  group('ErpInventoryCubit', () {
    test('holds stable Idempotency-Key across failed stock adjust retry', () async {
      final repo = _MockErpInventoryRepo();
      final keys = <String>[];
      var attempt = 0;

      when(
        () => repo.adjustStock(
          vendorId: any(named: 'vendorId'),
          variantId: any(named: 'variantId'),
          warehouseId: any(named: 'warehouseId'),
          idempotencyKey: any(named: 'idempotencyKey'),
          delta: any(named: 'delta'),
          cycleCountTarget: any(named: 'cycleCountTarget'),
          reason: any(named: 'reason'),
          note: any(named: 'note'),
        ),
      ).thenAnswer((inv) async {
        keys.add(inv.namedArguments[#idempotencyKey] as String);
        attempt++;
        if (attempt == 1) {
          return left(const NetworkFailure(message: 'timeout'));
        }
        return right(null);
      });

      when(
        () => repo.fetchStockLevels(
          'v1',
          lowStockOnly: any(named: 'lowStockOnly'),
          warehouseId: any(named: 'warehouseId'),
        ),
      ).thenAnswer(
        (_) async => right(
          PaginatedResponse<StockLevelItem>(
            data: const [],
            meta: PaginationMeta.empty(),
          ),
        ),
      );

      final cubit = ErpInventoryCubit(repo);

      await cubit.adjustStock(
        vendorId: 'v1',
        variantId: 'var-1',
        warehouseId: 'wh-1',
        delta: 5,
      );
      await cubit.adjustStock(
        vendorId: 'v1',
        variantId: 'var-1',
        warehouseId: 'wh-1',
        delta: 5,
      );
      await cubit.adjustStock(
        vendorId: 'v1',
        variantId: 'var-1',
        warehouseId: 'wh-1',
        delta: 5,
      );

      expect(keys.length, 3);
      expect(keys[0], keys[1]);
      expect(keys[2], isNot(keys[0]));

      await cubit.close();
    });
  });

  group('ErpTransfersCubit', () {
    test('reuses Idempotency-Key across failed dispatch retry', () async {
      final repo = _MockErpInventoryRepo();
      final keys = <String>[];
      var attempt = 0;

      when(
        () => repo.dispatchTransfer(
          vendorId: any(named: 'vendorId'),
          transferId: any(named: 'transferId'),
          idempotencyKey: any(named: 'idempotencyKey'),
        ),
      ).thenAnswer((inv) async {
        keys.add(inv.namedArguments[#idempotencyKey] as String);
        attempt++;
        return attempt == 1
            ? left(const NetworkFailure(message: 'retry'))
            : right(null);
      });

      when(() => repo.fetchTransfers('v1')).thenAnswer(
        (_) async => right(
          PaginatedResponse<StockTransferItem>(
            data: const [],
            meta: PaginationMeta.empty(),
          ),
        ),
      );

      final cubit = ErpTransfersCubit(repo);
      await cubit.dispatch('v1', 'tr-1');
      await cubit.dispatch('v1', 'tr-1');

      expect(keys.length, 2);
      expect(keys[0], keys[1]);

      await cubit.close();
    });
  });

  group('ErpProductsCubit', () {
    test('filters by status and supports multi-select bulk status update', () async {
      final repo = _MockErpCatalogRepo();
      final products = [
        const ProductItem(
          id: 'p1',
          vendorId: 'v1',
          categoryId: 'c1',
          title: 'Lamp',
          description: 'Desk lamp',
          status: 'draft',
          basePrice: Money.fromCents(3000),
        ),
        const ProductItem(
          id: 'p2',
          vendorId: 'v1',
          categoryId: 'c1',
          title: 'Chair',
          description: 'Office chair',
          status: 'published',
          basePrice: Money.fromCents(12000),
        ),
      ];

      when(() => repo.fetchVendorProducts('v1')).thenAnswer(
        (_) async => right(
          PaginatedResponse<ProductItem>(
            data: products,
            meta: PaginationMeta.empty(),
          ),
        ),
      );
      when(() => repo.updateProduct('v1', 'p1', {'status': 'published'}))
          .thenAnswer((_) async => right(products[0]));

      final cubit = ErpProductsCubit(repo);
      await cubit.load('v1');
      expect(cubit.state.visibleProducts.length, 2);

      cubit.setStatusFilter('draft');
      expect(cubit.state.visibleProducts.length, 1);
      expect(cubit.state.visibleProducts.first.id, 'p1');

      cubit.toggleSelection('p1');
      expect(cubit.state.selectedIds, {'p1'});

      final updatedCount = await cubit.bulkUpdateStatus('v1', 'published');
      expect(updatedCount, 1);
      expect(cubit.state.selectedIds, isEmpty);

      await cubit.close();
    });
  });
}
