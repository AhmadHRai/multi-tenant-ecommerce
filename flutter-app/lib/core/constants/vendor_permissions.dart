/// Canonical 23 vendor RBAC permission keys matching `nestjs-api/src/common/constants/vendor-permissions.ts` 1:1.
class VendorPermissions {
  VendorPermissions._();

  static const String wildcard = '*';

  static const String catalogRead = 'catalog:read';
  static const String catalogWrite = 'catalog:write';

  static const String inventoryRead = 'inventory:read';
  static const String inventoryWrite = 'inventory:write';
  static const String warehousesWrite = 'warehouses:write';
  static const String suppliersWrite = 'suppliers:write';
  static const String purchaseOrdersWrite = 'purchase_orders:write';
  static const String transfersWrite = 'transfers:write';

  static const String ordersRead = 'orders:read';
  static const String ordersFulfill = 'orders:fulfill';
  static const String ordersRefund = 'orders:refund';
  static const String shipmentsWrite = 'shipments:write';
  static const String returnsManage = 'returns:manage';

  static const String couponsRead = 'coupons:read';
  static const String couponsWrite = 'coupons:write';
  static const String storefrontWrite = 'storefront:write';
  static const String analyticsRead = 'analytics:read';
  static const String customersRead = 'customers:read';
  static const String reviewsModerate = 'reviews:moderate';
  static const String teamRead = 'team:read';
  static const String teamManage = 'team:manage';
  static const String auditRead = 'audit:read';
  static const String settingsWrite = 'settings:write';

  static const List<String> all = <String>[
    catalogRead,
    catalogWrite,
    inventoryRead,
    inventoryWrite,
    warehousesWrite,
    suppliersWrite,
    purchaseOrdersWrite,
    transfersWrite,
    ordersRead,
    ordersFulfill,
    ordersRefund,
    shipmentsWrite,
    returnsManage,
    couponsRead,
    couponsWrite,
    storefrontWrite,
    analyticsRead,
    customersRead,
    reviewsModerate,
    teamRead,
    teamManage,
    auditRead,
    settingsWrite,
  ];

  static bool hasPermission(List<String> granted, String required) {
    return granted.contains(wildcard) || granted.contains(required);
  }

  static bool hasAnyPermission(List<String> granted, List<String> requiredAny) {
    if (granted.contains(wildcard)) return true;
    for (final perm in requiredAny) {
      if (granted.contains(perm)) return true;
    }
    return false;
  }
}
