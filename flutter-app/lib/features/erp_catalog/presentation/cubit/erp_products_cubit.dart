import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failures.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';
import '../../data/repositories/erp_catalog_repository.dart';

class ErpProductsState extends Equatable {
  final bool isLoading;
  final bool isMutating;
  final Failure? failure;
  final String? statusFilter;
  final String? loadedVendorId;
  final List<ProductItem> products;
  final Set<String> selectedIds;

  const ErpProductsState({
    this.isLoading = false,
    this.isMutating = false,
    this.failure,
    this.statusFilter,
    this.loadedVendorId,
    this.products = const [],
    this.selectedIds = const {},
  });

  List<ProductItem> get visibleProducts => statusFilter == null
      ? products
      : products.where((p) => p.status == statusFilter).toList(growable: false);

  ErpProductsState copyWith({
    bool? isLoading,
    bool? isMutating,
    Failure? failure,
    bool clearFailure = false,
    String? statusFilter,
    bool clearStatusFilter = false,
    String? loadedVendorId,
    List<ProductItem>? products,
    Set<String>? selectedIds,
  }) {
    return ErpProductsState(
      isLoading: isLoading ?? this.isLoading,
      isMutating: isMutating ?? this.isMutating,
      failure: clearFailure ? null : (failure ?? this.failure),
      statusFilter:
          clearStatusFilter ? null : (statusFilter ?? this.statusFilter),
      loadedVendorId: loadedVendorId ?? this.loadedVendorId,
      products: products ?? this.products,
      selectedIds: selectedIds ?? this.selectedIds,
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        isMutating,
        failure,
        statusFilter,
        loadedVendorId,
        products,
        selectedIds,
      ];
}

class ErpProductsCubit extends Cubit<ErpProductsState> {
  final ErpCatalogRepository _repository;

  ErpProductsCubit(this._repository) : super(const ErpProductsState());

  Future<void> load(String vendorId) async {
    emit(
      state.copyWith(
        isLoading: true,
        clearFailure: true,
        loadedVendorId: vendorId,
        selectedIds: const {},
      ),
    );
    final res = await _repository.fetchVendorProducts(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, products: page.data)),
    );
  }

  void setStatusFilter(String? status) {
    emit(
      state.copyWith(
        statusFilter: status,
        clearStatusFilter: status == null,
        selectedIds: const {},
      ),
    );
  }

  void toggleSelection(String productId) {
    final target = state.products.where((p) => p.id == productId).firstOrNull;
    if (target != null && target.isSuspended) return;
    final next = Set<String>.from(state.selectedIds);
    if (!next.remove(productId)) next.add(productId);
    emit(state.copyWith(selectedIds: next));
  }

  void clearSelection() => emit(state.copyWith(selectedIds: const {}));

  Future<int> bulkUpdateStatus(String vendorId, String status) async {
    final suspendedIds = state.products
        .where((p) => p.isSuspended)
        .map((p) => p.id)
        .toSet();
    final actionableIds =
        state.selectedIds.where((id) => !suspendedIds.contains(id)).toList();
    if (actionableIds.isEmpty) return 0;
    emit(state.copyWith(isMutating: true, clearFailure: true));
    var updated = 0;
    Failure? firstFailure;
    for (final id in actionableIds) {
      final res = await _repository.updateProduct(vendorId, id, {
        'status': status,
      });
      res.fold(
        (f) => firstFailure ??= f,
        (_) => updated++,
      );
    }
    if (isClosed) return updated;
    emit(
      state.copyWith(
        isMutating: false,
        selectedIds: const {},
        failure: updated == 0 ? firstFailure : null,
      ),
    );
    await load(vendorId);
    return updated;
  }

  Future<Either<Failure, void>> deleteProduct(
    String vendorId,
    String productId,
  ) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.deleteProduct(vendorId, productId);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }
}
