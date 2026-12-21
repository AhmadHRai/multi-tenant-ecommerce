import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failures.dart';
import '../../data/repositories/marketplace_repository.dart';
import '../../domain/entities/catalog_entities.dart';

class ProductDetailState extends Equatable {
  final bool isLoading;
  final Failure? failure;
  final ProductItem? product;
  final ProductVariantItem? selectedVariant;
  final int quantity;
  final int imageIndex;
  final List<ReviewItem> reviews;
  final ReviewEligibility? eligibility;
  final bool isAddingToCart;

  const ProductDetailState({
    this.isLoading = true,
    this.failure,
    this.product,
    this.selectedVariant,
    this.quantity = 1,
    this.imageIndex = 0,
    this.reviews = const [],
    this.eligibility,
    this.isAddingToCart = false,
  });

  List<ProductImageItem> get activeImages {
    final p = product;
    if (p == null) return const [];
    final vId = selectedVariant?.id;
    if (vId != null) {
      final variantImages =
          p.images.where((img) => img.variantId == vId).toList(growable: false);
      if (variantImages.isNotEmpty) return variantImages;
    }
    return p.images;
  }

  Map<String, List<String>> get attributeOptions {
    final p = product;
    if (p == null) return const {};
    final map = <String, Set<String>>{};
    for (final v in p.variants) {
      for (final e in v.attributes.entries) {
        map.putIfAbsent(e.key, () => <String>{}).add(e.value);
      }
    }
    return {
      for (final e in map.entries) e.key: e.value.toList(growable: false),
    };
  }

  ProductDetailState copyWith({
    bool? isLoading,
    Failure? failure,
    bool clearFailure = false,
    ProductItem? product,
    ProductVariantItem? selectedVariant,
    int? quantity,
    int? imageIndex,
    List<ReviewItem>? reviews,
    ReviewEligibility? eligibility,
    bool? isAddingToCart,
  }) {
    return ProductDetailState(
      isLoading: isLoading ?? this.isLoading,
      failure: clearFailure ? null : (failure ?? this.failure),
      product: product ?? this.product,
      selectedVariant: selectedVariant ?? this.selectedVariant,
      quantity: quantity ?? this.quantity,
      imageIndex: imageIndex ?? this.imageIndex,
      reviews: reviews ?? this.reviews,
      eligibility: eligibility ?? this.eligibility,
      isAddingToCart: isAddingToCart ?? this.isAddingToCart,
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        failure,
        product,
        selectedVariant,
        quantity,
        imageIndex,
        reviews,
        eligibility,
        isAddingToCart,
      ];
}

class ProductDetailCubit extends Cubit<ProductDetailState> {
  final MarketplaceRepository _repository;

  ProductDetailCubit(this._repository) : super(const ProductDetailState());

  Future<void> load(String productId, {required bool isAuthenticated}) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchProductById(productId);
    if (isClosed) return;
    await res.fold(
      (f) async => emit(state.copyWith(isLoading: false, failure: f)),
      (product) async {
        emit(
          state.copyWith(
            isLoading: false,
            product: product,
            selectedVariant: product.defaultVariant,
            quantity: 1,
            imageIndex: 0,
          ),
        );
        await refreshReviews(product.id, isAuthenticated: isAuthenticated);
      },
    );
  }

  Future<void> refreshReviews(
    String productId, {
    required bool isAuthenticated,
  }) async {
    final reviewsRes = await _repository.fetchProductReviews(productId);
    if (isClosed) return;
    reviewsRes.fold(
      (_) {},
      (page) => emit(state.copyWith(reviews: page.data)),
    );
    if (isAuthenticated) {
      final eligRes = await _repository.fetchReviewEligibility(productId);
      if (isClosed) return;
      eligRes.fold(
        (_) {},
        (e) => emit(state.copyWith(eligibility: e)),
      );
    }
  }

  void selectAttribute(String key, String value) {
    final p = state.product;
    if (p == null) return;
    final desired = Map<String, String>.from(
      state.selectedVariant?.attributes ?? const {},
    )..[key] = value;

    final match = p.variants.where((v) {
      for (final e in desired.entries) {
        if (v.attributes[e.key] != e.value) return false;
      }
      return true;
    }).firstOrNull ??
        p.variants.where((v) => v.attributes[key] == value).firstOrNull;

    if (match != null) {
      final maxStock = match.trackInventory
          ? (match.stock > 0 ? match.stock : 1)
          : 99;
      final clampedQty = state.quantity.clamp(1, maxStock);
      emit(
        state.copyWith(
          selectedVariant: match,
          quantity: clampedQty,
          imageIndex: 0,
        ),
      );
    }
  }

  void selectVariant(ProductVariantItem variant) {
    final maxStock = variant.trackInventory
        ? (variant.stock > 0 ? variant.stock : 1)
        : 99;
    final clampedQty = state.quantity.clamp(1, maxStock);
    emit(
      state.copyWith(
        selectedVariant: variant,
        quantity: clampedQty,
        imageIndex: 0,
      ),
    );
  }

  void setQuantity(int qty) {
    final v = state.selectedVariant;
    final maxStock =
        v != null && v.trackInventory ? (v.stock > 0 ? v.stock : 1) : 99;
    emit(state.copyWith(quantity: qty.clamp(1, maxStock)));
  }

  void setImageIndex(int index) => emit(state.copyWith(imageIndex: index));

  void setAddingToCart(bool value) =>
      emit(state.copyWith(isAddingToCart: value));

  Future<Either<Failure, ReviewItem>> submitReview({
    required String productId,
    required String orderItemId,
    required int rating,
    required bool isAuthenticated,
    String? title,
    String? body,
  }) async {
    final res = await _repository.submitReview(
      productId: productId,
      orderItemId: orderItemId,
      rating: rating,
      title: title,
      body: body,
    );
    if (res.isRight() && !isClosed) {
      await refreshReviews(productId, isAuthenticated: isAuthenticated);
    }
    return res;
  }
}
