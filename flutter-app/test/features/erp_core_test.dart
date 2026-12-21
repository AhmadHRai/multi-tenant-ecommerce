import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/constants/vendor_permissions.dart';
import 'package:mtecom_app/core/error/exceptions.dart';
import 'package:mtecom_app/core/models/money.dart';
import 'package:mtecom_app/features/erp_overview/data/repositories/erp_analytics_repository.dart';

void main() {
  group('Merchant ERP RBAC & Analytics contracts', () {
    test('VendorPermissions exposes canonical keys and evaluates accurately', () {
      expect(VendorPermissions.catalogRead, 'catalog:read');
      expect(VendorPermissions.catalogWrite, 'catalog:write');
      expect(VendorPermissions.inventoryRead, 'inventory:read');
      expect(VendorPermissions.inventoryWrite, 'inventory:write');
      expect(VendorPermissions.warehousesWrite, 'warehouses:write');
      expect(VendorPermissions.suppliersWrite, 'suppliers:write');
      expect(VendorPermissions.purchaseOrdersWrite, 'purchase_orders:write');
      expect(VendorPermissions.transfersWrite, 'transfers:write');
      expect(VendorPermissions.ordersRead, 'orders:read');
      expect(VendorPermissions.ordersFulfill, 'orders:fulfill');
      expect(VendorPermissions.ordersRefund, 'orders:refund');
      expect(VendorPermissions.shipmentsWrite, 'shipments:write');
      expect(VendorPermissions.returnsManage, 'returns:manage');
      expect(VendorPermissions.analyticsRead, 'analytics:read');

      expect(
        VendorPermissions.hasPermission(['*'], VendorPermissions.ordersFulfill),
        isTrue,
      );
      expect(
        VendorPermissions.hasPermission(
          [VendorPermissions.ordersRead],
          VendorPermissions.ordersFulfill,
        ),
        isFalse,
      );
      expect(
        VendorPermissions.hasAnyPermission(
          [VendorPermissions.inventoryRead],
          [VendorPermissions.inventoryWrite, VendorPermissions.inventoryRead],
        ),
        isTrue,
      );
    });

    test('parses ErpAnalyticsOverview KPIs cleanly', () {
      final overview = ErpAnalyticsOverview.fromJson({
        'gmv': 1250.5,
        'netRevenue': 1100.0,
        'cogs': 450.25,
        'grossProfit': 649.75,
        'grossMarginPct': 59.07,
        'orderCount': 14,
        'aov': 89.32,
        'lowStockCount': 3,
        'inventoryValuation': 9800.0,
        'ordersByStatus': {'confirmed': 4, 'delivered': 10},
      });
      expect(overview.gmv, const Money.fromCents(125050));
      expect(overview.grossProfit, const Money.fromCents(64975));
      expect(overview.lowStockCount, 3);
      expect(overview.ordersByStatus['delivered'], 10);
    });

    test('ReorderQueueItem reads reorderPoint with fallback to lowStockThreshold', () {
      final fromReorderPoint = ReorderQueueItem.fromJson({
        'variantId': 'v1',
        'onHand': 5,
        'reserved': 2,
        'reorderPoint': 10,
        'warehouse': {'name': 'West Hub'},
        'variant': {
          'sku': 'TEE-BLK-M',
          'product': {'title': 'Classic Tee'},
        },
      });
      expect(fromReorderPoint.available, 3);
      expect(fromReorderPoint.lowStockThreshold, 10);
      expect(fromReorderPoint.sku, 'TEE-BLK-M');
      expect(fromReorderPoint.productTitle, 'Classic Tee');
      expect(fromReorderPoint.warehouseName, 'West Hub');

      final fromFallback = ReorderQueueItem.fromJson({
        'variantId': 'v2',
        'available': 1,
        'lowStockThreshold': 4,
      });
      expect(fromFallback.lowStockThreshold, 4);

      final defaultZero = ReorderQueueItem.fromJson({
        'variantId': 'v3',
        'available': 0,
      });
      expect(defaultZero.lowStockThreshold, 0);

      expect(
        () => ReorderQueueItem.fromJson({'variantId': 'v4'}),
        throwsA(isA<JsonParseException>()),
      );
    });
  });
}
