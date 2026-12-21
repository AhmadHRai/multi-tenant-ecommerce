import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import 'package:uuid/uuid.dart';
import '../../../../core/error/failures.dart';
import '../../data/repositories/erp_inventory_repository.dart';

class ErpListState<T> extends Equatable {
  final bool isLoading;
  final bool isMutating;
  final Failure? failure;
  final List<T> items;

  const ErpListState({
    this.isLoading = true,
    this.isMutating = false,
    this.failure,
    this.items = const [],
  });

  ErpListState<T> copyWith({
    bool? isLoading,
    bool? isMutating,
    Failure? failure,
    bool clearFailure = false,
    List<T>? items,
  }) {
    return ErpListState<T>(
      isLoading: isLoading ?? this.isLoading,
      isMutating: isMutating ?? this.isMutating,
      failure: clearFailure ? null : (failure ?? this.failure),
      items: items ?? this.items,
    );
  }

  @override
  List<Object?> get props => [isLoading, isMutating, failure, items];
}

class ErpMovementsCubit extends Cubit<ErpListState<StockMovementItem>> {
  final ErpInventoryRepository _repository;

  ErpMovementsCubit(this._repository) : super(const ErpListState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchMovements(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }
}

class ErpWarehousesCubit extends Cubit<ErpListState<WarehouseItem>> {
  final ErpInventoryRepository _repository;

  ErpWarehousesCubit(this._repository) : super(const ErpListState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchWarehouses(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }

  Future<Either<Failure, void>> create(
    String vendorId, {
    required String name,
    required String code,
    bool isDefault = false,
  }) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.createWarehouse(
      vendorId,
      name: name,
      code: code,
      isDefault: isDefault,
    );
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }

  Future<Either<Failure, void>> setDefault(
    String vendorId,
    String warehouseId,
  ) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.setDefaultWarehouse(vendorId, warehouseId);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }
}

class ErpSuppliersCubit extends Cubit<ErpListState<SupplierItem>> {
  final ErpInventoryRepository _repository;

  ErpSuppliersCubit(this._repository) : super(const ErpListState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchSuppliers(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }

  Future<Either<Failure, void>> create(
    String vendorId, {
    required String name,
    String? email,
    String? phone,
  }) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.createSupplier(
      vendorId,
      name: name,
      email: email,
      phone: phone,
    );
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }
}

class ErpPurchaseOrdersCubit extends Cubit<ErpListState<PurchaseOrderItem>> {
  final ErpInventoryRepository _repository;
  final Uuid _uuid;
  final Map<String, String> _receiveKeys = {};

  ErpPurchaseOrdersCubit(
    this._repository, {
    Uuid uuid = const Uuid(),
  })  : _uuid = uuid,
        super(const ErpListState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchPurchaseOrders(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }

  Future<Either<Failure, void>> markOrdered(
    String vendorId,
    String poId,
  ) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.markPoOrdered(vendorId, poId);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }

  Future<Either<Failure, void>> receiveGoods(
    String vendorId,
    PurchaseOrderItem po,
  ) async {
    final key = _receiveKeys.putIfAbsent(po.id, _uuid.v4);
    final itemsPayload = po.rawItems
        .map((item) {
          final ordered = (item['quantityOrdered'] as num?)?.toInt() ?? 0;
          final received = (item['quantityReceived'] as num?)?.toInt() ?? 0;
          final remaining = ordered - received;
          return <String, dynamic>{
            'purchaseOrderItemId': item['id']?.toString() ?? '',
            'quantityReceived': remaining > 0 ? remaining : 0,
          };
        })
        .where((m) => (m['quantityReceived'] as int) > 0)
        .toList(growable: false);

    emit(state.copyWith(isMutating: true));
    final res = await _repository.receivePoGoods(
      vendorId: vendorId,
      poId: po.id,
      items: itemsPayload,
      idempotencyKey: key,
    );
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) {
      _receiveKeys.remove(po.id);
      await load(vendorId);
    }
    return res;
  }

  Future<Either<Failure, void>> cancel(String vendorId, String poId) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.cancelPo(vendorId, poId);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }
}

class ErpTransfersCubit extends Cubit<ErpListState<StockTransferItem>> {
  final ErpInventoryRepository _repository;
  final Uuid _uuid;
  final Map<String, String> _dispatchKeys = {};
  final Map<String, String> _completeKeys = {};

  ErpTransfersCubit(
    this._repository, {
    Uuid uuid = const Uuid(),
  })  : _uuid = uuid,
        super(const ErpListState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchTransfers(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }

  Future<Either<Failure, void>> dispatch(
    String vendorId,
    String transferId,
  ) async {
    final key = _dispatchKeys.putIfAbsent(transferId, _uuid.v4);
    emit(state.copyWith(isMutating: true));
    final res = await _repository.dispatchTransfer(
      vendorId: vendorId,
      transferId: transferId,
      idempotencyKey: key,
    );
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) {
      _dispatchKeys.remove(transferId);
      await load(vendorId);
    }
    return res;
  }

  Future<Either<Failure, void>> complete(
    String vendorId,
    String transferId,
  ) async {
    final key = _completeKeys.putIfAbsent(transferId, _uuid.v4);
    emit(state.copyWith(isMutating: true));
    final res = await _repository.completeTransfer(
      vendorId: vendorId,
      transferId: transferId,
      idempotencyKey: key,
    );
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) {
      _completeKeys.remove(transferId);
      await load(vendorId);
    }
    return res;
  }

  Future<Either<Failure, void>> cancel(
    String vendorId,
    String transferId,
  ) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.cancelTransfer(vendorId, transferId);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }
}
