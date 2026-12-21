import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import 'package:uuid/uuid.dart';
import '../../../../core/error/failures.dart';
import '../../data/repositories/erp_inventory_repository.dart';

class ErpInventoryState extends Equatable {
  final bool isLoading;
  final bool isMutating;
  final bool lowStockOnly;
  final String? selectedWarehouseId;
  final String? loadedVendorId;
  final Failure? failure;
  final List<StockLevelItem> levels;
  final List<WarehouseItem> warehouses;

  const ErpInventoryState({
    this.isLoading = false,
    this.isMutating = false,
    this.lowStockOnly = false,
    this.selectedWarehouseId,
    this.loadedVendorId,
    this.failure,
    this.levels = const [],
    this.warehouses = const [],
  });

  ErpInventoryState copyWith({
    bool? isLoading,
    bool? isMutating,
    bool? lowStockOnly,
    String? selectedWarehouseId,
    bool clearWarehouse = false,
    String? loadedVendorId,
    Failure? failure,
    bool clearFailure = false,
    List<StockLevelItem>? levels,
    List<WarehouseItem>? warehouses,
  }) {
    return ErpInventoryState(
      isLoading: isLoading ?? this.isLoading,
      isMutating: isMutating ?? this.isMutating,
      lowStockOnly: lowStockOnly ?? this.lowStockOnly,
      selectedWarehouseId: clearWarehouse
          ? null
          : (selectedWarehouseId ?? this.selectedWarehouseId),
      loadedVendorId: loadedVendorId ?? this.loadedVendorId,
      failure: clearFailure ? null : (failure ?? this.failure),
      levels: levels ?? this.levels,
      warehouses: warehouses ?? this.warehouses,
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        isMutating,
        lowStockOnly,
        selectedWarehouseId,
        loadedVendorId,
        failure,
        levels,
        warehouses,
      ];
}

class ErpInventoryCubit extends Cubit<ErpInventoryState> {
  final ErpInventoryRepository _repository;
  final Uuid _uuid;
  final Map<String, String> _adjustIntentKeys = {};
  int _requestSeq = 0;

  ErpInventoryCubit(
    this._repository, {
    Uuid uuid = const Uuid(),
  })  : _uuid = uuid,
        super(const ErpInventoryState());

  Future<void> loadInitial(String vendorId) async {
    final seq = ++_requestSeq;
    final switchingVendor = state.loadedVendorId != vendorId;
    emit(
      state.copyWith(
        isLoading: true,
        clearFailure: true,
        clearWarehouse: true,
        loadedVendorId: vendorId,
        levels: switchingVendor ? const [] : null,
        warehouses: switchingVendor ? const [] : null,
      ),
    );
    final (levelsRes, warehousesRes) = await (
      _repository.fetchStockLevels(
        vendorId,
        lowStockOnly: state.lowStockOnly,
      ),
      _repository.fetchWarehouses(vendorId),
    ).wait;
    if (isClosed || seq != _requestSeq) return;

    final warehouses = warehousesRes.fold(
      (_) => switchingVendor ? const <WarehouseItem>[] : state.warehouses,
      (page) => page.data,
    );
    levelsRes.fold(
      (f) => emit(
        state.copyWith(isLoading: false, failure: f, warehouses: warehouses),
      ),
      (page) => emit(
        state.copyWith(
          isLoading: false,
          levels: page.data,
          warehouses: warehouses,
        ),
      ),
    );
  }

  Future<void> reload(
    String vendorId, {
    bool? lowStockOnly,
    String? warehouseId,
    bool updateWarehouse = false,
  }) async {
    final seq = ++_requestSeq;
    final switchingVendor = state.loadedVendorId != vendorId;
    final nextLow = lowStockOnly ?? state.lowStockOnly;
    final nextWh = switchingVendor
        ? (updateWarehouse ? warehouseId : null)
        : (updateWarehouse ? warehouseId : state.selectedWarehouseId);
    emit(
      state.copyWith(
        isLoading: true,
        clearFailure: true,
        lowStockOnly: nextLow,
        selectedWarehouseId: nextWh,
        clearWarehouse: nextWh == null,
        loadedVendorId: vendorId,
        levels: switchingVendor ? const [] : null,
        warehouses: switchingVendor ? const [] : null,
      ),
    );
    final res = await _repository.fetchStockLevels(
      vendorId,
      lowStockOnly: nextLow,
      warehouseId: nextWh,
    );
    if (isClosed || seq != _requestSeq) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, levels: page.data)),
    );
  }

  /// Holds a stable per-intent Idempotency-Key across retries for a given
  /// stock adjustment signature; rotates only on success.
  Future<Either<Failure, void>> adjustStock({
    required String vendorId,
    required String variantId,
    required String warehouseId,
    int? delta,
    int? cycleCountTarget,
    String reason = 'correction',
    String? note,
  }) async {
    final signature =
        '$vendorId|$variantId|$warehouseId|$delta|$cycleCountTarget|$reason|${note?.trim() ?? ''}';
    final key = _adjustIntentKeys.putIfAbsent(signature, _uuid.v4);

    emit(state.copyWith(isMutating: true));
    final res = await _repository.adjustStock(
      vendorId: vendorId,
      variantId: variantId,
      warehouseId: warehouseId,
      idempotencyKey: key,
      delta: delta,
      cycleCountTarget: cycleCountTarget,
      reason: reason,
      note: note,
    );
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) {
      _adjustIntentKeys.remove(signature);
      await reload(vendorId);
    }
    return res;
  }
}
