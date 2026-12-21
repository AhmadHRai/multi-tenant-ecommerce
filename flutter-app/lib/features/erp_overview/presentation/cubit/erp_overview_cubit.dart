import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../data/repositories/erp_analytics_repository.dart';

class ErpOverviewState extends Equatable {
  final bool isLoading;
  final Failure? failure;
  final String range;
  final String? loadedVendorId;
  final ErpAnalyticsOverview? overview;
  final List<SalesSeriesPoint> series;
  final List<TopProductMetric> topProducts;
  final List<ReorderQueueItem> reorderQueue;

  const ErpOverviewState({
    this.isLoading = false,
    this.failure,
    this.range = '30d',
    this.loadedVendorId,
    this.overview,
    this.series = const [],
    this.topProducts = const [],
    this.reorderQueue = const [],
  });

  ErpOverviewState copyWith({
    bool? isLoading,
    Failure? failure,
    bool clearFailure = false,
    String? range,
    String? loadedVendorId,
    ErpAnalyticsOverview? overview,
    bool clearOverview = false,
    List<SalesSeriesPoint>? series,
    List<TopProductMetric>? topProducts,
    List<ReorderQueueItem>? reorderQueue,
  }) {
    return ErpOverviewState(
      isLoading: isLoading ?? this.isLoading,
      failure: clearFailure ? null : (failure ?? this.failure),
      range: range ?? this.range,
      loadedVendorId: loadedVendorId ?? this.loadedVendorId,
      overview: clearOverview ? null : (overview ?? this.overview),
      series: series ?? this.series,
      topProducts: topProducts ?? this.topProducts,
      reorderQueue: reorderQueue ?? this.reorderQueue,
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        failure,
        range,
        loadedVendorId,
        overview,
        series,
        topProducts,
        reorderQueue,
      ];
}

class ErpOverviewCubit extends Cubit<ErpOverviewState> {
  final ErpAnalyticsRepository _repository;
  int _requestSeq = 0;

  ErpOverviewCubit(this._repository) : super(const ErpOverviewState());

  Future<void> load(String vendorId, {String? range}) async {
    final seq = ++_requestSeq;
    final targetRange = range ?? state.range;
    final switchingVendor = state.loadedVendorId != vendorId;
    emit(
      state.copyWith(
        isLoading: true,
        clearFailure: true,
        range: targetRange,
        loadedVendorId: vendorId,
        clearOverview: switchingVendor,
        series: switchingVendor ? const [] : null,
        topProducts: switchingVendor ? const [] : null,
        reorderQueue: switchingVendor ? const [] : null,
      ),
    );

    final to = DateTime.now().toUtc();
    final days = switch (targetRange) {
      '7d' => 7,
      '90d' => 90,
      '1y' => 365,
      _ => 30,
    };
    final from = to.subtract(Duration(days: days));
    final granularity = targetRange == '1y' ? 'month' : 'day';

    final (ovRes, seriesRes, topRes, reorderRes) = await (
      _repository.fetchOverview(vendorId, from: from, to: to),
      _repository.fetchSalesSeries(
        vendorId,
        from: from,
        to: to,
        granularity: granularity,
      ),
      _repository.fetchTopProducts(vendorId, from: from, to: to),
      _repository.fetchReorderQueue(vendorId),
    ).wait;

    if (isClosed || seq != _requestSeq) return;

    ovRes.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (overview) => emit(
        state.copyWith(
          isLoading: false,
          overview: overview,
          series: seriesRes.fold((_) => const [], (s) => s),
          topProducts: topRes.fold((_) => const [], (p) => p.data),
          reorderQueue: reorderRes.fold((_) => const [], (p) => p.data),
        ),
      ),
    );
  }
}
