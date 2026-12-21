import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import 'package:uuid/uuid.dart';
import '../../../../core/error/failures.dart';
import '../../data/repositories/erp_orders_repository.dart';

class ErpOrderDetailState extends Equatable {
  final bool isLoading;
  final bool isActing;
  final Failure? failure;
  final ErpOrderDetail? detail;
  final String shipmentIdempotencyKey;

  const ErpOrderDetailState({
    this.isLoading = true,
    this.isActing = false,
    this.failure,
    this.detail,
    required this.shipmentIdempotencyKey,
  });

  ErpOrderDetailState copyWith({
    bool? isLoading,
    bool? isActing,
    Failure? failure,
    bool clearFailure = false,
    ErpOrderDetail? detail,
    String? shipmentIdempotencyKey,
  }) {
    return ErpOrderDetailState(
      isLoading: isLoading ?? this.isLoading,
      isActing: isActing ?? this.isActing,
      failure: clearFailure ? null : (failure ?? this.failure),
      detail: detail ?? this.detail,
      shipmentIdempotencyKey:
          shipmentIdempotencyKey ?? this.shipmentIdempotencyKey,
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        isActing,
        failure,
        detail,
        shipmentIdempotencyKey,
      ];
}

class ErpOrderDetailCubit extends Cubit<ErpOrderDetailState> {
  final ErpOrdersRepository _repository;
  final Uuid _uuid;

  ErpOrderDetailCubit(
    this._repository, {
    Uuid uuid = const Uuid(),
  })  : _uuid = uuid,
        super(ErpOrderDetailState(shipmentIdempotencyKey: uuid.v4()));

  Future<void> load(String vendorId, String orderId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchOrderDetail(vendorId, orderId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (detail) => emit(state.copyWith(isLoading: false, detail: detail)),
    );
  }

  Future<Either<Failure, void>> updateStatus({
    required String vendorId,
    required String orderId,
    required String status,
    bool? restock,
  }) async {
    emit(state.copyWith(isActing: true));
    final res = await _repository.updateOrderStatus(
      vendorId: vendorId,
      orderId: orderId,
      status: status,
      restock: restock,
    );
    if (isClosed) return res;
    emit(state.copyWith(isActing: false));
    if (res.isRight()) await load(vendorId, orderId);
    return res;
  }

  /// Holds [ErpOrderDetailState.shipmentIdempotencyKey] stable across network
  /// retries; rotates only after a successful shipment creation.
  Future<Either<Failure, void>> createShipment({
    required String vendorId,
    required String orderId,
    required String carrier,
    required String trackingNumber,
    String? trackingUrl,
    String? notes,
  }) async {
    emit(state.copyWith(isActing: true));
    final res = await _repository.createShipment(
      vendorId: vendorId,
      orderId: orderId,
      carrier: carrier,
      trackingNumber: trackingNumber,
      trackingUrl: trackingUrl,
      notes: notes,
      idempotencyKey: state.shipmentIdempotencyKey,
    );
    if (isClosed) return res;
    if (res.isRight()) {
      emit(
        state.copyWith(
          isActing: false,
          shipmentIdempotencyKey: _uuid.v4(),
        ),
      );
      await load(vendorId, orderId);
    } else {
      emit(state.copyWith(isActing: false));
    }
    return res;
  }

  Future<Either<Failure, void>> addShipmentEvent({
    required String vendorId,
    required String orderId,
    required String shipmentId,
    required String status,
    required String title,
    String? description,
    String? location,
  }) async {
    emit(state.copyWith(isActing: true));
    final res = await _repository.addShipmentEvent(
      vendorId: vendorId,
      orderId: orderId,
      shipmentId: shipmentId,
      status: status,
      title: title,
      description: description,
      location: location,
    );
    if (isClosed) return res;
    emit(state.copyWith(isActing: false));
    if (res.isRight()) await load(vendorId, orderId);
    return res;
  }

  Future<Either<Failure, void>> manageReturn({
    required String vendorId,
    required String orderId,
    required bool approve,
    bool restock = true,
  }) async {
    emit(state.copyWith(isActing: true));
    final res = await _repository.manageReturn(
      vendorId: vendorId,
      orderId: orderId,
      approve: approve,
      restock: restock,
    );
    if (isClosed) return res;
    emit(state.copyWith(isActing: false));
    if (res.isRight()) await load(vendorId, orderId);
    return res;
  }
}
