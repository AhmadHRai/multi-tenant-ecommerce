import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/models/money.dart';
import 'package:mtecom_app/features/erp_inventory/data/repositories/erp_inventory_repository.dart';

void main() {
  group('ERP Inventory models', () {
    test('StockLevelItem reads reorderPoint and isLowStock accurately', () {
      final level = StockLevelItem.fromJson({
        'id': 'sl1',
        'variantId': 'v1',
        'warehouseId': 'w1',
        'onHand': 8,
        'reserved': 5,
        'reorderPoint': 4,
        'warehouse': {'name': 'Main Hub'},
        'variant': {
          'sku': 'MUG-01',
          'product': {'title': 'Nordic Mug'},
        },
      });

      expect(level.available, 3);
      expect(level.reorderPoint, 4);
      expect(level.isLowStock, isTrue);
      expect(level.warehouseName, 'Main Hub');
      expect(level.sku, 'MUG-01');

      final explicitFlag = StockLevelItem.fromJson({
        'id': 'sl2',
        'variantId': 'v2',
        'warehouseId': 'w1',
        'onHand': 10,
        'reserved': 0,
        'reorderPoint': 2,
        'isLowStock': true,
      });
      expect(explicitFlag.isLowStock, isTrue);
    });

    test('StockMovementItem reads changeOnHand with fallback to delta', () {
      final fromChangeOnHand = StockMovementItem.fromJson({
        'id': 'm1',
        'changeOnHand': -3,
        'reason': 'damaged',
        'warehouse': {'name': 'Main Hub'},
        'variant': {'sku': 'MUG-01'},
        'createdAt': '2026-01-10T12:00:00.000Z',
      });
      expect(fromChangeOnHand.delta, -3);
      expect(fromChangeOnHand.reason, 'damaged');

      final fromDelta = StockMovementItem.fromJson({
        'id': 'm2',
        'delta': 12,
        'reason': 'correction',
        'createdAt': '2026-01-11T12:00:00.000Z',
      });
      expect(fromDelta.delta, 12);
    });

    test('PurchaseOrderItem parses poNumber and _count.items accurately', () {
      final po = PurchaseOrderItem.fromJson({
        'id': 'po1',
        'poNumber': 'PO-2026-0042',
        'status': 'partially_received',
        'supplier': {'name': 'Acme Goods'},
        'warehouse': {'name': 'East Hub'},
        'totalCost': 540.5,
        '_count': {'items': 7},
        'createdAt': '2026-01-12T08:00:00.000Z',
      });

      expect(po.poNumber, 'PO-2026-0042');
      expect(po.status, 'partially_received');
      expect(po.itemCount, 7);
      expect(po.totalCost, const Money.fromCents(54050));
      expect(po.supplierName, 'Acme Goods');
      expect(po.warehouseName, 'East Hub');
    });

    test('SupplierItem parses contactName, address, leadTimeDays, paymentTerms, isActive', () {
      final supplier = SupplierItem.fromJson({
        'id': 'sup1',
        'name': 'Nordic Roasters',
        'contactName': 'Ava Lind',
        'email': 'ava@nordic.example',
        'phone': '+1-555-0100',
        'address': '100 Harbor Way',
        'leadTimeDays': 5,
        'paymentTerms': 'Net 30',
        'isActive': true,
      });

      expect(supplier.contactName, 'Ava Lind');
      expect(supplier.address, '100 Harbor Way');
      expect(supplier.leadTimeDays, 5);
      expect(supplier.paymentTerms, 'Net 30');
      expect(supplier.isActive, isTrue);
    });
  });
}
