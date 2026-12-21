import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';
import '../../data/repositories/erp_orders_repository.dart';

class ErpOrdersState extends Equatable {
  final bool isLoading;
  final Failure? failure;
  final String? statusFilter;
  final String? loadedVendorId;
  final List<BuyerOrder> orders;

  const ErpOrdersState({
    this.isLoading = false,
    this.failure,
    this.statusFilter,
    this.loadedVendorId,
    this.orders = const [],
  });

  ErpOrdersState copyWith({
    bool? isLoading,
    Failure? failure,
    bool clearFailure = false,
    String? statusFilter,
    bool clearStatusFilter = false,
    String? loadedVendorId,
    List<BuyerOrder>? orders,
  }) {
    return ErpOrdersState(
      isLoading: isLoading ?? this.isLoading,
      failure: clearFailure ? null : (failure ?? this.failure),
      statusFilter:
          clearStatusFilter ? null : (statusFilter ?? this.statusFilter),
      loadedVendorId: loadedVendorId ?? this.loadedVendorId,
      orders: orders ?? this.orders,
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        failure,
        statusFilter,
        loadedVendorId,
        orders,
      ];
}

class ErpOrdersCubit extends Cubit<ErpOrdersState> {
  final ErpOrdersRepository _repository;

  ErpOrdersCubit(this._repository) : super(const ErpOrdersState());

  Future<void> load(
    String vendorId, {
    String? status,
    bool updateStatus = false,
  }) async {
    final targetStatus = updateStatus ? status : state.statusFilter;
    emit(
      state.copyWith(
        isLoading: true,
        clearFailure: true,
        loadedVendorId: vendorId,
        statusFilter: targetStatus,
        clearStatusFilter: targetStatus == null,
      ),
    );
    final res = await _repository.fetchVendorOrders(
      vendorId,
      status: targetStatus,
    );
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, orders: page.data)),
    );
  }
}
