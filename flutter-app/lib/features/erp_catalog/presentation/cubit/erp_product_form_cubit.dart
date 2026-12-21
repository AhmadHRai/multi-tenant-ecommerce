import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failures.dart';
import '../../../marketplace/data/repositories/marketplace_repository.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';
import '../../data/repositories/erp_catalog_repository.dart';

class ErpProductFormState extends Equatable {
  final bool isLoading;
  final bool isSaving;
  final bool isUploading;
  final Failure? failure;
  final List<CategoryItem> categories;
  final ProductItem? existingProduct;

  const ErpProductFormState({
    this.isLoading = true,
    this.isSaving = false,
    this.isUploading = false,
    this.failure,
    this.categories = const [],
    this.existingProduct,
  });

  ErpProductFormState copyWith({
    bool? isLoading,
    bool? isSaving,
    bool? isUploading,
    Failure? failure,
    bool clearFailure = false,
    List<CategoryItem>? categories,
    ProductItem? existingProduct,
    bool clearExistingProduct = false,
  }) {
    return ErpProductFormState(
      isLoading: isLoading ?? this.isLoading,
      isSaving: isSaving ?? this.isSaving,
      isUploading: isUploading ?? this.isUploading,
      failure: clearFailure ? null : (failure ?? this.failure),
      categories: categories ?? this.categories,
      existingProduct: clearExistingProduct
          ? null
          : (existingProduct ?? this.existingProduct),
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        isSaving,
        isUploading,
        failure,
        categories,
        existingProduct,
      ];
}

class ErpProductFormCubit extends Cubit<ErpProductFormState> {
  final ErpCatalogRepository _catalogRepo;
  final MarketplaceRepository _marketplaceRepo;

  ErpProductFormCubit({
    required ErpCatalogRepository catalogRepository,
    required MarketplaceRepository marketplaceRepository,
  })  : _catalogRepo = catalogRepository,
        _marketplaceRepo = marketplaceRepository,
        super(const ErpProductFormState());

  Future<void> initialize({
    required String? vendorId,
    String? productId,
    ProductItem? initialProduct,
  }) async {
    emit(
      state.copyWith(
        isLoading: true,
        clearFailure: true,
        existingProduct: initialProduct,
        clearExistingProduct: initialProduct == null,
      ),
    );
    final catRes = await _marketplaceRepo.fetchCategories();
    if (isClosed) return;
    final flatCats = <CategoryItem>[];
    void flatten(List<CategoryItem> list) {
      for (final c in list) {
        flatCats.add(c);
        if (c.children.isNotEmpty) flatten(c.children);
      }
    }

    catRes.fold((_) {}, flatten);

    final targetProductId = (productId != null && productId.isNotEmpty)
        ? productId
        : (initialProduct != null && initialProduct.id.isNotEmpty
            ? initialProduct.id
            : null);

    ProductItem? hydrated = initialProduct;
    Failure? loadFailure;
    if (targetProductId != null) {
      if (vendorId != null && vendorId.isNotEmpty) {
        final detailRes =
            await _catalogRepo.fetchProductById(vendorId, targetProductId);
        if (isClosed) return;
        detailRes.fold(
          (f) {
            if (initialProduct == null) {
              loadFailure = f;
            }
          },
          (p) => hydrated = p,
        );
      } else if (initialProduct == null) {
        loadFailure = const ForbiddenFailure(
          message: 'Active vendor membership required',
        );
      }
    }

    emit(
      state.copyWith(
        isLoading: false,
        clearFailure: loadFailure == null,
        failure: loadFailure,
        categories: flatCats,
        existingProduct: hydrated,
        clearExistingProduct: hydrated == null,
      ),
    );
  }

  Future<Either<Failure, UploadedImageResult>> uploadImage(
    String filePath,
  ) async {
    emit(state.copyWith(isUploading: true));
    final res = await _catalogRepo.uploadImage(filePath);
    if (!isClosed) emit(state.copyWith(isUploading: false));
    return res;
  }

  Future<Either<Failure, ProductItem>> save({
    required String vendorId,
    required UpsertProductRequest request,
    String? productId,
  }) async {
    emit(state.copyWith(isSaving: true));
    final res = await _catalogRepo.upsertProduct(
      vendorId: vendorId,
      productId: productId,
      request: request,
    );
    if (!isClosed) emit(state.copyWith(isSaving: false));
    return res;
  }
}
