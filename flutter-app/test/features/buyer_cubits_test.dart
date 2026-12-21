import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:mocktail/mocktail.dart';
import 'package:mtecom_app/core/error/failures.dart';
import 'package:mtecom_app/core/models/money.dart';
import 'package:mtecom_app/core/models/paginated_response.dart';
import 'package:mtecom_app/core/models/pagination_meta.dart';
import 'package:mtecom_app/features/buyer_account/data/repositories/buyer_account_repository.dart';
import 'package:mtecom_app/features/buyer_account/presentation/cubit/buyer_order_detail_cubit.dart';
import 'package:mtecom_app/features/buyer_account/presentation/cubit/notifications_cubit.dart';
import 'package:mtecom_app/features/cart_checkout/data/repositories/cart_checkout_repository.dart';
import 'package:mtecom_app/features/cart_checkout/domain/entities/cart_entities.dart';
import 'package:mtecom_app/features/cart_checkout/presentation/cubit/checkout_cubit.dart';

class _MockBuyerAccountRepo extends Mock implements BuyerAccountRepository {}

class _MockCartCheckoutRepo extends Mock implements CartCheckoutRepository {}

void main() {
  group('BuyerOrderDetailCubit idempotency', () {
    late _MockBuyerAccountRepo repo;

    setUp(() {
      repo = _MockBuyerAccountRepo();
    });

    test('preserves cancelIdempotencyKey across failed retry and rotates on success', () async {
      final capturedKeys = <String>[];
      var callCount = 0;

      when(
        () => repo.cancelOrder(
          id: any(named: 'id'),
          idempotencyKey: any(named: 'idempotencyKey'),
          reason: any(named: 'reason'),
        ),
      ).thenAnswer((inv) async {
        capturedKeys.add(inv.namedArguments[#idempotencyKey] as String);
        callCount++;
        if (callCount == 1) {
          return left(const NetworkFailure(message: 'timeout'));
        }
        return right(null);
      });

      when(() => repo.fetchOrderDetail('ord-1')).thenAnswer(
        (_) async => right(
          BuyerOrder(
            id: 'ord-1',
            status: 'cancelled',
            paymentStatus: 'paid',
            subtotal: const Money.fromCents(2500),
            shippingFee: Money.zero,
            discountAmount: Money.zero,
            total: const Money.fromCents(2500),
            createdAt: DateTime.utc(2026, 1, 1),
          ),
        ),
      );
      when(() => repo.fetchOrderTracking('ord-1')).thenAnswer(
        (_) async => left(const NotFoundFailure(message: 'none')),
      );

      final cubit = BuyerOrderDetailCubit(repository: repo, orderId: 'ord-1');
      final initialKey = cubit.state.cancelIdempotencyKey;

      final firstRes = await cubit.cancelOrder();
      expect(firstRes.isLeft(), isTrue);
      expect(cubit.state.cancelIdempotencyKey, initialKey);

      final secondRes = await cubit.cancelOrder();
      expect(secondRes.isRight(), isTrue);
      expect(capturedKeys, [initialKey, initialKey]);
      expect(cubit.state.cancelIdempotencyKey, isNot(initialKey));

      await cubit.close();
    });
  });

  group('CheckoutCubit', () {
    late _MockCartCheckoutRepo repo;

    setUp(() {
      repo = _MockCartCheckoutRepo();
    });

    test('signals idempotency key rotation only after a prior checkout attempt', () async {
      when(() => repo.fetchAddresses()).thenAnswer(
        (_) async => right(
          PaginatedResponse<AddressItem>(
            data: const [
              AddressItem(
                id: 'addr-1',
                label: 'Home',
                fullName: 'Alex',
                phone: '555-0100',
                line1: '1 Main St',
                city: 'Austin',
                state: 'TX',
                postalCode: '78701',
                country: 'US',
                isDefault: true,
              ),
              AddressItem(
                id: 'addr-2',
                label: 'Work',
                fullName: 'Alex',
                phone: '555-0101',
                line1: '2 Office Way',
                city: 'Austin',
                state: 'TX',
                postalCode: '78702',
                country: 'US',
              ),
            ],
            meta: PaginationMeta.empty(),
          ),
        ),
      );

      when(
        () => repo.placeOrder(
          addressId: any(named: 'addressId'),
          couponCodes: any(named: 'couponCodes'),
          idempotencyKey: any(named: 'idempotencyKey'),
        ),
      ).thenAnswer((_) async => left(const NetworkFailure(message: 'offline')));

      final cubit = CheckoutCubit(repo);
      await cubit.loadAddresses();
      expect(cubit.state.selectedAddressId, 'addr-1');

      // Switching before any checkout attempt does not require key rotation.
      expect(cubit.selectAddress('addr-2'), isFalse);
      expect(cubit.state.selectedAddressId, 'addr-2');

      // Failed checkout attempt marks hasAttemptedCheckout = true.
      final res = await cubit.placeOrder(
        couponCodes: const [],
        idempotencyKey: 'key-1',
      );
      expect(res.isLeft(), isTrue);
      expect(cubit.state.hasAttemptedCheckout, isTrue);

      // Now changing address must signal key rotation.
      expect(cubit.selectAddress('addr-1'), isTrue);
      expect(cubit.state.hasAttemptedCheckout, isFalse);

      await cubit.close();
    });
  });

  group('NotificationsCubit', () {
    test('filters unread items and updates read status optimistically on success', () async {
      final repo = _MockBuyerAccountRepo();
      when(() => repo.fetchNotifications()).thenAnswer(
        (_) async => right(
          PaginatedResponse<NotificationItem>(
            data: [
              NotificationItem(
                id: 'n1',
                title: 'Order Shipped',
                message: 'Your order is on the way',
                isRead: false,
                createdAt: DateTime.utc(2026, 6, 1),
              ),
              NotificationItem(
                id: 'n2',
                title: 'Welcome',
                message: 'Thanks for joining',
                isRead: true,
                createdAt: DateTime.utc(2026, 5, 1),
              ),
            ],
            meta: PaginationMeta.empty(),
          ),
        ),
      );
      when(() => repo.markNotificationRead('n1'))
          .thenAnswer((_) async => right(null));

      final cubit = NotificationsCubit(repo);
      await cubit.load();
      expect(cubit.state.unreadCount, 1);

      cubit.setUnreadOnly(true);
      expect(cubit.state.visibleItems.length, 1);

      await cubit.markRead('n1');
      expect(cubit.state.unreadCount, 0);
      expect(cubit.state.visibleItems, isEmpty);

      await cubit.close();
    });
  });
}
