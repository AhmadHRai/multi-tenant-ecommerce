import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/models/money.dart';
import '../../../../core/models/paginated_response.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../domain/entities/cart_entities.dart';

class CartCheckoutRepository {
  final Dio _dio;

  const CartCheckoutRepository(this._dio);

  Future<Either<Failure, List<CartItemEntity>>> fetchCart() {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(ApiEndpoints.cart);
      return _parseCartItems(res.data);
    });
  }

  Future<Either<Failure, List<CartItemEntity>>> addItem({
    required String variantId,
    required int quantity,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.cartItems,
        data: <String, dynamic>{
          'productVariantId': variantId,
          'quantity': quantity,
        },
      );
      return _parseCartItems(res.data);
    });
  }

  Future<Either<Failure, List<CartItemEntity>>> updateItem({
    required String itemId,
    required int quantity,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.patch<Map<String, dynamic>>(
        ApiEndpoints.cartItemById(itemId),
        data: <String, dynamic>{'quantity': quantity},
      );
      return _parseCartItems(res.data);
    });
  }

  Future<Either<Failure, List<CartItemEntity>>> removeItem(String itemId) {
    return guardRepositoryCall(() async {
      final res = await _dio.delete<Map<String, dynamic>>(
        ApiEndpoints.cartItemById(itemId),
      );
      return _parseCartItems(res.data);
    });
  }

  static AppliedCoupon parseAppliedCoupon({
    required String vendorId,
    required String fallbackCode,
    required Money subtotal,
    required Map<String, dynamic> data,
  }) {
    final dr = JsonReader(data, 'ApplyCouponResponse');
    final couponJson = dr.optMap('coupon') ?? data;
    final cr = JsonReader(couponJson, 'AppliedCoupon');
    final type = cr.optString('type', aliases: const ['discountType']) ?? 'fixed';
    final value = cr.optMoney('value') ?? dr.reqMoney('discount');
    final minSubtotal = cr.optMoney('minSubtotal');
    final Money computedDiscount;
    final explicitDiscount = dr.optMoney('discountAmount');
    if (explicitDiscount != null) {
      computedDiscount = explicitDiscount;
    } else if (type == 'percentage') {
      final pct = subtotal.percentage(value.asDouble);
      computedDiscount = pct > subtotal ? subtotal : pct;
    } else {
      computedDiscount = value > subtotal ? subtotal : value;
    }
    return AppliedCoupon(
      vendorId: vendorId,
      code: cr.optString('code') ?? fallbackCode.trim().toUpperCase(),
      discountType: type,
      discountValue: value,
      computedDiscount: computedDiscount,
      minSubtotal: minSubtotal,
    );
  }

  Future<Either<Failure, AppliedCoupon>> applyCoupon({
    required String vendorId,
    required String code,
    required Money subtotal,
  }) {
    return guardRepositoryCall(() async {
      final normalizedCode = code.trim().toUpperCase();
      final res = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.applyCoupon(vendorId),
        data: <String, dynamic>{
          'code': normalizedCode,
        },
        queryParameters: <String, dynamic>{
          'subtotal': subtotal.toDecimalString(),
        },
      );
      return parseAppliedCoupon(
        vendorId: vendorId,
        fallbackCode: normalizedCode,
        subtotal: subtotal,
        data: JsonReader.requireMap(
          res.data,
          context: 'CartCheckoutRepository.applyCoupon',
        ),
      );
    });
  }

  /// Explicit per-intent `Idempotency-Key` header required by `POST /v1/checkout`.
  Future<Either<Failure, CheckoutResult>> placeOrder({
    required String addressId,
    required List<String> couponCodes,
    required String idempotencyKey,
    String paymentMethod = 'cod',
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.checkout,
        data: <String, dynamic>{
          'addressId': addressId,
          'paymentMethod': paymentMethod,
          if (couponCodes.isNotEmpty) 'couponCodes': couponCodes,
        },
        options: Options(headers: <String, Object>{
          'Idempotency-Key': idempotencyKey,
        }),
      );
      return CheckoutResult.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'CartCheckoutRepository.placeOrder',
        ),
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<AddressItem>>> fetchAddresses() {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.addresses,
        queryParameters: const <String, dynamic>{'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'CartCheckoutRepository.fetchAddresses',
        ),
        AddressItem.fromJson,
      );
    });
  }

  Future<Either<Failure, AddressItem>> createAddress(
    Map<String, dynamic> payload,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.addresses,
        data: payload,
      );
      return AddressItem.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'CartCheckoutRepository.createAddress',
        ),
      );
    });
  }

  Future<Either<Failure, AddressItem>> updateAddress(
    String id,
    Map<String, dynamic> payload,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.patch<Map<String, dynamic>>(
        ApiEndpoints.addressById(id),
        data: payload,
      );
      return AddressItem.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'CartCheckoutRepository.createAddress',
        ),
      );
    });
  }

  Future<Either<Failure, void>> deleteAddress(String id) {
    return guardRepositoryCall(() async {
      await _dio.delete<void>(ApiEndpoints.addressById(id));
    });
  }

  static List<CartItemEntity> _parseCartItems(Map<String, dynamic>? data) {
    final map = JsonReader.requireMap(data, context: 'CartResponse');
    final r = JsonReader(map, 'CartResponse');
    return r.reqList<CartItemEntity>('items', CartItemEntity.fromJson);
  }
}
