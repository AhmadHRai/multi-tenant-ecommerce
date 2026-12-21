import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../data/repositories/marketplace_repository.dart';
import '../../domain/entities/catalog_entities.dart';

class WishlistState extends Equatable {
  final List<ProductItem> items;
  final Set<String> productIds;
  final Map<String, String> variantIdByProductId;
  final bool isLoading;

  const WishlistState({
    this.items = const [],
    this.productIds = const {},
    this.variantIdByProductId = const {},
    this.isLoading = false,
  });

  bool contains(String productId) => productIds.contains(productId);

  @override
  List<Object?> get props => [
        items,
        productIds,
        variantIdByProductId,
        isLoading,
      ];
}

class WishlistCubit extends Cubit<WishlistState> {
  final MarketplaceRepository _repository;

  WishlistCubit(this._repository) : super(const WishlistState());

  Future<void> load() async {
    emit(WishlistState(
      items: state.items,
      productIds: state.productIds,
      variantIdByProductId: state.variantIdByProductId,
      isLoading: true,
    ));
    final result = await _repository.fetchWishlist();
    if (isClosed) return;
    result.fold(
      (_) => emit(WishlistState(
        items: state.items,
        productIds: state.productIds,
        variantIdByProductId: state.variantIdByProductId,
        isLoading: false,
      )),
      (products) {
        final variantMap = <String, String>{};
        for (final p in products) {
          final vId = p.defaultVariant?.id;
          if (vId != null && vId.isNotEmpty) {
            variantMap[p.id] = vId;
          }
        }
        emit(
          WishlistState(
            items: products,
            productIds: products.map((p) => p.id).toSet(),
            variantIdByProductId: variantMap,
            isLoading: false,
          ),
        );
      },
    );
  }

  Future<bool> toggle(ProductItem product) async {
    final exists = state.contains(product.id);
    if (exists) {
      final variantId =
          state.variantIdByProductId[product.id] ?? product.defaultVariant?.id;
      if (variantId == null || variantId.isEmpty) return false;
      final res = await _repository.removeFromWishlist(variantId);
      if (isClosed) return res.isRight();
      return res.fold((_) => false, (_) {
        final nextItems =
            state.items.where((p) => p.id != product.id).toList(growable: false);
        final nextMap = Map<String, String>.from(state.variantIdByProductId)
          ..remove(product.id);
        emit(WishlistState(
          items: nextItems,
          productIds: nextItems.map((p) => p.id).toSet(),
          variantIdByProductId: nextMap,
        ));
        return true;
      });
    } else {
      final variantId = product.defaultVariant?.id;
      if (variantId == null || variantId.isEmpty) return false;
      final res = await _repository.addToWishlist(variantId);
      if (isClosed) return res.isRight();
      return res.fold((_) => false, (_) {
        final nextItems = [product, ...state.items];
        final nextMap = Map<String, String>.from(state.variantIdByProductId)
          ..[product.id] = variantId;
        emit(WishlistState(
          items: nextItems,
          productIds: nextItems.map((p) => p.id).toSet(),
          variantIdByProductId: nextMap,
        ));
        return true;
      });
    }
  }

  void clear() => emit(const WishlistState());
}
