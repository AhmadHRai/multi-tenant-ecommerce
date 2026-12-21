import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/error/exceptions.dart';
import 'package:mtecom_app/core/models/money.dart';
import 'package:mtecom_app/core/models/paginated_response.dart';
import 'package:mtecom_app/core/models/pagination_meta.dart';
import 'package:mtecom_app/features/app_config/domain/entities/app_config.dart';
import 'package:mtecom_app/features/auth/domain/entities/auth_user.dart';
import 'package:mtecom_app/features/buyer_account/domain/entities/buyer_account_entities.dart';
import 'package:mtecom_app/features/cart_checkout/domain/entities/address_item.dart';
import 'package:mtecom_app/features/cart_checkout/domain/entities/cart_item_entity.dart';
import 'package:mtecom_app/features/cart_checkout/domain/entities/order_entities.dart';
import 'package:mtecom_app/features/cart_checkout/domain/entities/shipment_tracking_entities.dart';
import 'package:mtecom_app/features/erp_inventory/domain/entities/erp_inventory_entities.dart';
import 'package:mtecom_app/features/erp_ops/domain/entities/erp_ops_entities.dart';
import 'package:mtecom_app/features/erp_overview/domain/entities/erp_analytics_entities.dart';
import 'package:mtecom_app/features/marketplace/domain/entities/category_item.dart';
import 'package:mtecom_app/features/marketplace/domain/entities/product_entities.dart';
import 'package:mtecom_app/features/marketplace/domain/entities/review_entities.dart';
import 'package:mtecom_app/features/marketplace/domain/entities/search_entities.dart';
import 'package:mtecom_app/features/storefront/domain/entities/storefront_entities.dart';

const String _isoNow = '2026-04-01T12:00:00.000Z';

Map<String, dynamic> _clone(Map<String, dynamic> source) =>
    Map<String, dynamic>.from(source);

void _verifyEntityContract<T>({
  required String name,
  required Map<String, dynamic> validJson,
  required T Function(Map<String, dynamic>) fromJson,
  required String requiredField,
  required Object wrongTypeValue,
  void Function(T parsed)? assertValid,
}) {
  group(name, () {
    test('parses contract-valid fixture', () {
      final parsed = fromJson(_clone(validJson));
      expect(parsed, isA<T>());
      assertValid?.call(parsed);
    });

    test('throws JsonParseException when required "$requiredField" is missing', () {
      final missing = _clone(validJson)..remove(requiredField);
      expect(() => fromJson(missing), throwsA(isA<JsonParseException>()));
    });

    test('throws JsonParseException when required "$requiredField" is null', () {
      final nulled = _clone(validJson)..[requiredField] = null;
      expect(() => fromJson(nulled), throwsA(isA<JsonParseException>()));
    });

    test('throws JsonParseException when "$requiredField" has wrong primitive type', () {
      final wrong = _clone(validJson)..[requiredField] = wrongTypeValue;
      expect(() => fromJson(wrong), throwsA(isA<JsonParseException>()));
    });
  });
}

Map<String, dynamic> _roleJson() => <String, dynamic>{
      'id': 'role-1',
      'slug': 'owner',
      'name': 'Owner',
      'permissions': <String>['orders:read', 'inventory:write'],
    };

Map<String, dynamic> _vendorSummaryJson() => <String, dynamic>{
      'id': 'ven-1',
      'slug': 'acme-store',
      'name': 'Acme Store',
      'status': 'active',
      'logoUrl': 'https://cdn.example/logo.png',
    };

Map<String, dynamic> _productVariantJson() => <String, dynamic>{
      'id': 'var-1',
      'productId': 'prod-1',
      'sku': 'SKU-001',
      'price': '49.99',
      'compareAtPrice': '59.99',
      'costPrice': '25.00',
      'trackInventory': true,
      'stock': 12,
      'attributes': <String, dynamic>{'color': 'Blue'},
      'isDefault': true,
    };

Map<String, dynamic> _productJson() => <String, dynamic>{
      'id': 'prod-1',
      'vendorId': 'ven-1',
      'categoryId': 'cat-1',
      'title': 'Wireless Headphones',
      'description': 'Noise cancelling',
      'status': 'published',
      'basePrice': '49.99',
      'fastDelivery': true,
      'freeShipping': false,
      'avgRating': 4.8,
      'reviewCount': 24,
      'images': <Map<String, dynamic>>[
        <String, dynamic>{
          'id': 'img-1',
          'url': 'https://cdn.example/p1.jpg',
          'order': 0,
        },
      ],
      'variants': <Map<String, dynamic>>[_productVariantJson()],
      'vendor': _vendorSummaryJson(),
      'category': <String, dynamic>{'name': 'Audio', 'slug': 'audio'},
    };

Map<String, dynamic> _orderLineItemJson() => <String, dynamic>{
      'id': 'oi-1',
      'quantity': 2,
      'unitPriceAtPurchase': '49.99',
      'unitCostAtPurchase': '25.00',
      'variant': <String, dynamic>{
        'sku': 'SKU-001',
        'product': <String, dynamic>{'title': 'Wireless Headphones'},
      },
    };

Map<String, dynamic> _buyerOrderJson() => <String, dynamic>{
      'id': 'ord-1',
      'status': 'confirmed',
      'paymentStatus': 'paid',
      'subtotal': '99.98',
      'shippingFee': '5.00',
      'discountAmount': '10.00',
      'total': '94.98',
      'vendorId': 'ven-1',
      'vendor': <String, dynamic>{'name': 'Acme Store'},
      'user': <String, dynamic>{'name': 'Jane Doe', 'email': 'jane@example.com'},
      'items': <Map<String, dynamic>>[_orderLineItemJson()],
      'createdAt': _isoNow,
    };

Map<String, dynamic> _shipmentEventJson() => <String, dynamic>{
      'id': 'ev-1',
      'status': 'in_transit',
      'title': 'Departed facility',
      'description': 'On the way',
      'location': 'NYC Hub',
      'occurredAt': _isoNow,
    };

Map<String, dynamic> _shipmentTrackingJson() => <String, dynamic>{
      'id': 'ship-1',
      'carrier': 'UPS',
      'trackingNumber': '1Z999AA10123456784',
      'trackingUrl': 'https://ups.example/track/1Z',
      'events': <Map<String, dynamic>>[_shipmentEventJson()],
    };

Map<String, dynamic> _reviewJson() => <String, dynamic>{
      'id': 'rev-1',
      'productId': 'prod-1',
      'userId': 'usr-1',
      'rating': 5,
      'title': 'Great quality',
      'body': 'Works as expected',
      'isVerifiedPurchase': true,
      'status': 'published',
      'moderatedByPlatform': false,
      'user': <String, dynamic>{'name': 'Jane Doe'},
      'product': <String, dynamic>{'title': 'Wireless Headphones'},
      'createdAt': _isoNow,
    };

void main() {
  _verifyEntityContract<AppConfig>(
    name: 'AppConfig',
    validJson: <String, dynamic>{
      'platform': 'ios',
      'minSupportedVersion': '1.0.0',
      'latestVersion': '1.2.0',
      'forceUpdate': false,
      'maintenanceMode': false,
      'featureFlags': <String, dynamic>{
        'pushNotifications': true,
        'guestCart': true,
        'orderCancellation': true,
        'mockPaymentsEnabled': false,
      },
    },
    fromJson: AppConfig.fromJson,
    requiredField: 'forceUpdate',
    wrongTypeValue: 'false',
    assertValid: (c) {
      expect(c.platform, 'ios');
      expect(c.isBlocked, isFalse);
    },
  );

  _verifyEntityContract<AuthUser>(
    name: 'AuthUser',
    validJson: <String, dynamic>{
      'id': 'usr-1',
      'email': 'buyer@example.com',
      'name': 'Jane Doe',
      'phone': '+15551234567',
      'platformRole': 'buyer',
      'status': 'active',
    },
    fromJson: AuthUser.fromJson,
    requiredField: 'email',
    wrongTypeValue: 42,
    assertValid: (u) => expect(u.email, 'buyer@example.com'),
  );

  _verifyEntityContract<VendorRoleSummary>(
    name: 'VendorRoleSummary',
    validJson: _roleJson(),
    fromJson: VendorRoleSummary.fromJson,
    requiredField: 'permissions',
    wrongTypeValue: 'orders:read',
    assertValid: (r) => expect(r.permissions, contains('orders:read')),
  );

  _verifyEntityContract<VendorSummary>(
    name: 'VendorSummary',
    validJson: _vendorSummaryJson(),
    fromJson: VendorSummary.fromJson,
    requiredField: 'status',
    wrongTypeValue: true,
    assertValid: (v) => expect(v.isActive, isTrue),
  );

  _verifyEntityContract<VendorMembership>(
    name: 'VendorMembership',
    validJson: <String, dynamic>{
      'id': 'mem-1',
      'vendorId': 'ven-1',
      'status': 'active',
      'role': _roleJson(),
      'vendor': _vendorSummaryJson(),
    },
    fromJson: VendorMembership.fromJson,
    requiredField: 'vendor',
    wrongTypeValue: 'ven-1',
    assertValid: (m) => expect(m.canOperateStore, isTrue),
  );

  _verifyEntityContract<CartItemEntity>(
    name: 'CartItemEntity',
    validJson: <String, dynamic>{
      'id': 'ci-1',
      'productVariantId': 'var-1',
      'quantity': 2,
      'priceAtAdd': '49.99',
      'variant': <String, dynamic>{
        'id': 'var-1',
        'sku': 'SKU-001',
        'price': '49.99',
        'stock': 10,
        'trackInventory': true,
        'inventoryLevels': <Map<String, dynamic>>[
          <String, dynamic>{'onHand': 15, 'reserved': 3},
        ],
        'product': <String, dynamic>{
          'id': 'prod-1',
          'vendorId': 'ven-1',
          'title': 'Wireless Headphones',
          'status': 'published',
          'vendor': <String, dynamic>{
            'id': 'ven-1',
            'name': 'Acme Store',
            'slug': 'acme-store',
            'status': 'active',
            'flatShippingFee': '5.00',
          },
        },
      },
    },
    fromJson: CartItemEntity.fromJson,
    requiredField: 'quantity',
    wrongTypeValue: 'two',
    assertValid: (item) {
      expect(item.availableStock, 12);
      expect(item.lineTotal, const Money.fromCents(9998));
    },
  );

  _verifyEntityContract<OrderLineItem>(
    name: 'OrderLineItem',
    validJson: _orderLineItemJson(),
    fromJson: OrderLineItem.fromJson,
    requiredField: 'unitPriceAtPurchase',
    wrongTypeValue: 'free',
    assertValid: (i) => expect(i.lineTotal, const Money.fromCents(9998)),
  );

  _verifyEntityContract<BuyerOrder>(
    name: 'BuyerOrder',
    validJson: _buyerOrderJson(),
    fromJson: BuyerOrder.fromJson,
    requiredField: 'total',
    wrongTypeValue: true,
    assertValid: (o) {
      expect(o.total, const Money.fromCents(9498));
      expect(o.items, hasLength(1));
    },
  );

  _verifyEntityContract<CheckoutResult>(
    name: 'CheckoutResult',
    validJson: <String, dynamic>{
      'checkoutSessionId': 'cs-1',
      'orders': <Map<String, dynamic>>[_buyerOrderJson()],
    },
    fromJson: CheckoutResult.fromJson,
    requiredField: 'orders',
    wrongTypeValue: <String, dynamic>{},
    assertValid: (c) => expect(c.orders, hasLength(1)),
  );

  _verifyEntityContract<AddressItem>(
    name: 'AddressItem',
    validJson: <String, dynamic>{
      'id': 'addr-1',
      'label': 'Home',
      'fullName': 'Jane Doe',
      'phone': '+15551234567',
      'line1': '123 Main St',
      'city': 'Austin',
      'state': 'TX',
      'postalCode': '78701',
      'country': 'US',
      'isDefault': true,
    },
    fromJson: AddressItem.fromJson,
    requiredField: 'line1',
    wrongTypeValue: 123,
    assertValid: (a) => expect(a.isDefault, isTrue),
  );

  _verifyEntityContract<ShipmentEventItem>(
    name: 'ShipmentEventItem',
    validJson: _shipmentEventJson(),
    fromJson: ShipmentEventItem.fromJson,
    requiredField: 'occurredAt',
    wrongTypeValue: 'not-a-timestamp',
    assertValid: (e) => expect(e.status, 'in_transit'),
  );

  _verifyEntityContract<ShipmentTracking>(
    name: 'ShipmentTracking',
    validJson: _shipmentTrackingJson(),
    fromJson: ShipmentTracking.fromJson,
    requiredField: 'trackingNumber',
    wrongTypeValue: 999,
    assertValid: (s) => expect(s.events, hasLength(1)),
  );

  _verifyEntityContract<OrderTrackingInfo>(
    name: 'OrderTrackingInfo',
    validJson: <String, dynamic>{
      'orderId': 'ord-1',
      'status': 'shipped',
      'statusHistory': <Map<String, dynamic>>[
        <String, dynamic>{'status': 'confirmed', 'changedAt': _isoNow},
      ],
      'shipments': <Map<String, dynamic>>[_shipmentTrackingJson()],
    },
    fromJson: OrderTrackingInfo.fromJson,
    requiredField: 'orderId',
    wrongTypeValue: 101,
    assertValid: (t) {
      expect(t.statusHistory, hasLength(1));
      expect(t.shipments, hasLength(1));
    },
  );

  _verifyEntityContract<ProductVariantItem>(
    name: 'ProductVariantItem',
    validJson: _productVariantJson(),
    fromJson: ProductVariantItem.fromJson,
    requiredField: 'price',
    wrongTypeValue: 'bad-price',
    assertValid: (v) => expect(v.hasGenuineDiscount, isTrue),
  );

  _verifyEntityContract<ProductItem>(
    name: 'ProductItem',
    validJson: _productJson(),
    fromJson: ProductItem.fromJson,
    requiredField: 'title',
    wrongTypeValue: 123,
    assertValid: (p) => expect(p.displayPrice, const Money.fromCents(4999)),
  );

  _verifyEntityContract<CategoryItem>(
    name: 'CategoryItem',
    validJson: <String, dynamic>{
      'id': 'cat-1',
      'name': 'Audio',
      'slug': 'audio',
      'children': <Map<String, dynamic>>[
        <String, dynamic>{
          'id': 'cat-2',
          'name': 'Headphones',
          'slug': 'headphones',
        },
      ],
    },
    fromJson: CategoryItem.fromJson,
    requiredField: 'slug',
    wrongTypeValue: false,
    assertValid: (c) => expect(c.children, hasLength(1)),
  );

  _verifyEntityContract<ReviewItem>(
    name: 'ReviewItem',
    validJson: _reviewJson(),
    fromJson: ReviewItem.fromJson,
    requiredField: 'rating',
    wrongTypeValue: 'five',
    assertValid: (r) => expect(r.authorName, 'Jane Doe'),
  );

  _verifyEntityContract<ReviewEligibility>(
    name: 'ReviewEligibility',
    validJson: <String, dynamic>{
      'isEligible': true,
      'orderItemId': 'oi-1',
      'existingReview': _reviewJson(),
    },
    fromJson: ReviewEligibility.fromJson,
    requiredField: 'isEligible',
    wrongTypeValue: 'yes',
    assertValid: (e) => expect(e.existingReview, isNotNull),
  );

  _verifyEntityContract<SearchResult>(
    name: 'SearchResult',
    validJson: <String, dynamic>{
      'data': <Map<String, dynamic>>[_productJson()],
      'meta': <String, dynamic>{
        'total': 1,
        'page': 1,
        'limit': 20,
        'totalPages': 1,
      },
      'facets': <String, dynamic>{
        'categories': <String, dynamic>{'audio': 1},
        'vendors': <String, dynamic>{'acme-store': 1},
        'attributes': <String, dynamic>{
          'color': <String, dynamic>{'Blue': 1},
        },
      },
    },
    fromJson: SearchResult.fromJson,
    requiredField: 'data',
    wrongTypeValue: <String, dynamic>{},
    assertValid: (s) {
      expect(s.data, hasLength(1));
      expect(s.facets.categories['audio'], 1);
    },
  );

  _verifyEntityContract<VendorStorefrontProfile>(
    name: 'VendorStorefrontProfile',
    validJson: <String, dynamic>{
      'id': 'ven-1',
      'slug': 'acme-store',
      'name': 'Acme Store',
      'status': 'active',
      'flatShippingFee': '7.50',
      'theme': <String, dynamic>{
        'themeName': 'ocean',
        'mode': 'dark',
        'announcementBar': <String, dynamic>{
          'enabled': true,
          'text': 'Free shipping over \$50',
        },
      },
      'socialLinks': <String, dynamic>{'instagram': 'https://ig.example/acme'},
    },
    fromJson: VendorStorefrontProfile.fromJson,
    requiredField: 'slug',
    wrongTypeValue: 1234,
    assertValid: (v) {
      expect(v.themeName, 'ocean');
      expect(v.announcementBar.enabled, isTrue);
    },
  );

  _verifyEntityContract<StoreSectionItem>(
    name: 'StoreSectionItem',
    validJson: <String, dynamic>{
      'id': 'sec-1',
      'vendorId': 'ven-1',
      'type': 'featured_products',
      'title': 'Best Sellers',
      'order': 1,
      'isVisible': true,
      'config': <String, dynamic>{'columns': 2},
      'resolvedProducts': <Map<String, dynamic>>[_productJson()],
    },
    fromJson: StoreSectionItem.fromJson,
    requiredField: 'type',
    wrongTypeValue: 99,
    assertValid: (s) => expect(s.resolvedProducts, hasLength(1)),
  );

  _verifyEntityContract<StockLevelItem>(
    name: 'StockLevelItem',
    validJson: <String, dynamic>{
      'id': 'sl-1',
      'variantId': 'var-1',
      'warehouseId': 'wh-1',
      'onHand': 20,
      'reserved': 5,
      'available': 15,
      'reorderPoint': 10,
      'isLowStock': false,
      'warehouse': <String, dynamic>{'name': 'Main WH'},
      'variant': <String, dynamic>{
        'sku': 'SKU-001',
        'product': <String, dynamic>{'title': 'Wireless Headphones'},
      },
    },
    fromJson: StockLevelItem.fromJson,
    requiredField: 'onHand',
    wrongTypeValue: 'twenty',
    assertValid: (s) => expect(s.available, 15),
  );

  _verifyEntityContract<StockMovementItem>(
    name: 'StockMovementItem',
    validJson: <String, dynamic>{
      'id': 'sm-1',
      'changeOnHand': -3,
      'reason': 'order_reserved',
      'note': 'Order #1',
      'variant': <String, dynamic>{'sku': 'SKU-001'},
      'warehouse': <String, dynamic>{'name': 'Main WH'},
      'createdAt': _isoNow,
    },
    fromJson: StockMovementItem.fromJson,
    requiredField: 'changeOnHand',
    wrongTypeValue: 'minus-three',
    assertValid: (m) => expect(m.delta, -3),
  );

  _verifyEntityContract<WarehouseItem>(
    name: 'WarehouseItem',
    validJson: <String, dynamic>{
      'id': 'wh-1',
      'name': 'Main Warehouse',
      'code': 'WH-MAIN',
      'isDefault': true,
      'isActive': true,
    },
    fromJson: WarehouseItem.fromJson,
    requiredField: 'code',
    wrongTypeValue: 404,
    assertValid: (w) => expect(w.isDefault, isTrue),
  );

  _verifyEntityContract<SupplierItem>(
    name: 'SupplierItem',
    validJson: <String, dynamic>{
      'id': 'sup-1',
      'name': 'Global Parts Co',
      'contactName': 'Alex',
      'email': 'alex@parts.example',
      'leadTimeDays': 7,
      'isActive': true,
    },
    fromJson: SupplierItem.fromJson,
    requiredField: 'name',
    wrongTypeValue: true,
    assertValid: (s) => expect(s.leadTimeDays, 7),
  );

  _verifyEntityContract<PurchaseOrderItem>(
    name: 'PurchaseOrderItem',
    validJson: <String, dynamic>{
      'id': 'po-1',
      'poNumber': 'PO-2026-001',
      'status': 'ordered',
      'totalCost': '1250.00',
      'supplier': <String, dynamic>{'name': 'Global Parts Co'},
      'warehouse': <String, dynamic>{'name': 'Main WH'},
      'items': <Map<String, dynamic>>[
        <String, dynamic>{'id': 'poi-1', 'quantity': 50},
      ],
      'createdAt': _isoNow,
    },
    fromJson: PurchaseOrderItem.fromJson,
    requiredField: 'totalCost',
    wrongTypeValue: 'invalid-money',
    assertValid: (po) {
      expect(po.totalCost, const Money.fromCents(125000));
      expect(po.itemCount, 1);
    },
  );

  _verifyEntityContract<StockTransferItem>(
    name: 'StockTransferItem',
    validJson: <String, dynamic>{
      'id': 'st-1',
      'status': 'in_transit',
      'fromWarehouse': <String, dynamic>{'name': 'Main WH'},
      'toWarehouse': <String, dynamic>{'name': 'East WH'},
      'items': <Map<String, dynamic>>[
        <String, dynamic>{'id': 'sti-1'},
      ],
      'createdAt': _isoNow,
    },
    fromJson: StockTransferItem.fromJson,
    requiredField: 'status',
    wrongTypeValue: 1,
    assertValid: (t) => expect(t.itemCount, 1),
  );

  _verifyEntityContract<CustomerCrmItem>(
    name: 'CustomerCrmItem',
    validJson: <String, dynamic>{
      'userId': 'usr-1',
      'name': 'Jane Doe',
      'email': 'jane@example.com',
      'orderCount': 4,
      'totalSpent': '320.50',
    },
    fromJson: CustomerCrmItem.fromJson,
    requiredField: 'orderCount',
    wrongTypeValue: 'four',
    assertValid: (c) => expect(c.totalSpent, const Money.fromCents(32050)),
  );

  _verifyEntityContract<CouponItem>(
    name: 'CouponItem',
    validJson: <String, dynamic>{
      'id': 'cpn-1',
      'code': 'SAVE15',
      'type': 'percentage',
      'value': '15.00',
      'usesCount': 3,
      'maxUses': 100,
      'isActive': true,
    },
    fromJson: CouponItem.fromJson,
    requiredField: 'code',
    wrongTypeValue: 15,
    assertValid: (c) => expect(c.usedCount, 3),
  );

  _verifyEntityContract<VendorTeamMember>(
    name: 'VendorTeamMember',
    validJson: <String, dynamic>{
      'id': 'tm-1',
      'status': 'active',
      'user': <String, dynamic>{
        'name': 'Sam Staff',
        'email': 'sam@acme.example',
      },
      'role': _roleJson(),
    },
    fromJson: VendorTeamMember.fromJson,
    requiredField: 'user',
    wrongTypeValue: 'sam',
    assertValid: (m) => expect(m.userEmail, 'sam@acme.example'),
  );

  _verifyEntityContract<AuditLogEntry>(
    name: 'AuditLogEntry',
    validJson: <String, dynamic>{
      'id': 'aud-1',
      'action': 'order.status_updated',
      'entityType': 'Order',
      'entityId': 'ord-1',
      'actor': <String, dynamic>{'name': 'Sam Staff'},
      'before': <String, dynamic>{'status': 'pending'},
      'after': <String, dynamic>{'status': 'confirmed'},
      'createdAt': _isoNow,
    },
    fromJson: AuditLogEntry.fromJson,
    requiredField: 'action',
    wrongTypeValue: false,
    assertValid: (a) => expect(a.actorName, 'Sam Staff'),
  );

  _verifyEntityContract<ErpAnalyticsOverview>(
    name: 'ErpAnalyticsOverview',
    validJson: <String, dynamic>{
      'gmv': '1000.00',
      'netRevenue': '900.00',
      'cogs': '450.00',
      'grossProfit': '450.00',
      'grossMarginPct': 50.0,
      'orderCount': 10,
      'aov': '100.00',
      'lowStockCount': 2,
      'inventoryValuation': '5000.00',
      'ordersByStatus': <String, dynamic>{'confirmed': 6, 'delivered': 4},
    },
    fromJson: ErpAnalyticsOverview.fromJson,
    requiredField: 'grossMarginPct',
    wrongTypeValue: 'fifty',
    assertValid: (o) => expect(o.ordersByStatus['confirmed'], 6),
  );

  _verifyEntityContract<SalesSeriesPoint>(
    name: 'SalesSeriesPoint',
    validJson: <String, dynamic>{
      'bucket': '2026-04-01',
      'netRevenue': '250.00',
      'grossProfit': '120.00',
      'orderCount': 3,
    },
    fromJson: SalesSeriesPoint.fromJson,
    requiredField: 'bucket',
    wrongTypeValue: 20260401,
    assertValid: (p) => expect(p.orderCount, 3),
  );

  _verifyEntityContract<TopProductMetric>(
    name: 'TopProductMetric',
    validJson: <String, dynamic>{
      'productId': 'prod-1',
      'title': 'Wireless Headphones',
      'unitsSold': 18,
      'revenue': '899.82',
      'grossProfit': '449.82',
    },
    fromJson: TopProductMetric.fromJson,
    requiredField: 'unitsSold',
    wrongTypeValue: 'eighteen',
    assertValid: (m) => expect(m.unitsSold, 18),
  );

  _verifyEntityContract<ReorderQueueItem>(
    name: 'ReorderQueueItem',
    validJson: <String, dynamic>{
      'variantId': 'var-1',
      'available': 2,
      'reorderPoint': 10,
      'variant': <String, dynamic>{
        'sku': 'SKU-001',
        'product': <String, dynamic>{'title': 'Wireless Headphones'},
      },
      'warehouse': <String, dynamic>{'name': 'Main WH'},
    },
    fromJson: ReorderQueueItem.fromJson,
    requiredField: 'variantId',
    wrongTypeValue: 1,
    assertValid: (q) => expect(q.lowStockThreshold, 10),
  );

  _verifyEntityContract<PaginationMeta>(
    name: 'PaginationMeta',
    validJson: <String, dynamic>{
      'total': 42,
      'page': 1,
      'limit': 20,
      'totalPages': 3,
    },
    fromJson: PaginationMeta.fromJson,
    requiredField: 'total',
    wrongTypeValue: 'many',
    assertValid: (m) => expect(m.hasNextPage, isTrue),
  );

  _verifyEntityContract<PaginatedResponse<WarehouseItem>>(
    name: 'PaginatedResponse',
    validJson: <String, dynamic>{
      'data': <Map<String, dynamic>>[
        <String, dynamic>{
          'id': 'wh-1',
          'name': 'Main WH',
          'code': 'MAIN',
        },
      ],
      'meta': <String, dynamic>{
        'total': 1,
        'page': 1,
        'limit': 20,
        'totalPages': 1,
      },
    },
    fromJson: (json) =>
        PaginatedResponse.fromJson(json, WarehouseItem.fromJson),
    requiredField: 'data',
    wrongTypeValue: 'not-a-list',
    assertValid: (p) => expect(p.data, hasLength(1)),
  );

  _verifyEntityContract<ActiveSessionItem>(
    name: 'ActiveSessionItem',
    validJson: <String, dynamic>{
      'id': 'sess-1',
      'deviceName': 'Pixel 9',
      'platform': 'android',
      'appVersion': '1.0.0',
      'ipAddress': '127.0.0.1',
      'createdAt': _isoNow,
    },
    fromJson: ActiveSessionItem.fromJson,
    requiredField: 'createdAt',
    wrongTypeValue: 'yesterday',
    assertValid: (s) => expect(s.platform, 'android'),
  );

  _verifyEntityContract<NotificationItem>(
    name: 'NotificationItem',
    validJson: <String, dynamic>{
      'id': 'not-1',
      'type': 'order_shipped',
      'message': 'Your order is on the way',
      'readAt': null,
      'createdAt': _isoNow,
    },
    fromJson: NotificationItem.fromJson,
    requiredField: 'message',
    wrongTypeValue: 123,
    assertValid: (n) {
      expect(n.title, 'Order Shipped');
      expect(n.isRead, isFalse);
    },
  );
}
