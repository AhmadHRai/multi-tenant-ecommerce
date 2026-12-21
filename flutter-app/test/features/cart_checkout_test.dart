import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/models/money.dart';
import 'package:mtecom_app/features/buyer_account/data/repositories/buyer_account_repository.dart';
import 'package:mtecom_app/features/cart_checkout/data/repositories/cart_checkout_repository.dart';
import 'package:mtecom_app/features/cart_checkout/domain/entities/cart_entities.dart';
import 'package:mtecom_app/features/cart_checkout/presentation/bloc/cart_bloc.dart';

CartItemEntity _makeItem({
  required String id,
  required String vendorId,
  required String vendorName,
  required int priceCents,
  int? priceAtAddCents,
  int quantity = 1,
  int stock = 10,
  String vendorStatus = 'active',
  int shippingCents = 500,
}) {
  return CartItemEntity(
    id: id,
    variantId: 'var-$id',
    productId: 'prod-$id',
    productTitle: 'Product $id',
    sku: 'SKU-$id',
    vendorId: vendorId,
    vendorName: vendorName,
    vendorSlug: vendorId,
    vendorStatus: vendorStatus,
    vendorFlatShippingFee: Money.fromCents(shippingCents),
    currentPrice: Money.fromCents(priceCents),
    priceAtAdd: Money.fromCents(priceAtAddCents ?? priceCents),
    quantity: quantity,
    availableStock: stock,
    trackInventory: true,
    productStatus: 'published',
  );
}

void main() {
  group('Multi-vendor CartState totals, coupons & blockers', () {
    test('groups items by vendor and computes exact Money totals with coupon', () {
      final state = CartState(
        checkoutIdempotencyKey: 'idem-1',
        items: [
          _makeItem(
            id: '1',
            vendorId: 'v1',
            vendorName: 'Demo Store',
            priceCents: 2000,
            quantity: 2,
            shippingCents: 500,
          ),
          _makeItem(
            id: '2',
            vendorId: 'v2',
            vendorName: 'Nordic Atelier',
            priceCents: 3000,
            quantity: 1,
            shippingCents: 750,
          ),
        ],
        appliedCoupons: const {
          'v1': AppliedCoupon(
            vendorId: 'v1',
            code: 'SAVE10',
            discountType: 'percentage',
            discountValue: Money.fromCents(1000), // 10.00%
            computedDiscount: Money.fromCents(400),
          ),
        },
      );

      expect(state.vendorGroups.length, 2);
      final totals = state.totals;
      expect(totals.subtotal, const Money.fromCents(7000));
      expect(totals.shipping, const Money.fromCents(1250));
      expect(totals.discount, const Money.fromCents(400));
      expect(totals.total, const Money.fromCents(7850));
      expect(totals.canCheckout, isTrue);
    });

    test('blocks checkout when stock exceeded or vendor suspended', () {
      final state = CartState(
        checkoutIdempotencyKey: 'idem-2',
        items: [
          _makeItem(
            id: '1',
            vendorId: 'v1',
            vendorName: 'Suspended Store',
            priceCents: 1000,
            quantity: 3,
            stock: 1,
            vendorStatus: 'suspended',
          ),
        ],
      );

      expect(state.totals.canCheckout, isFalse);
      expect(state.totals.blockers.length, 2);
    });

    test('computes max available stock across warehouses rather than sum', () {
      final item = CartItemEntity.fromJson({
        'id': 'ci-1',
        'productVariantId': 'var-1',
        'quantity': 1,
        'priceAtAdd': '25.00',
        'variant': {
          'id': 'var-1',
          'sku': 'SKU-1',
          'price': '25.00',
          'stock': 2,
          'trackInventory': true,
          'inventoryLevels': [
            {'onHand': 10, 'reserved': 4}, // 6 available
            {'onHand': 8, 'reserved': 1}, // 7 available
            {'onHand': 3, 'reserved': 5}, // clamped to 0
          ],
          'product': {
            'id': 'p-1',
            'vendorId': 'v-1',
            'title': 'Ceramic Vase',
            'status': 'published',
            'vendor': {
              'id': 'v-1',
              'name': 'Demo',
              'slug': 'demo',
              'status': 'active',
              'flatShippingFee': '5.00',
            },
          },
        },
      });

      expect(item.availableStock, 7);
    });

    test('parses CouponResponseDto with percentage/fixed discount and minSubtotal', () {
      final pctCoupon = CartCheckoutRepository.parseAppliedCoupon(
        vendorId: 'v1',
        fallbackCode: 'SAVE15',
        subtotal: const Money.fromCents(10000),
        data: {
          'code': 'SAVE15',
          'type': 'percentage',
          'value': '15.00',
          'minSubtotal': '50.00',
        },
      );
      expect(pctCoupon.discountType, 'percentage');
      expect(pctCoupon.computedDiscount, const Money.fromCents(1500));
      expect(pctCoupon.minSubtotal, const Money.fromCents(5000));

      final fixedCoupon = CartCheckoutRepository.parseAppliedCoupon(
        vendorId: 'v1',
        fallbackCode: 'FLAT30',
        subtotal: const Money.fromCents(2000),
        data: {
          'code': 'FLAT30',
          'type': 'fixed',
          'value': '30.00',
        },
      );
      expect(fixedCoupon.discountType, 'fixed');
      expect(fixedCoupon.computedDiscount, const Money.fromCents(2000));
      expect(fixedCoupon.minSubtotal, isNull);
    });

    test('parses AddressItem with label, line1, line2, and phone', () {
      final addr = AddressItem.fromJson({
        'id': 'addr-1',
        'label': 'Work',
        'fullName': 'Jane Doe',
        'phone': '+1-555-0100',
        'line1': '123 Market St',
        'line2': 'Suite 400',
        'city': 'San Francisco',
        'state': 'CA',
        'postalCode': '94105',
        'country': 'US',
        'isDefault': true,
      });

      expect(addr.label, 'Work');
      expect(addr.line1, '123 Market St');
      expect(addr.line2, 'Suite 400');
      expect(addr.phone, '+1-555-0100');
      expect(addr.oneLine, '123 Market St, Suite 400, San Francisco, CA 94105, US');
    });

    test('parses NotificationItem readAt and formats snake_case type as title', () {
      final unread = NotificationItem.fromJson({
        'id': 'n-1',
        'type': 'order_shipped',
        'message': 'Your order is on the way',
        'readAt': null,
        'createdAt': '2026-01-10T12:00:00.000Z',
      });
      expect(unread.title, 'Order Shipped');
      expect(unread.isRead, isFalse);

      final read = NotificationItem.fromJson({
        'id': 'n-2',
        'type': 'vendor_approved',
        'message': 'Welcome aboard',
        'readAt': '2026-01-10T12:05:00.000Z',
        'createdAt': '2026-01-10T12:00:00.000Z',
      });
      expect(read.title, 'Vendor Approved');
      expect(read.isRead, isTrue);
    });

    test('parses OrderStatusHistoryEntry changedAt timestamp', () {
      final entry = OrderStatusHistoryEntry.fromJson({
        'status': 'shipped',
        'note': 'Handed to carrier',
        'changedAt': '2026-02-01T15:30:00.000Z',
      });
      expect(entry.status, 'shipped');
      expect(entry.createdAt, DateTime.parse('2026-02-01T15:30:00.000Z'));
    });
  });
}
