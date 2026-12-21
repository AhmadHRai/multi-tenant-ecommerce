import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/models/paginated_response.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../domain/entities/catalog_entities.dart';

class PublicVendorCard extends ProductVendorInfo {
  final String? description;
  final String? bannerUrl;
  final String themeName;

  const PublicVendorCard({
    required super.id,
    required super.name,
    required super.slug,
    super.logoUrl,
    this.description,
    this.bannerUrl,
    this.themeName = 'default',
  });

  factory PublicVendorCard.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'PublicVendorCard');
    final theme = r.optMap('theme');
    final themeName = theme != null
        ? (JsonReader(theme, 'PublicVendorCard.theme').optString('themeName') ??
            'default')
        : (r.optString('themeName') ?? 'default');
    return PublicVendorCard(
      id: r.reqString('id'),
      name: r.reqString('name'),
      slug: r.reqString('slug'),
      logoUrl: r.optString('logoUrl'),
      description: r.optString('description'),
      bannerUrl: r.optString('bannerUrl'),
      themeName: themeName,
    );
  }
}

class SearchFilterParams {
  final String? query;
  final String? categorySlug;
  final String? vendorId;
  final double? minPrice;
  final double? maxPrice;
  final double? minRating;
  final bool? inStock;
  final String? collection;
  final String sort;
  final Map<String, String> attributes;
  final int page;
  final int limit;

  const SearchFilterParams({
    this.query,
    this.categorySlug,
    this.vendorId,
    this.minPrice,
    this.maxPrice,
    this.minRating,
    this.inStock,
    this.collection,
    this.sort = 'relevance',
    this.attributes = const {},
    this.page = 1,
    this.limit = 20,
  });

  Map<String, dynamic> toQueryParameters() {
    final params = <String, dynamic>{
      'sort': sort,
      'page': page,
      'limit': limit,
    };
    if (query != null && query!.trim().isNotEmpty) params['q'] = query!.trim();
    if (categorySlug != null && categorySlug!.isNotEmpty) {
      params['category'] = categorySlug;
    }
    if (vendorId != null && vendorId!.isNotEmpty) params['vendorId'] = vendorId;
    if (minPrice != null) params['minPrice'] = minPrice;
    if (maxPrice != null) params['maxPrice'] = maxPrice;
    if (minRating != null) params['rating'] = minRating;
    if (inStock == true) params['inStock'] = true;
    if (collection != null && collection!.isNotEmpty) {
      params['collection'] = collection;
    }
    for (final entry in attributes.entries) {
      if (entry.value.isNotEmpty) {
        params['attr_${entry.key}'] = entry.value;
      }
    }
    return params;
  }

  SearchFilterParams copyWith({
    String? query,
    bool clearQuery = false,
    String? categorySlug,
    bool clearCategory = false,
    String? vendorId,
    bool clearVendor = false,
    double? minPrice,
    bool clearMinPrice = false,
    double? maxPrice,
    bool clearMaxPrice = false,
    double? minRating,
    bool clearMinRating = false,
    bool? inStock,
    String? collection,
    String? sort,
    Map<String, String>? attributes,
    int? page,
    int? limit,
  }) {
    return SearchFilterParams(
      query: clearQuery ? null : (query ?? this.query),
      categorySlug: clearCategory ? null : (categorySlug ?? this.categorySlug),
      vendorId: clearVendor ? null : (vendorId ?? this.vendorId),
      minPrice: clearMinPrice ? null : (minPrice ?? this.minPrice),
      maxPrice: clearMaxPrice ? null : (maxPrice ?? this.maxPrice),
      minRating: clearMinRating ? null : (minRating ?? this.minRating),
      inStock: inStock ?? this.inStock,
      collection: collection ?? this.collection,
      sort: sort ?? this.sort,
      attributes: attributes ?? this.attributes,
      page: page ?? this.page,
      limit: limit ?? this.limit,
    );
  }
}

class MarketplaceRepository {
  final Dio _dio;

  const MarketplaceRepository(this._dio);

  Future<Either<Failure, List<CategoryItem>>> fetchCategories() {
    return guardRepositoryCall(() async {
      final res = await _dio.get<List<dynamic>>(ApiEndpoints.categories);
      return JsonReader.requireObjectList<CategoryItem>(
        res.data,
        context: 'MarketplaceRepository.fetchCategories',
        parser: CategoryItem.fromJson,
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<ProductItem>>> fetchProducts({
    int page = 1,
    int limit = 20,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.products,
        queryParameters: <String, dynamic>{
          'page': page,
          'limit': limit,
        },
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'MarketplaceRepository.fetchProducts',
        ),
        ProductItem.fromJson,
      );
    });
  }

  Future<Either<Failure, ProductItem>> fetchProductById(String id) {
    return guardRepositoryCall(() async {
      final res =
          await _dio.get<Map<String, dynamic>>(ApiEndpoints.productById(id));
      return ProductItem.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'MarketplaceRepository.fetchProductById',
        ),
      );
    });
  }

  Future<Either<Failure, SearchResult>> searchProducts(
    SearchFilterParams params,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.search,
        queryParameters: params.toQueryParameters(),
      );
      return SearchResult.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'MarketplaceRepository.searchProducts',
        ),
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<PublicVendorCard>>> fetchVendors({
    int page = 1,
    int limit = 12,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendors,
        queryParameters: <String, dynamic>{'page': page, 'limit': limit},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'MarketplaceRepository.fetchVendors',
        ),
        PublicVendorCard.fromJson,
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<ReviewItem>>> fetchProductReviews(
    String productId, {
    int page = 1,
    int limit = 10,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.productReviews(productId),
        queryParameters: <String, dynamic>{'page': page, 'limit': limit},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'MarketplaceRepository.fetchProductReviews',
        ),
        ReviewItem.fromJson,
      );
    });
  }

  Future<Either<Failure, ReviewEligibility>> fetchReviewEligibility(
    String productId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.reviewEligibility(productId),
      );
      return ReviewEligibility.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'MarketplaceRepository.fetchReviewEligibility',
        ),
      );
    });
  }

  Future<Either<Failure, ReviewItem>> submitReview({
    required String productId,
    required String orderItemId,
    required int rating,
    String? title,
    String? body,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.reviews,
        data: <String, dynamic>{
          'productId': productId,
          'orderItemId': orderItemId,
          'rating': rating,
          if (title != null && title.trim().isNotEmpty) 'title': title.trim(),
          if (body != null && body.trim().isNotEmpty) 'body': body.trim(),
        },
      );
      return ReviewItem.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'MarketplaceRepository.submitReview',
        ),
      );
    });
  }

  static ProductItem? parseWishlistItem(Map<String, dynamic> item) {
    final variantJson = item['variant'];
    if (variantJson is Map<String, dynamic>) {
      final productJson = variantJson['product'];
      if (productJson is Map<String, dynamic>) {
        final variant = ProductVariantItem.fromJson(variantJson);
        final product = ProductItem.fromJson(productJson);
        return ProductItem(
          id: product.id,
          vendorId: product.vendorId,
          categoryId: product.categoryId,
          title: product.title,
          description: product.description,
          specifications: product.specifications,
          status: product.status,
          moderationReason: product.moderationReason,
          moderatedAt: product.moderatedAt,
          basePrice: product.basePrice,
          avgRating: product.avgRating,
          reviewCount: product.reviewCount,
          fastDelivery: product.fastDelivery,
          freeShipping: product.freeShipping,
          images: product.images,
          variants: [variant],
          vendor: product.vendor,
          categoryName: product.categoryName,
          categorySlug: product.categorySlug,
        );
      }
    }
    final productJson = item['product'];
    if (productJson is Map<String, dynamic>) {
      return ProductItem.fromJson(productJson);
    }
    return null;
  }

  Future<Either<Failure, List<ProductItem>>> fetchWishlist() {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.wishlist,
        queryParameters: const <String, dynamic>{'page': 1, 'limit': 100},
      );
      final map = JsonReader.requireMap(
        res.data,
        context: 'MarketplaceRepository.fetchWishlist',
      );
      final r = JsonReader(map, 'WishlistResponse');
      final rawItems = r.reqList<Map<String, dynamic>>('data', (m) => m);
      final products = <ProductItem>[];
      for (final item in rawItems) {
        final parsed = parseWishlistItem(item);
        if (parsed != null) {
          products.add(parsed);
        }
      }
      return products;
    });
  }

  Future<Either<Failure, void>> addToWishlist(String productVariantId) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.wishlist,
        data: <String, dynamic>{'productVariantId': productVariantId},
      );
    });
  }

  Future<Either<Failure, void>> removeFromWishlist(String productVariantId) {
    return guardRepositoryCall(() async {
      await _dio.delete<void>(ApiEndpoints.wishlistVariant(productVariantId));
    });
  }
}
