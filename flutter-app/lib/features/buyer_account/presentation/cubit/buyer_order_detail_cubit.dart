import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import 'package:uuid/uuid.dart';
import '../../../../core/error/failures.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';
import '../../data/repositories/buyer_account_repository.dart';

class BuyerOrderDetailState extends Equatable {
  final bool isLoading;
  final bool isActing;
  final Failure? failure;
  final BuyerOrder? order;
  final OrderTrackingInfo? tracking;
  final String cancelIdempotencyKey;
  final String returnIdempotencyKey;

  const BuyerOrderDetailState({
    this.isLoading = true,
    this.isActing = false,
    this.failure,
    this.order,
    this.tracking,
    required this.cancelIdempotencyKey,
    required this.returnIdempotencyKey,
  });

  BuyerOrderDetailState copyWith({
    bool? isLoading,
    bool? isActing,
    Failure? failure,
    bool clearFailure = false,
    BuyerOrder? order,
    OrderTrackingInfo? tracking,
    String? cancelIdempotencyKey,
    String? returnIdempotencyKey,
  }) {
    return BuyerOrderDetailState(
      isLoading: isLoading ?? this.isLoading,
      isActing: isActing ?? this.isActing,
      failure: clearFailure ? null : (failure ?? this.failure),
      order: order ?? this.order,
      tracking: tracking ?? this.tracking,
      cancelIdempotencyKey: cancelIdempotencyKey ?? this.cancelIdempotencyKey,
      returnIdempotencyKey: returnIdempotencyKey ?? this.returnIdempotencyKey,
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        isActing,
        failure,
        order,
        tracking,
        cancelIdempotencyKey,
        returnIdempotencyKey,
      ];
}

class BuyerOrderDetailCubit extends Cubit<BuyerOrderDetailState> {
  final BuyerAccountRepository _repository;
  final String orderId;
  final Uuid _uuid;

  BuyerOrderDetailCubit({
    required BuyerAccountRepository repository,
    required this.orderId,
    Uuid uuid = const Uuid(),
  })  : _repository = repository,
        _uuid = uuid,
        super(
          BuyerOrderDetailState(
            cancelIdempotencyKey: uuid.v4(),
            returnIdempotencyKey: uuid.v4(),
          ),
        );

  Future<void> load() async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchOrderDetail(orderId);
    if (isClosed) return;
    await res.fold(
      (f) async => emit(state.copyWith(isLoading: false, failure: f)),
      (order) async {
        final trackRes = await _repository.fetchOrderTracking(orderId);
        if (isClosed) return;
        emit(
          state.copyWith(
            isLoading: false,
            order: order,
            tracking: trackRes.fold((_) => null, (t) => t),
          ),
        );
      },
    );
  }

  /// Holds [BuyerOrderDetailState.cancelIdempotencyKey] stable across retries;
  /// rotates only after a successful cancellation.
  Future<Either<Failure, void>> cancelOrder({String? reason}) async {
    if (state.isActing) return right(null);
    emit(state.copyWith(isActing: true));
    final res = await _repository.cancelOrder(
      id: orderId,
      idempotencyKey: state.cancelIdempotencyKey,
      reason: reason,
    );
    if (isClosed) return res;
    if (res.isRight()) {
      emit(
        state.copyWith(
          isActing: false,
          cancelIdempotencyKey: _uuid.v4(),
        ),
      );
      await load();
    } else {
      emit(state.copyWith(isActing: false));
    }
    return res;
  }

  /// Holds [BuyerOrderDetailState.returnIdempotencyKey] stable across retries;
  /// rotates only after a successful return request.
  Future<Either<Failure, void>> requestReturn() async {
    if (state.isActing) return right(null);
    emit(state.copyWith(isActing: true));
    final res = await _repository.requestReturn(
      id: orderId,
      idempotencyKey: state.returnIdempotencyKey,
    );
    if (isClosed) return res;
    if (res.isRight()) {
      emit(
        state.copyWith(
          isActing: false,
          returnIdempotencyKey: _uuid.v4(),
        ),
      );
      await load();
    } else {
      emit(state.copyWith(isActing: false));
    }
    return res;
  }
}
