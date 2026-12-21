import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failures.dart';
import '../../data/repositories/cart_checkout_repository.dart';
import '../../domain/entities/cart_entities.dart';

class CheckoutState extends Equatable {
  final bool isLoadingAddresses;
  final bool isSubmitting;
  final bool hasAttemptedCheckout;
  final Failure? failure;
  final List<AddressItem> addresses;
  final String? selectedAddressId;
  final String paymentMethod;

  const CheckoutState({
    this.isLoadingAddresses = true,
    this.isSubmitting = false,
    this.hasAttemptedCheckout = false,
    this.failure,
    this.addresses = const [],
    this.selectedAddressId,
    this.paymentMethod = 'cod',
  });

  AddressItem? get selectedAddress => addresses
      .where((a) => a.id == selectedAddressId)
      .firstOrNull;

  CheckoutState copyWith({
    bool? isLoadingAddresses,
    bool? isSubmitting,
    bool? hasAttemptedCheckout,
    Failure? failure,
    bool clearFailure = false,
    List<AddressItem>? addresses,
    String? selectedAddressId,
    String? paymentMethod,
  }) {
    return CheckoutState(
      isLoadingAddresses: isLoadingAddresses ?? this.isLoadingAddresses,
      isSubmitting: isSubmitting ?? this.isSubmitting,
      hasAttemptedCheckout: hasAttemptedCheckout ?? this.hasAttemptedCheckout,
      failure: clearFailure ? null : (failure ?? this.failure),
      addresses: addresses ?? this.addresses,
      selectedAddressId: selectedAddressId ?? this.selectedAddressId,
      paymentMethod: paymentMethod ?? this.paymentMethod,
    );
  }

  @override
  List<Object?> get props => [
        isLoadingAddresses,
        isSubmitting,
        hasAttemptedCheckout,
        failure,
        addresses,
        selectedAddressId,
        paymentMethod,
      ];
}

class CheckoutCubit extends Cubit<CheckoutState> {
  final CartCheckoutRepository _repository;

  CheckoutCubit(this._repository) : super(const CheckoutState());

  Future<void> loadAddresses() async {
    emit(state.copyWith(isLoadingAddresses: true, clearFailure: true));
    final res = await _repository.fetchAddresses();
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoadingAddresses: false, failure: f)),
      (page) {
        final list = page.data;
        final defaultAddr =
            list.where((a) => a.isDefault).firstOrNull ?? list.firstOrNull;
        emit(
          state.copyWith(
            isLoadingAddresses: false,
            addresses: list,
            selectedAddressId: state.selectedAddressId ?? defaultAddr?.id,
          ),
        );
      },
    );
  }

  /// Returns true if a prior checkout attempt existed and the caller should
  /// rotate the cart's per-intent checkout idempotency key.
  bool selectAddress(String? nextAddressId) {
    if (nextAddressId == state.selectedAddressId) return false;
    final shouldRotate = state.hasAttemptedCheckout;
    emit(
      state.copyWith(
        selectedAddressId: nextAddressId,
        hasAttemptedCheckout: false,
      ),
    );
    return shouldRotate;
  }

  /// Returns true if a prior checkout attempt existed and the caller should
  /// rotate the cart's per-intent checkout idempotency key.
  bool selectPaymentMethod(String method) {
    final normalized = method == 'mock' ? 'mock' : 'cod';
    if (normalized == state.paymentMethod) return false;
    final shouldRotate = state.hasAttemptedCheckout;
    emit(
      state.copyWith(
        paymentMethod: normalized,
        hasAttemptedCheckout: false,
      ),
    );
    return shouldRotate;
  }

  Future<Either<Failure, AddressItem>> createAddress(
    Map<String, dynamic> payload, {
    void Function()? onRotateIdempotencyKey,
  }) async {
    final res = await _repository.createAddress(payload);
    if (isClosed) return res;
    res.fold((_) {}, (created) {
      final shouldRotate = state.hasAttemptedCheckout;
      emit(
        state.copyWith(
          addresses: [...state.addresses, created],
          selectedAddressId: created.id,
          hasAttemptedCheckout: false,
        ),
      );
      if (shouldRotate) {
        onRotateIdempotencyKey?.call();
      }
    });
    return res;
  }

  Future<Either<Failure, CheckoutResult>> placeOrder({
    required List<String> couponCodes,
    required String idempotencyKey,
  }) async {
    final addressId = state.selectedAddressId;
    if (addressId == null) {
      return left(
        const ValidationFailure(
          message: 'Please select a shipping address.',
          messages: ['Please select a shipping address.'],
        ),
      );
    }
    emit(state.copyWith(isSubmitting: true, hasAttemptedCheckout: true));
    final res = await _repository.placeOrder(
      addressId: addressId,
      couponCodes: couponCodes,
      idempotencyKey: idempotencyKey,
      paymentMethod: state.paymentMethod,
    );
    if (!isClosed) emit(state.copyWith(isSubmitting: false));
    return res;
  }
}
