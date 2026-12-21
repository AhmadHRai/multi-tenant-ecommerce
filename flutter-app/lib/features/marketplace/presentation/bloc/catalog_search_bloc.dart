import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/models/pagination_meta.dart';
import '../../data/repositories/marketplace_repository.dart';
import '../../domain/entities/catalog_entities.dart';

export '../../data/repositories/marketplace_repository.dart'
    show SearchFilterParams;

abstract class CatalogSearchEvent extends Equatable {
  const CatalogSearchEvent();

  @override
  List<Object?> get props => [];
}

class CatalogSearchFiltersChanged extends CatalogSearchEvent {
  final SearchFilterParams filters;
  final bool debounce;

  const CatalogSearchFiltersChanged(this.filters, {this.debounce = false});

  @override
  List<Object?> get props => [filters.toQueryParameters(), debounce];
}

class CatalogSearchNextPageRequested extends CatalogSearchEvent {
  const CatalogSearchNextPageRequested();
}

class CatalogSearchCategoriesRequested extends CatalogSearchEvent {
  const CatalogSearchCategoriesRequested();
}

class CatalogSearchState extends Equatable {
  final SearchFilterParams filters;
  final List<ProductItem> items;
  final PaginationMeta meta;
  final SearchFacets facets;
  final List<CategoryItem> categories;
  final bool isLoading;
  final bool isLoadingMore;
  final Failure? failure;

  const CatalogSearchState({
    this.filters = const SearchFilterParams(),
    this.items = const [],
    this.meta = const PaginationMeta(total: 0, page: 1, limit: 20, totalPages: 0),
    this.facets = const SearchFacets(),
    this.categories = const [],
    this.isLoading = false,
    this.isLoadingMore = false,
    this.failure,
  });

  List<CategoryItem> get flatCategories {
    final result = <CategoryItem>[];
    void visit(List<CategoryItem> nodes) {
      for (final node in nodes) {
        result.add(node);
        if (node.children.isNotEmpty) {
          visit(node.children);
        }
      }
    }

    visit(categories);
    return result;
  }

  String? resolveCategoryName(String? identifier) {
    if (identifier == null || identifier.isEmpty) return null;
    for (final cat in flatCategories) {
      if (cat.id == identifier || cat.slug == identifier) {
        return cat.name;
      }
    }
    for (final item in items) {
      if ((item.categoryId == identifier || item.categorySlug == identifier) &&
          item.categoryName != null &&
          item.categoryName!.isNotEmpty) {
        return item.categoryName;
      }
    }
    return null;
  }

  CatalogSearchState copyWith({
    SearchFilterParams? filters,
    List<ProductItem>? items,
    PaginationMeta? meta,
    SearchFacets? facets,
    List<CategoryItem>? categories,
    bool? isLoading,
    bool? isLoadingMore,
    Failure? failure,
    bool clearFailure = false,
  }) {
    return CatalogSearchState(
      filters: filters ?? this.filters,
      items: items ?? this.items,
      meta: meta ?? this.meta,
      facets: facets ?? this.facets,
      categories: categories ?? this.categories,
      isLoading: isLoading ?? this.isLoading,
      isLoadingMore: isLoadingMore ?? this.isLoadingMore,
      failure: clearFailure ? null : (failure ?? this.failure),
    );
  }

  @override
  List<Object?> get props => [
        filters.toQueryParameters(),
        items,
        meta,
        facets,
        categories,
        isLoading,
        isLoadingMore,
        failure,
      ];
}

class CatalogSearchBloc extends Bloc<CatalogSearchEvent, CatalogSearchState> {
  final MarketplaceRepository _repository;

  CatalogSearchBloc(this._repository) : super(const CatalogSearchState()) {
    on<CatalogSearchCategoriesRequested>(
      _onCategoriesRequested,
      transformer: droppable(),
    );
    on<CatalogSearchFiltersChanged>(
      _onFiltersChanged,
      transformer: restartable(),
    );
    on<CatalogSearchNextPageRequested>(
      _onNextPage,
      transformer: droppable(),
    );
  }

  Future<void> _onCategoriesRequested(
    CatalogSearchCategoriesRequested event,
    Emitter<CatalogSearchState> emit,
  ) async {
    final result = await _repository.fetchCategories();
    if (emit.isDone) return;
    result.fold(
      (_) {},
      (categories) => emit(state.copyWith(categories: categories)),
    );
  }

  Future<void> _onFiltersChanged(
    CatalogSearchFiltersChanged event,
    Emitter<CatalogSearchState> emit,
  ) async {
    if (event.debounce) {
      await Future<void>.delayed(const Duration(milliseconds: 300));
      if (emit.isDone) return;
    }
    final resetFilters = event.filters.copyWith(page: 1);
    emit(
      state.copyWith(
        filters: resetFilters,
        isLoading: true,
        clearFailure: true,
      ),
    );

    final result = await _repository.searchProducts(resetFilters);
    if (emit.isDone) return;
    result.fold(
      (failure) => emit(state.copyWith(isLoading: false, failure: failure)),
      (search) => emit(
        state.copyWith(
          items: search.data,
          meta: search.meta,
          facets: search.facets,
          isLoading: false,
        ),
      ),
    );
  }

  Future<void> _onNextPage(
    CatalogSearchNextPageRequested event,
    Emitter<CatalogSearchState> emit,
  ) async {
    if (state.isLoading || state.isLoadingMore || !state.meta.hasNextPage) {
      return;
    }
    final nextFilters = state.filters.copyWith(page: state.meta.page + 1);
    emit(state.copyWith(isLoadingMore: true));

    final result = await _repository.searchProducts(nextFilters);
    if (emit.isDone) return;
    result.fold(
      (failure) => emit(state.copyWith(isLoadingMore: false, failure: failure)),
      (search) => emit(
        state.copyWith(
          filters: nextFilters,
          items: [...state.items, ...search.data],
          meta: search.meta,
          facets: search.facets,
          isLoadingMore: false,
        ),
      ),
    );
  }
}
