import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failures.dart';
import '../../../cart_checkout/data/repositories/cart_checkout_repository.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';

class AddressesState extends Equatable {
  final bool isLoading;
  final bool isMutating;
  final Failure? failure;
  final List<AddressItem> addresses;

  const AddressesState({
    this.isLoading = true,
    this.isMutating = false,
    this.failure,
    this.addresses = const [],
  });

  AddressesState copyWith({
    bool? isLoading,
    bool? isMutating,
    Failure? failure,
    bool clearFailure = false,
    List<AddressItem>? addresses,
  }) {
    return AddressesState(
      isLoading: isLoading ?? this.isLoading,
      isMutating: isMutating ?? this.isMutating,
      failure: clearFailure ? null : (failure ?? this.failure),
      addresses: addresses ?? this.addresses,
    );
  }

  @override
  List<Object?> get props => [isLoading, isMutating, failure, addresses];
}

class AddressesCubit extends Cubit<AddressesState> {
  final CartCheckoutRepository _repository;

  AddressesCubit(this._repository) : super(const AddressesState());

  Future<void> load() async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchAddresses();
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, addresses: page.data)),
    );
  }

  Future<Either<Failure, AddressItem>> createAddress(
    Map<String, dynamic> payload,
  ) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.createAddress(payload);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load();
    return res;
  }

  Future<Either<Failure, AddressItem>> setDefault(String id) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.updateAddress(id, {'isDefault': true});
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load();
    return res;
  }

  Future<Either<Failure, void>> deleteAddress(String id) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.deleteAddress(id);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load();
    return res;
  }
}
