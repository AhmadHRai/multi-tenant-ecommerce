import 'dart:async';
import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:uuid/uuid.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/models/money.dart';
import '../../data/repositories/cart_checkout_repository.dart';
import '../../domain/entities/cart_entities.dart';

abstract class CartEvent extends Equatable {
  const CartEvent();

  @override
  List<Object?> get props => [];
}

class CartLoaded extends CartEvent {
  const CartLoaded();
}

class CartItemAdded extends CartEvent {
  final String variantId;
  final int quantity;
  final Completer<Failure?>? completer;

  const CartItemAdded({
    required this.variantId,
    required this.quantity,
    this.completer,
  });

  @override
  List<Object?> get props => [variantId, quantity];
}

class CartItemQuantityUpdated extends CartEvent {
  final String itemId;
  final int quantity;

  const CartItemQuantityUpdated({required this.itemId, required this.quantity});

  @override
  List<Object?> get props => [itemId, quantity];
}

class CartItemRemoved extends CartEvent {
  final String itemId;

  const CartItemRemoved(this.itemId);

  @override
  List<Object?> get props => [itemId];
}

class CartCouponApplied extends CartEvent {
  final String vendorId;
  final String code;

  const CartCouponApplied({required this.vendorId, required this.code});

  @override
  List<Object?> get props => [vendorId, code];
}

class CartCouponRemoved extends CartEvent {
  final String vendorId;

  const CartCouponRemoved(this.vendorId);

  @override
  List<Object?> get props => [vendorId];
}

class CartClearedLocally extends CartEvent {
  const CartClearedLocally();
}

class CartCheckoutKeyRotated extends CartEvent {
  const CartCheckoutKeyRotated();
}

class CartState extends Equatable {
  final List<CartItemEntity> items;
  final Map<String, AppliedCoupon> appliedCoupons;
  final bool isLoading;
  final bool isMutating;
  final Failure? failure;
  final String checkoutIdempotencyKey;

  const CartState({
    this.items = const [],
    this.appliedCoupons = const {},
    this.isLoading = false,
    this.isMutating = false,
    this.failure,
    required this.checkoutIdempotencyKey,
  });

  List<VendorCartGroup> get vendorGroups {
    final map = <String, List<CartItemEntity>>{};
    for (final item in items) {
      map.putIfAbsent(item.vendorId, () => <CartItemEntity>[]).add(item);
    }
    return map.entries.map((entry) {
      final first = entry.value.first;
      return VendorCartGroup(
        vendorId: entry.key,
        vendorName: first.vendorName,
        vendorSlug: first.vendorSlug,
        vendorStatus: first.vendorStatus,
        shippingFee: first.vendorFlatShippingFee,
        items: entry.value,
        coupon: appliedCoupons[entry.key],
      );
    }).toList(growable: false);
  }

  CartTotalsSummary get totals {
    final groups = vendorGroups;
    var subtotal = Money.zero;
    var shipping = Money.zero;
    var discount = Money.zero;
    var count = 0;
    final blockers = <String>[];

    for (final g in groups) {
      subtotal = subtotal + g.subtotal;
      shipping = shipping + g.shippingFee;
      discount = discount + g.discount;
      if (g.vendorStatus != 'active') {
        blockers.add('${g.vendorName} is currently unavailable');
      }
      for (final item in g.items) {
        count += item.quantity;
        if (item.isProductUnavailable) {
          blockers.add('${item.productTitle} is no longer available');
        } else if (item.isOutOfStock) {
          blockers.add(
            '${item.productTitle} exceeds available stock (${item.availableStock})',
          );
        }
      }
    }

    return CartTotalsSummary(
      subtotal: subtotal,
      shipping: shipping,
      discount: discount,
      total: (subtotal - discount + shipping).clampMinZero(),
      totalItemCount: count,
      blockers: blockers,
    );
  }

  CartState copyWith({
    List<CartItemEntity>? items,
    Map<String, AppliedCoupon>? appliedCoupons,
    bool? isLoading,
    bool? isMutating,
    Failure? failure,
    bool clearFailure = false,
    String? checkoutIdempotencyKey,
  }) {
    return CartState(
      items: items ?? this.items,
      appliedCoupons: appliedCoupons ?? this.appliedCoupons,
      isLoading: isLoading ?? this.isLoading,
      isMutating: isMutating ?? this.isMutating,
      failure: clearFailure ? null : (failure ?? this.failure),
      checkoutIdempotencyKey:
          checkoutIdempotencyKey ?? this.checkoutIdempotencyKey,
    );
  }

  @override
  List<Object?> get props => [
        items,
        appliedCoupons,
        isLoading,
        isMutating,
        failure,
        checkoutIdempotencyKey,
      ];
}

class CartBloc extends Bloc<CartEvent, CartState> {
  final CartCheckoutRepository _repository;
  final Uuid _uuid;

  CartBloc(this._repository, {Uuid? uuid})
      : _uuid = uuid ?? const Uuid(),
        super(CartState(checkoutIdempotencyKey: (uuid ?? const Uuid()).v4())) {
    on<CartLoaded>(_onLoaded, transformer: droppable());
    on<CartItemAdded>(_onAdded, transformer: sequential());
    on<CartItemQuantityUpdated>(_onUpdated, transformer: sequential());
    on<CartItemRemoved>(_onRemoved, transformer: sequential());
    on<CartCouponApplied>(_onCouponApplied, transformer: droppable());
    on<CartCouponRemoved>(_onCouponRemoved);
    on<CartClearedLocally>(_onClearedLocally);
    on<CartCheckoutKeyRotated>(_onCheckoutKeyRotated);
  }

  Map<String, AppliedCoupon> _pruneInvalidCoupons(
    List<CartItemEntity> items,
    Map<String, AppliedCoupon> currentCoupons,
  ) {
    if (currentCoupons.isEmpty) return currentCoupons;
    final subtotalsByVendor = <String, Money>{};
    for (final item in items) {
      subtotalsByVendor[item.vendorId] =
          (subtotalsByVendor[item.vendorId] ?? Money.zero) + item.lineTotal;
    }
    final next = <String, AppliedCoupon>{};
    for (final entry in currentCoupons.entries) {
      final vendorSubtotal = subtotalsByVendor[entry.key];
      if (vendorSubtotal == null) continue;
      final minSub = entry.value.minSubtotal;
      if (minSub != null && vendorSubtotal < minSub) continue;
      next[entry.key] = entry.value;
    }
    return next;
  }

  Future<void> _onLoaded(CartLoaded event, Emitter<CartState> emit) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchCart();
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (items) => emit(
        state.copyWith(
          isLoading: false,
          items: items,
          appliedCoupons: _pruneInvalidCoupons(items, state.appliedCoupons),
        ),
      ),
    );
  }

  Future<void> _onAdded(CartItemAdded event, Emitter<CartState> emit) async {
    emit(state.copyWith(isMutating: true, clearFailure: true));
    final res = await _repository.addItem(
      variantId: event.variantId,
      quantity: event.quantity,
    );
    res.fold(
      (f) {
        emit(state.copyWith(isMutating: false, failure: f));
        if (event.completer != null && !event.completer!.isCompleted) {
          event.completer!.complete(f);
        }
      },
      (items) {
        emit(
          state.copyWith(
            isMutating: false,
            items: items,
            appliedCoupons: _pruneInvalidCoupons(items, state.appliedCoupons),
            checkoutIdempotencyKey: _uuid.v4(),
          ),
        );
        if (event.completer != null && !event.completer!.isCompleted) {
          event.completer!.complete(null);
        }
      },
    );
  }

  Future<void> _onUpdated(
    CartItemQuantityUpdated event,
    Emitter<CartState> emit,
  ) async {
    emit(state.copyWith(isMutating: true, clearFailure: true));
    final res = event.quantity <= 0
        ? await _repository.removeItem(event.itemId)
        : await _repository.updateItem(
            itemId: event.itemId,
            quantity: event.quantity,
          );
    res.fold(
      (f) => emit(state.copyWith(isMutating: false, failure: f)),
      (items) => emit(
        state.copyWith(
          isMutating: false,
          items: items,
          appliedCoupons: _pruneInvalidCoupons(items, state.appliedCoupons),
          checkoutIdempotencyKey: _uuid.v4(),
        ),
      ),
    );
  }

  Future<void> _onRemoved(
    CartItemRemoved event,
    Emitter<CartState> emit,
  ) async {
    emit(state.copyWith(isMutating: true, clearFailure: true));
    final res = await _repository.removeItem(event.itemId);
    res.fold(
      (f) => emit(state.copyWith(isMutating: false, failure: f)),
      (items) => emit(
        state.copyWith(
          isMutating: false,
          items: items,
          appliedCoupons: _pruneInvalidCoupons(items, state.appliedCoupons),
          checkoutIdempotencyKey: _uuid.v4(),
        ),
      ),
    );
  }

  Future<void> _onCouponApplied(
    CartCouponApplied event,
    Emitter<CartState> emit,
  ) async {
    final group = state.vendorGroups
        .where((g) => g.vendorId == event.vendorId)
        .firstOrNull;
    if (group == null) return;
    emit(state.copyWith(isMutating: true, clearFailure: true));
    final res = await _repository.applyCoupon(
      vendorId: event.vendorId,
      code: event.code,
      subtotal: group.subtotal,
    );
    res.fold(
      (f) => emit(state.copyWith(isMutating: false, failure: f)),
      (coupon) {
        final next = Map<String, AppliedCoupon>.from(state.appliedCoupons)
          ..[event.vendorId] = coupon;
        emit(
          state.copyWith(
            isMutating: false,
            appliedCoupons: next,
            checkoutIdempotencyKey: _uuid.v4(),
          ),
        );
      },
    );
  }

  void _onCouponRemoved(CartCouponRemoved event, Emitter<CartState> emit) {
    final next = Map<String, AppliedCoupon>.from(state.appliedCoupons)
      ..remove(event.vendorId);
    emit(
      state.copyWith(
        appliedCoupons: next,
        checkoutIdempotencyKey: _uuid.v4(),
      ),
    );
  }

  void _onClearedLocally(CartClearedLocally event, Emitter<CartState> emit) {
    emit(CartState(checkoutIdempotencyKey: _uuid.v4()));
  }

  void _onCheckoutKeyRotated(
    CartCheckoutKeyRotated event,
    Emitter<CartState> emit,
  ) {
    emit(state.copyWith(checkoutIdempotencyKey: _uuid.v4()));
  }
}
