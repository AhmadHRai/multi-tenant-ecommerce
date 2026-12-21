import 'package:equatable/equatable.dart';
import '../../../../core/models/money.dart';
import '../../../../core/parsing/json_reader.dart';

class StockLevelItem extends Equatable {
  final String id;
  final String variantId;
  final String warehouseId;
  final String warehouseName;
  final String sku;
  final String productTitle;
  final int onHand;
  final int reserved;
  final int reorderPoint;
  final bool isLowStock;

  const StockLevelItem({
    required this.id,
    required this.variantId,
    required this.warehouseId,
    required this.warehouseName,
    required this.sku,
    required this.productTitle,
    required this.onHand,
    required this.reserved,
    required this.reorderPoint,
    required this.isLowStock,
  });

  int get available => onHand - reserved;
  int get lowStockThreshold => reorderPoint;

  factory StockLevelItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'StockLevelItem');
    final variantMap = r.optMap('variant');
    final vr = variantMap != null
        ? JsonReader(variantMap, 'StockLevelItem.variant')
        : null;
    final productMap = vr?.optMap('product');
    final pr = productMap != null
        ? JsonReader(productMap, 'StockLevelItem.variant.product')
        : null;
    final warehouseMap = r.optMap('warehouse');
    final wr = warehouseMap != null
        ? JsonReader(warehouseMap, 'StockLevelItem.warehouse')
        : null;
    final onHand = r.reqInt('onHand');
    final reserved = r.reqInt('reserved');
    final available = r.optInt('available') ?? (onHand - reserved);
    final reorderPoint =
        r.optInt('reorderPoint', aliases: const ['lowStockThreshold']) ?? 0;
    final isLowStock = r.optBool('isLowStock') ?? (available <= reorderPoint);
    return StockLevelItem(
      id: r.reqString('id'),
      variantId: r.reqString('variantId'),
      warehouseId: r.reqString('warehouseId'),
      warehouseName: wr?.optString('name') ?? '',
      sku: vr?.optString('sku') ?? '',
      productTitle: pr?.optString('title') ?? 'Item',
      onHand: onHand,
      reserved: reserved,
      reorderPoint: reorderPoint,
      isLowStock: isLowStock,
    );
  }

  @override
  List<Object?> get props => [
        id,
        variantId,
        warehouseId,
        warehouseName,
        sku,
        productTitle,
        onHand,
        reserved,
        reorderPoint,
        isLowStock,
      ];
}

class StockMovementItem extends Equatable {
  final String id;
  final String sku;
  final String warehouseName;
  final int delta;
  final String reason;
  final String? note;
  final DateTime createdAt;

  const StockMovementItem({
    required this.id,
    required this.sku,
    required this.warehouseName,
    required this.delta,
    required this.reason,
    this.note,
    required this.createdAt,
  });

  factory StockMovementItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'StockMovementItem');
    final variantMap = r.optMap('variant');
    final warehouseMap = r.optMap('warehouse');
    return StockMovementItem(
      id: r.reqString('id'),
      sku: variantMap != null
          ? (JsonReader(variantMap, 'StockMovementItem.variant').optString('sku') ??
              '')
          : '',
      warehouseName: warehouseMap != null
          ? (JsonReader(warehouseMap, 'StockMovementItem.warehouse')
                  .optString('name') ??
              '')
          : '',
      delta: r.reqInt('changeOnHand', aliases: const ['delta', 'change']),
      reason: r.reqString('reason'),
      note: r.optString('note'),
      createdAt: r.reqDateTime('createdAt'),
    );
  }

  @override
  List<Object?> get props => [
        id,
        sku,
        warehouseName,
        delta,
        reason,
        note,
        createdAt,
      ];
}

class WarehouseItem extends Equatable {
  final String id;
  final String name;
  final String code;
  final bool isDefault;
  final bool isActive;

  const WarehouseItem({
    required this.id,
    required this.name,
    required this.code,
    required this.isDefault,
    required this.isActive,
  });

  factory WarehouseItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'WarehouseItem');
    return WarehouseItem(
      id: r.reqString('id'),
      name: r.reqString('name'),
      code: r.reqString('code'),
      isDefault: r.optBool('isDefault') ?? false,
      isActive: r.optBool('isActive') ?? true,
    );
  }

  @override
  List<Object?> get props => [id, name, code, isDefault, isActive];
}

class SupplierItem extends Equatable {
  final String id;
  final String name;
  final String? contactName;
  final String? email;
  final String? phone;
  final String? address;
  final int? leadTimeDays;
  final String? paymentTerms;
  final bool isActive;

  const SupplierItem({
    required this.id,
    required this.name,
    this.contactName,
    this.email,
    this.phone,
    this.address,
    this.leadTimeDays,
    this.paymentTerms,
    this.isActive = true,
  });

  factory SupplierItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'SupplierItem');
    return SupplierItem(
      id: r.reqString('id'),
      name: r.reqString('name'),
      contactName: r.optString('contactName'),
      email: r.optString('email'),
      phone: r.optString('phone'),
      address: r.optString('address'),
      leadTimeDays: r.optInt('leadTimeDays'),
      paymentTerms: r.optString('paymentTerms'),
      isActive: r.optBool('isActive') ?? true,
    );
  }

  @override
  List<Object?> get props => [
        id,
        name,
        contactName,
        email,
        phone,
        address,
        leadTimeDays,
        paymentTerms,
        isActive,
      ];
}

class PurchaseOrderItem extends Equatable {
  final String id;
  final String? poNumber;
  final String status;
  final String supplierName;
  final String warehouseName;
  final Money totalCost;
  final int itemCount;
  final List<Map<String, dynamic>> rawItems;
  final DateTime createdAt;

  const PurchaseOrderItem({
    required this.id,
    this.poNumber,
    required this.status,
    required this.supplierName,
    required this.warehouseName,
    required this.totalCost,
    required this.itemCount,
    this.rawItems = const [],
    required this.createdAt,
  });

  factory PurchaseOrderItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'PurchaseOrderItem');
    final supplierMap = r.optMap('supplier');
    final warehouseMap = r.optMap('warehouse');
    final items = r.optList<Map<String, dynamic>>('items', (m) => m) ??
        const <Map<String, dynamic>>[];
    final countMap = r.optMap('_count');
    final itemCount = countMap != null
        ? (JsonReader(countMap, 'PurchaseOrderItem._count').optInt('items') ??
            items.length)
        : items.length;
    return PurchaseOrderItem(
      id: r.reqString('id'),
      poNumber: r.optString('poNumber'),
      status: r.reqString('status'),
      supplierName: supplierMap != null
          ? (JsonReader(supplierMap, 'PurchaseOrderItem.supplier')
                  .optString('name') ??
              'Supplier')
          : 'Supplier',
      warehouseName: warehouseMap != null
          ? (JsonReader(warehouseMap, 'PurchaseOrderItem.warehouse')
                  .optString('name') ??
              '')
          : '',
      totalCost: r.reqMoney('totalCost'),
      itemCount: itemCount,
      rawItems: items,
      createdAt: r.reqDateTime('createdAt'),
    );
  }

  @override
  List<Object?> get props => [
        id,
        poNumber,
        status,
        supplierName,
        warehouseName,
        totalCost,
        itemCount,
        rawItems,
        createdAt,
      ];
}

class StockTransferItem extends Equatable {
  final String id;
  final String status;
  final String fromWarehouseName;
  final String toWarehouseName;
  final int itemCount;
  final DateTime createdAt;

  const StockTransferItem({
    required this.id,
    required this.status,
    required this.fromWarehouseName,
    required this.toWarehouseName,
    required this.itemCount,
    required this.createdAt,
  });

  factory StockTransferItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'StockTransferItem');
    final fromMap = r.optMap('fromWarehouse');
    final toMap = r.optMap('toWarehouse');
    final items = r.optList<Map<String, dynamic>>('items', (m) => m) ??
        const <Map<String, dynamic>>[];
    return StockTransferItem(
      id: r.reqString('id'),
      status: r.reqString('status'),
      fromWarehouseName: fromMap != null
          ? (JsonReader(fromMap, 'StockTransferItem.fromWarehouse')
                  .optString('name') ??
              '')
          : '',
      toWarehouseName: toMap != null
          ? (JsonReader(toMap, 'StockTransferItem.toWarehouse')
                  .optString('name') ??
              '')
          : '',
      itemCount: items.length,
      createdAt: r.reqDateTime('createdAt'),
    );
  }

  @override
  List<Object?> get props => [
        id,
        status,
        fromWarehouseName,
        toWarehouseName,
        itemCount,
        createdAt,
      ];
}
