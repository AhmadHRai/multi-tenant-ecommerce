import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../data/repositories/marketplace_repository.dart';
import '../../domain/entities/catalog_entities.dart';

export '../../data/repositories/marketplace_repository.dart'
    show PublicVendorCard;

class MarketplaceHomeState extends Equatable {
  final bool isLoading;
  final Failure? failure;
  final List<CategoryItem> categories;
  final List<ProductItem> featuredProducts;
  final List<ProductItem> hotDeals;
  final List<ProductItem> newArrivals;
  final List<PublicVendorCard> vendors;

  const MarketplaceHomeState({
    this.isLoading = true,
    this.failure,
    this.categories = const [],
    this.featuredProducts = const [],
    this.hotDeals = const [],
    this.newArrivals = const [],
    this.vendors = const [],
  });

  @override
  List<Object?> get props => [
        isLoading,
        failure,
        categories,
        featuredProducts,
        hotDeals,
        newArrivals,
        vendors,
      ];
}

class MarketplaceHomeCubit extends Cubit<MarketplaceHomeState> {
  final MarketplaceRepository _repository;

  MarketplaceHomeCubit(this._repository) : super(const MarketplaceHomeState());

  Future<void> load() async {
    emit(const MarketplaceHomeState(isLoading: true));
    final (catRes, topRes, hotRes, newRes, vendorRes) = await (
      _repository.fetchCategories(),
      _repository.searchProducts(
        const SearchFilterParams(
          collection: 'featured',
          sort: 'rating',
          limit: 12,
        ),
      ),
      _repository.searchProducts(
        const SearchFilterParams(
          collection: 'hot_deals',
          sort: 'newest',
          limit: 12,
        ),
      ),
      _repository.searchProducts(
        const SearchFilterParams(sort: 'newest', limit: 12),
      ),
      _repository.fetchVendors(limit: 10),
    ).wait;
    if (isClosed) return;

    Failure? firstFailure;
    final categories = catRes.fold(
      (f) {
        firstFailure ??= f;
        return const <CategoryItem>[];
      },
      (v) => v,
    );
    final topRated = topRes.fold(
      (f) {
        firstFailure ??= f;
        return const <ProductItem>[];
      },
      (v) => v.data.where((p) => p.isInStock).toList(growable: false),
    );
    final hotDeals = hotRes.fold(
      (f) {
        firstFailure ??= f;
        return const <ProductItem>[];
      },
      (v) => v.data
          .where((p) => p.isInStock && p.hasGenuineDiscount)
          .toList(growable: false),
    );
    final newest = newRes.fold(
      (f) {
        firstFailure ??= f;
        return const <ProductItem>[];
      },
      (v) => v.data,
    );
    final vendors = vendorRes.fold(
      (f) {
        firstFailure ??= f;
        return const <PublicVendorCard>[];
      },
      (v) => v.data,
    );

    emit(
      MarketplaceHomeState(
        isLoading: false,
        failure: topRated.isEmpty && newest.isEmpty ? firstFailure : null,
        categories: categories,
        featuredProducts: topRated,
        hotDeals: hotDeals,
        newArrivals: newest,
        vendors: vendors,
      ),
    );
  }
}
