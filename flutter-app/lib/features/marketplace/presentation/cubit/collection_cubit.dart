import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../data/repositories/marketplace_repository.dart';
import '../../domain/entities/catalog_entities.dart';

enum CollectionType {
  hotDeals,
  featured,
  newArrivals,
}

class CollectionState extends Equatable {
  final bool isLoading;
  final bool isLoadingMore;
  final bool hasMore;
  final int page;
  final Failure? failure;
  final List<ProductItem> products;

  const CollectionState({
    this.isLoading = true,
    this.isLoadingMore = false,
    this.hasMore = false,
    this.page = 1,
    this.failure,
    this.products = const [],
  });

  CollectionState copyWith({
    bool? isLoading,
    bool? isLoadingMore,
    bool? hasMore,
    int? page,
    Failure? failure,
    bool clearFailure = false,
    List<ProductItem>? products,
  }) {
    return CollectionState(
      isLoading: isLoading ?? this.isLoading,
      isLoadingMore: isLoadingMore ?? this.isLoadingMore,
      hasMore: hasMore ?? this.hasMore,
      page: page ?? this.page,
      failure: clearFailure ? null : (failure ?? this.failure),
      products: products ?? this.products,
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        isLoadingMore,
        hasMore,
        page,
        failure,
        products,
      ];
}

class CollectionCubit extends Cubit<CollectionState> {
  final MarketplaceRepository _repository;
  final CollectionType type;

  CollectionCubit({
    required MarketplaceRepository repository,
    required this.type,
  })  : _repository = repository,
        super(const CollectionState());

  String get _sortParam => switch (type) {
        CollectionType.featured => 'rating',
        CollectionType.newArrivals => 'newest',
        CollectionType.hotDeals => 'newest',
      };

  String get _collectionParam => switch (type) {
        CollectionType.featured => 'featured',
        CollectionType.newArrivals => 'new_arrivals',
        CollectionType.hotDeals => 'hot_deals',
      };

  Future<void> load() async {
    emit(const CollectionState(isLoading: true));
    final res = await _repository.searchProducts(
      SearchFilterParams(
        collection: _collectionParam,
        sort: _sortParam,
        page: 1,
        limit: type == CollectionType.hotDeals ? 40 : 20,
      ),
    );
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (result) {
        final items = switch (type) {
          CollectionType.hotDeals => result.data
              .where((p) => p.isInStock && p.hasGenuineDiscount)
              .toList(growable: false),
          CollectionType.featured => result.data
              .where((p) => p.isInStock)
              .toList(growable: false),
          CollectionType.newArrivals => result.data,
        };
        emit(
          state.copyWith(
            isLoading: false,
            products: items,
            page: result.meta.page,
            hasMore: result.meta.hasNextPage,
          ),
        );
      },
    );
  }

  Future<void> loadMore() async {
    if (state.isLoading || state.isLoadingMore || !state.hasMore) return;
    emit(state.copyWith(isLoadingMore: true));
    final nextPage = state.page + 1;
    final res = await _repository.searchProducts(
      SearchFilterParams(
        collection: _collectionParam,
        sort: _sortParam,
        page: nextPage,
        limit: 20,
      ),
    );
    if (isClosed) return;
    res.fold(
      (_) => emit(state.copyWith(isLoadingMore: false)),
      (result) {
        final incoming = switch (type) {
          CollectionType.hotDeals => result.data
              .where((p) => p.isInStock && p.hasGenuineDiscount),
          CollectionType.featured =>
            result.data.where((p) => p.isInStock),
          CollectionType.newArrivals => result.data,
        };
        final seen = state.products.map((p) => p.id).toSet();
        final merged = [
          ...state.products,
          for (final p in incoming)
            if (seen.add(p.id)) p,
        ];
        emit(
          state.copyWith(
            isLoadingMore: false,
            products: merged,
            page: result.meta.page,
            hasMore: result.meta.hasNextPage,
          ),
        );
      },
    );
  }
}

class StoresDirectoryState extends Equatable {
  final bool isLoading;
  final Failure? failure;
  final String query;
  final List<PublicVendorCard> vendors;

  const StoresDirectoryState({
    this.isLoading = true,
    this.failure,
    this.query = '',
    this.vendors = const [],
  });

  List<PublicVendorCard> get filteredVendors {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) return vendors;
    return vendors
        .where(
          (v) =>
              v.name.toLowerCase().contains(q) ||
              (v.description ?? '').toLowerCase().contains(q),
        )
        .toList(growable: false);
  }

  StoresDirectoryState copyWith({
    bool? isLoading,
    Failure? failure,
    bool clearFailure = false,
    String? query,
    List<PublicVendorCard>? vendors,
  }) {
    return StoresDirectoryState(
      isLoading: isLoading ?? this.isLoading,
      failure: clearFailure ? null : (failure ?? this.failure),
      query: query ?? this.query,
      vendors: vendors ?? this.vendors,
    );
  }

  @override
  List<Object?> get props => [isLoading, failure, query, vendors];
}

class StoresDirectoryCubit extends Cubit<StoresDirectoryState> {
  final MarketplaceRepository _repository;

  StoresDirectoryCubit(this._repository) : super(const StoresDirectoryState());

  Future<void> load() async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchVendors(limit: 50);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, vendors: page.data)),
    );
  }

  void setQuery(String query) => emit(state.copyWith(query: query));
}
