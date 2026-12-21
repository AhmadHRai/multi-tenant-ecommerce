import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

Map<String, dynamic> _loadOpenApiSpec() {
  final candidates = <String>[
    '../nestjs-api/contracts/openapi.json',
    'nestjs-api/contracts/openapi.json',
  ];
  for (final path in candidates) {
    final file = File(path);
    if (file.existsSync()) {
      final decoded = jsonDecode(file.readAsStringSync());
      if (decoded is Map<String, dynamic>) {
        return decoded;
      }
    }
  }
  fail(
    'Could not locate nestjs-api/contracts/openapi.json from ${Directory.current.path}',
  );
}

Map<String, dynamic> _asMap(Object? value, String context) {
  expect(value, isA<Map<String, dynamic>>(), reason: '$context must be a JSON object');
  return value! as Map<String, dynamic>;
}

Map<String, dynamic> _resolveSchema(
  Map<String, dynamic> spec,
  Map<String, dynamic> schema, {
  String context = 'schema',
}) {
  final ref = schema[r'$ref'];
  if (ref is String) {
    const prefix = '#/components/schemas/';
    expect(
      ref.startsWith(prefix),
      isTrue,
      reason: '$context: unsupported ref format "$ref"',
    );
    final name = ref.substring(prefix.length);
    final components = _asMap(spec['components'], 'components');
    final schemas = _asMap(components['schemas'], 'components.schemas');
    expect(
      schemas.containsKey(name),
      isTrue,
      reason: '$context: missing component schema "$name"',
    );
    return _asMap(schemas[name], 'components.schemas.$name');
  }
  return schema;
}

Map<String, dynamic> _responseSchema(
  Map<String, dynamic> spec,
  String path,
  String method, {
  List<String> statusCodes = const ['200', '201'],
}) {
  final paths = _asMap(spec['paths'], 'paths');
  expect(paths.containsKey(path), isTrue, reason: 'Missing OpenAPI path "$path"');
  final pathItem = _asMap(paths[path], 'paths.$path');
  expect(
    pathItem.containsKey(method),
    isTrue,
    reason: 'Missing HTTP method "$method" on "$path"',
  );
  final operation = _asMap(pathItem[method], 'paths.$path.$method');
  final responses = _asMap(operation['responses'], 'paths.$path.$method.responses');

  Map<String, dynamic>? responseObj;
  for (final code in statusCodes) {
    if (responses.containsKey(code)) {
      responseObj = _asMap(responses[code], 'paths.$path.$method.responses.$code');
      break;
    }
  }
  expect(
    responseObj,
    isNotNull,
    reason: 'Missing $statusCodes response for $method $path',
  );
  final content = _asMap(responseObj!['content'], '$method $path response.content');
  final jsonContent =
      _asMap(content['application/json'], '$method $path application/json');
  return _asMap(jsonContent['schema'], '$method $path application/json.schema');
}

void _expectProperties(
  Map<String, dynamic> spec,
  Map<String, dynamic> schema,
  List<String> expectedProps, {
  required String context,
}) {
  final resolved = _resolveSchema(spec, schema, context: context);
  final properties = _asMap(resolved['properties'], '$context.properties');
  for (final prop in expectedProps) {
    expect(
      properties.containsKey(prop),
      isTrue,
      reason: '$context is missing property "$prop" (found: ${properties.keys.toList()})',
    );
  }
}

void _expectPaginatedPath(
  Map<String, dynamic> spec,
  String path, {
  required List<String> itemProperties,
  List<String> extraRootProperties = const [],
}) {
  final root = _responseSchema(spec, path, 'get');
  _expectProperties(
    spec,
    root,
    ['data', 'meta', ...extraRootProperties],
    context: 'GET $path',
  );

  final props = _asMap(root['properties'], 'GET $path.properties');
  final metaSchema = _asMap(props['meta'], 'GET $path.meta');
  _expectProperties(
    spec,
    metaSchema,
    ['total', 'page', 'limit', 'totalPages'],
    context: 'GET $path.meta',
  );

  final dataSchema = _asMap(props['data'], 'GET $path.data');
  expect(
    dataSchema['type'],
    'array',
    reason: 'GET $path.data must be an array schema',
  );
  final itemSchema = _asMap(dataSchema['items'], 'GET $path.data.items');
  _expectProperties(
    spec,
    itemSchema,
    itemProperties,
    context: 'GET $path.data[]',
  );
}

void main() {
  late Map<String, dynamic> spec;

  setUpAll(() {
    spec = _loadOpenApiSpec();
  });

  group('OpenAPI path & inline response schema drift checks', () {
    test('GET /v1/app/config exposes AppConfig & AppFeatureFlags properties', () {
      final schema = _responseSchema(spec, '/v1/app/config', 'get');
      _expectProperties(
        spec,
        schema,
        [
          'platform',
          'minSupportedVersion',
          'latestVersion',
          'forceUpdate',
          'maintenanceMode',
          'maintenanceMessage',
          'featureFlags',
        ],
        context: 'GET /v1/app/config',
      );
      final resolved = _resolveSchema(spec, schema);
      final flagsSchema = _asMap(
        _asMap(resolved['properties'], 'AppConfig.properties')['featureFlags'],
        'AppConfig.featureFlags',
      );
      _expectProperties(
        spec,
        flagsSchema,
        [
          'pushNotifications',
          'guestCart',
          'orderCancellation',
          'mockPaymentsEnabled',
        ],
        context: 'GET /v1/app/config.featureFlags',
      );
    });

    test('POST /v1/auth/login exposes AuthSessionResponseDto & user contract', () {
      final schema = _responseSchema(spec, '/v1/auth/login', 'post');
      _expectProperties(
        spec,
        schema,
        ['access_token', 'refresh_token', 'user', 'cartMergeWarnings'],
        context: 'POST /v1/auth/login',
      );
      final resolved = _resolveSchema(spec, schema);
      final userSchema = _asMap(
        _asMap(resolved['properties'], 'AuthSession.properties')['user'],
        'AuthSession.user',
      );
      _expectProperties(
        spec,
        userSchema,
        ['id', 'email', 'name', 'platformRole', 'status', 'memberships'],
        context: 'POST /v1/auth/login.user',
      );
    });

    test('GET /v1/users/me exposes AuthUser properties', () {
      final schema = _responseSchema(spec, '/v1/users/me', 'get');
      _expectProperties(
        spec,
        schema,
        ['id', 'email', 'name', 'phone', 'platformRole', 'status'],
        context: 'GET /v1/users/me',
      );
    });

    test('GET /v1/vendors/me exposes array of VendorMembership with vendor & role', () {
      final schema = _responseSchema(spec, '/v1/vendors/me', 'get');
      expect(schema['type'], 'array');
      final itemSchema = _asMap(schema['items'], 'GET /v1/vendors/me.items');
      _expectProperties(
        spec,
        itemSchema,
        ['id', 'vendorId', 'status', 'vendor', 'role'],
        context: 'GET /v1/vendors/me[]',
      );
    });

    test('GET /v1/products exposes paginated ProductItem schema', () {
      _expectPaginatedPath(
        spec,
        '/v1/products',
        itemProperties: [
          'id',
          'vendorId',
          'categoryId',
          'title',
          'description',
          'status',
          'basePrice',
          'fastDelivery',
          'freeShipping',
          'avgRating',
          'reviewCount',
          'variants',
          'images',
          'vendor',
          'category',
        ],
      );
    });

    test('GET /v1/search exposes paginated products plus inline facets schema', () {
      _expectPaginatedPath(
        spec,
        '/v1/search',
        extraRootProperties: ['facets'],
        itemProperties: ['id', 'vendorId', 'title', 'status', 'variants', 'images'],
      );
      final root = _responseSchema(spec, '/v1/search', 'get');
      final facetsSchema = _asMap(
        _asMap(root['properties'], 'GET /v1/search.properties')['facets'],
        'GET /v1/search.facets',
      );
      _expectProperties(
        spec,
        facetsSchema,
        ['categories', 'vendors', 'attributes'],
        context: 'GET /v1/search.facets',
      );
    });

    test('GET /v1/cart exposes CartResponseDto -> CartItemDto -> variant -> product', () {
      final schema = _responseSchema(spec, '/v1/cart', 'get');
      _expectProperties(spec, schema, ['id', 'items'], context: 'GET /v1/cart');
      final resolved = _resolveSchema(spec, schema);
      final itemsSchema = _asMap(
        _asMap(resolved['properties'], 'CartResponseDto.properties')['items'],
        'CartResponseDto.items',
      );
      expect(itemsSchema['type'], 'array');
      final cartItem = _resolveSchema(
        spec,
        _asMap(itemsSchema['items'], 'CartResponseDto.items.items'),
      );
      _expectProperties(
        spec,
        cartItem,
        ['id', 'productVariantId', 'quantity', 'priceAtAdd', 'variant'],
        context: 'CartItemDto',
      );
      final variant = _resolveSchema(
        spec,
        _asMap(
          _asMap(cartItem['properties'], 'CartItemDto.properties')['variant'],
          'CartItemDto.variant',
        ),
      );
      _expectProperties(
        spec,
        variant,
        ['id', 'sku', 'price', 'stock', 'trackInventory', 'inventoryLevels', 'product'],
        context: 'CartVariantDto',
      );
    });

    test('POST /v1/checkout exposes CheckoutResult contract', () {
      final schema = _responseSchema(spec, '/v1/checkout', 'post');
      _expectProperties(
        spec,
        schema,
        ['checkoutSessionId', 'orders'],
        context: 'POST /v1/checkout',
      );
    });

    test('GET /v1/orders exposes paginated BuyerOrder contract', () {
      _expectPaginatedPath(
        spec,
        '/v1/orders',
        itemProperties: [
          'id',
          'status',
          'paymentStatus',
          'subtotal',
          'shippingFee',
          'discountAmount',
          'total',
          'vendorId',
          'vendor',
          'user',
          'shippingAddressSnapshot',
          'items',
          'createdAt',
        ],
      );
    });

    test('GET /v1/orders/{id}/tracking exposes OrderTrackingInfo contract', () {
      final schema = _responseSchema(spec, '/v1/orders/{id}/tracking', 'get');
      _expectProperties(
        spec,
        schema,
        ['orderId', 'status', 'statusHistory', 'shipments'],
        context: 'GET /v1/orders/{id}/tracking',
      );
    });

    test('GET /v1/vendors/{vendorId}/orders exposes paginated OrderResponseDto', () {
      _expectPaginatedPath(
        spec,
        '/v1/vendors/{vendorId}/orders',
        itemProperties: [
          'id',
          'status',
          'paymentStatus',
          'subtotal',
          'total',
          'items',
          'createdAt',
        ],
      );
    });

    test('GET /v1/vendors/{vendorId}/inventory/levels exposes paginated StockLevelItem', () {
      _expectPaginatedPath(
        spec,
        '/v1/vendors/{vendorId}/inventory/levels',
        itemProperties: [
          'id',
          'variantId',
          'warehouseId',
          'onHand',
          'reserved',
          'available',
          'reorderPoint',
          'isLowStock',
          'warehouse',
          'variant',
        ],
      );
    });

    test('GET /v1/vendors/{vendorId}/purchase-orders exposes paginated PurchaseOrderItem', () {
      _expectPaginatedPath(
        spec,
        '/v1/vendors/{vendorId}/purchase-orders',
        itemProperties: [
          'id',
          'poNumber',
          'status',
          'totalCost',
          'supplier',
          'warehouse',
          'items',
          'createdAt',
        ],
      );
    });

    test('GET /v1/vendors/{vendorId}/coupons exposes paginated CouponItem', () {
      _expectPaginatedPath(
        spec,
        '/v1/vendors/{vendorId}/coupons',
        itemProperties: [
          'id',
          'code',
          'type',
          'value',
          'usesCount',
          'maxUses',
          'isActive',
        ],
      );
    });

    test('GET /v1/vendors/{vendorId}/audit-logs exposes paginated AuditLogEntry', () {
      _expectPaginatedPath(
        spec,
        '/v1/vendors/{vendorId}/audit-logs',
        itemProperties: [
          'id',
          'action',
          'entityType',
          'entityId',
          'before',
          'after',
          'actor',
          'createdAt',
        ],
      );
    });
  });

  group('OpenAPI components.schemas drift checks for Flutter entities', () {
    final schemaExpectations = <String, List<String>>{
      'AddressResponseDto': [
        'id',
        'label',
        'fullName',
        'phone',
        'line1',
        'line2',
        'city',
        'state',
        'postalCode',
        'country',
        'isDefault',
      ],
      'OrderItemResponseDto': [
        'id',
        'quantity',
        'unitPriceAtPurchase',
        'unitCostAtPurchase',
        'variant',
      ],
      'TrackingShipmentDto': [
        'id',
        'carrier',
        'trackingNumber',
        'trackingUrl',
        'events',
      ],
      'ShipmentEventDto': [
        'id',
        'status',
        'title',
        'description',
        'location',
        'occurredAt',
      ],
      'TrackingStatusHistoryDto': ['status', 'changedAt'],
      'ProductVariantResponseDto': [
        'id',
        'productId',
        'sku',
        'price',
        'compareAtPrice',
        'costPrice',
        'barcode',
        'trackInventory',
        'stock',
        'attributes',
        'isDefault',
      ],
      'ProductImageResponseDto': ['id', 'url', 'order', 'variantId'],
      'CategoryNodeDto': ['id', 'slug', 'name', 'parentId', 'children'],
      'ReviewResponseDto': [
        'id',
        'productId',
        'userId',
        'rating',
        'title',
        'body',
        'isVerifiedPurchase',
        'status',
        'moderatedByPlatform',
        'moderationReason',
        'user',
        'product',
        'createdAt',
      ],
      'ReviewEligibilityResponseDto': [
        'isEligible',
        'orderItemId',
        'existingReview',
      ],
      'VendorResponseDto': [
        'id',
        'slug',
        'name',
        'status',
        'description',
        'logoUrl',
        'bannerUrl',
        'aboutText',
        'returnPolicy',
        'shippingPolicy',
        'flatShippingFee',
        'theme',
        'socialLinks',
      ],
      'ResolvedStoreSectionDto': [
        'id',
        'vendorId',
        'type',
        'title',
        'order',
        'isVisible',
        'config',
        'resolvedProducts',
        'resolvedCategories',
        'resolvedTestimonials',
      ],
      'StockMovementResponseDto': [
        'id',
        'changeOnHand',
        'reason',
        'note',
        'variant',
        'warehouse',
        'createdAt',
      ],
      'WarehouseResponseDto': ['id', 'name', 'code', 'isDefault', 'isActive'],
      'SupplierResponseDto': [
        'id',
        'name',
        'contactName',
        'email',
        'phone',
        'address',
        'leadTimeDays',
        'paymentTerms',
        'isActive',
      ],
      'StockTransferResponseDto': [
        'id',
        'status',
        'fromWarehouse',
        'toWarehouse',
        'items',
        'createdAt',
      ],
      'VendorCustomerDto': [
        'userId',
        'name',
        'email',
        'orderCount',
        'totalSpent',
      ],
      'VendorMemberResponseDto': ['id', 'status', 'user', 'role'],
      'VendorRoleResponseDto': ['id', 'slug', 'name', 'permissions'],
      'VendorAnalyticsOverviewDto': [
        'gmv',
        'netRevenue',
        'cogs',
        'grossProfit',
        'grossMarginPct',
        'orderCount',
        'aov',
        'lowStockCount',
        'inventoryValuation',
        'ordersByStatus',
      ],
      'SalesSeriesPointDto': [
        'bucket',
        'netRevenue',
        'grossProfit',
        'orderCount',
      ],
      'TopProductResponseDto': [
        'productId',
        'title',
        'unitsSold',
        'revenue',
        'grossProfit',
      ],
      'ReorderQueueItemDto': [
        'variantId',
        'onHand',
        'reserved',
        'available',
        'reorderPoint',
        'warehouse',
        'variant',
      ],
      'PaginationMetaDto': ['total', 'page', 'limit', 'totalPages'],
      'AuthSessionDto': [
        'id',
        'deviceName',
        'platform',
        'appVersion',
        'ipAddress',
        'createdAt',
      ],
      'NotificationResponseDto': [
        'id',
        'type',
        'message',
        'readAt',
        'createdAt',
      ],
    };

    for (final entry in schemaExpectations.entries) {
      test('components.schemas.${entry.key} exposes all required Flutter fields', () {
        _expectProperties(
          spec,
          <String, dynamic>{r'$ref': '#/components/schemas/${entry.key}'},
          entry.value,
          context: 'components.schemas.${entry.key}',
        );
      });
    }
  });
}
