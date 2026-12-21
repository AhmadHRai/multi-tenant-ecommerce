import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/storage/app_preferences.dart';
import '../../data/repositories/marketplace_repository.dart';
import '../../domain/entities/catalog_entities.dart';

class CompareState extends Equatable {
  final List<String> productIds;
  final List<ProductItem> products;
  final bool isLoading;

  const CompareState({
    this.productIds = const [],
    this.products = const [],
    this.isLoading = false,
  });

  bool contains(String id) => productIds.contains(id);

  @override
  List<Object?> get props => [productIds, products, isLoading];
}

class CompareCubit extends Cubit<CompareState> {
  static const int maxItems = 4;

  final AppPreferences _prefs;
  final MarketplaceRepository _repository;

  CompareCubit({
    required AppPreferences prefs,
    required MarketplaceRepository repository,
  })  : _prefs = prefs,
        _repository = repository,
        super(CompareState(productIds: prefs.getCompareProductIds()));

  Future<bool> toggle(String productId) async {
    final current = List<String>.from(state.productIds);
    if (current.contains(productId)) {
      current.remove(productId);
    } else {
      if (current.length >= maxItems) return false;
      current.add(productId);
    }
    await _prefs.setCompareProductIds(current);
    if (isClosed) return true;
    emit(
      CompareState(
        productIds: current,
        products: state.products
            .where((p) => current.contains(p.id))
            .toList(growable: false),
      ),
    );
    return true;
  }

  Future<void> loadProducts() async {
    if (state.productIds.isEmpty) {
      emit(const CompareState());
      return;
    }
    emit(CompareState(
      productIds: state.productIds,
      products: state.products,
      isLoading: true,
    ));
    final ids = List<String>.from(state.productIds);
    final results = await Future.wait(
      ids.map((id) => _repository.fetchProductById(id)),
    );
    if (isClosed) return;
    final loaded = <ProductItem>[];
    final keptIds = <String>[];
    for (var i = 0; i < ids.length; i++) {
      final id = ids[i];
      results[i].fold(
        (failure) {
          if (failure is! NotFoundFailure) {
            keptIds.add(id);
          }
        },
        (product) {
          keptIds.add(product.id);
          loaded.add(product);
        },
      );
    }
    if (keptIds.length != ids.length) {
      await _prefs.setCompareProductIds(keptIds);
      if (isClosed) return;
    }
    emit(CompareState(
      productIds: keptIds,
      products: loaded,
      isLoading: false,
    ));
  }

  Future<void> clear() async {
    await _prefs.setCompareProductIds(const []);
    if (isClosed) return;
    emit(const CompareState());
  }
}
