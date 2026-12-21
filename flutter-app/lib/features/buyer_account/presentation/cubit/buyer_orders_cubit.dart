import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';
import '../../data/repositories/buyer_account_repository.dart';

class BuyerOrdersState extends Equatable {
  final bool isLoading;
  final Failure? failure;
  final String? statusFilter;
  final List<BuyerOrder> orders;

  const BuyerOrdersState({
    this.isLoading = false,
    this.failure,
    this.statusFilter,
    this.orders = const [],
  });

  BuyerOrdersState copyWith({
    bool? isLoading,
    Failure? failure,
    bool clearFailure = false,
    String? statusFilter,
    bool clearStatusFilter = false,
    List<BuyerOrder>? orders,
  }) {
    return BuyerOrdersState(
      isLoading: isLoading ?? this.isLoading,
      failure: clearFailure ? null : (failure ?? this.failure),
      statusFilter:
          clearStatusFilter ? null : (statusFilter ?? this.statusFilter),
      orders: orders ?? this.orders,
    );
  }

  @override
  List<Object?> get props => [isLoading, failure, statusFilter, orders];
}

class BuyerOrdersCubit extends Cubit<BuyerOrdersState> {
  final BuyerAccountRepository _repository;

  BuyerOrdersCubit(this._repository) : super(const BuyerOrdersState());

  Future<void> load({String? status}) async {
    final targetStatus = status;
    emit(
      state.copyWith(
        isLoading: true,
        clearFailure: true,
        statusFilter: targetStatus,
        clearStatusFilter: targetStatus == null,
      ),
    );
    final res = await _repository.fetchMyOrders(status: targetStatus);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, orders: page.data)),
    );
  }

  Future<void> refresh() => load(status: state.statusFilter);

  void clear() => emit(const BuyerOrdersState());
}
