import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/models/money.dart';
import '../../../../core/models/paginated_response.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';

class UploadedImageResult {
  final String url;
  final String thumbUrl;

  const UploadedImageResult({required this.url, required this.thumbUrl});
}

class UpsertProductVariantRequest {
  final String? id;
  final String sku;
  final Money price;
  final Money? compareAtPrice;
  final Money costPrice;
  final String? barcode;
  final bool trackInventory;
  final Map<String, String> attributes;
  final int stock;
  final bool isDefault;

  const UpsertProductVariantRequest({
    this.id,
    required this.sku,
    required this.price,
    this.compareAtPrice,
    required this.costPrice,
    this.barcode,
    this.trackInventory = true,
    this.attributes = const {},
    required this.stock,
    required this.isDefault,
  });

  Map<String, dynamic> toJson() => {
        if (id != null && id!.isNotEmpty) 'id': id,
        'sku': sku,
        'price': price.toDecimalString(),
        if (compareAtPrice != null)
          'compareAtPrice': compareAtPrice!.toDecimalString(),
        'costPrice': costPrice.toDecimalString(),
        if (barcode != null && barcode!.isNotEmpty) 'barcode': barcode,
        'trackInventory': trackInventory,
        if (attributes.isNotEmpty) 'attributes': attributes,
        'stock': stock,
        'isDefault': isDefault,
      };
}

class UpsertProductImageRequest {
  final String url;
  final int order;

  const UpsertProductImageRequest({
    required this.url,
    required this.order,
  });

  Map<String, dynamic> toJson() => {
        'url': url,
        'order': order,
      };
}

class UpsertProductRequest {
  final String title;
  final String description;
  final String? specifications;
  final String categoryId;
  final String? status;
  final bool fastDelivery;
  final bool freeShipping;
  final List<UpsertProductVariantRequest> variants;
  final List<UpsertProductImageRequest> images;

  const UpsertProductRequest({
    required this.title,
    required this.description,
    this.specifications,
    required this.categoryId,
    this.status,
    required this.fastDelivery,
    required this.freeShipping,
    required this.variants,
    required this.images,
  });

  Map<String, dynamic> toJson() => {
        'title': title,
        'description': description,
        if (specifications != null && specifications!.isNotEmpty)
          'specifications': specifications,
        'categoryId': categoryId,
        if (status != null && status!.isNotEmpty) 'status': status,
        'fastDelivery': fastDelivery,
        'freeShipping': freeShipping,
        'variants': variants.map((v) => v.toJson()).toList(growable: false),
        'images': images.map((img) => img.toJson()).toList(growable: false),
      };
}

class ErpCatalogRepository {
  final Dio _dio;

  const ErpCatalogRepository(this._dio);

  Future<Either<Failure, PaginatedResponse<ProductItem>>> fetchVendorProducts(
    String vendorId, {
    int page = 1,
    int limit = 100,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorProducts(vendorId),
        queryParameters: <String, dynamic>{
          'page': page,
          'limit': limit,
        },
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpCatalogRepository.fetchVendorProducts',
        ),
        ProductItem.fromJson,
      );
    });
  }

  Future<Either<Failure, ProductItem>> fetchProductById(
    String vendorId,
    String productId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorProductById(vendorId, productId),
      );
      return ProductItem.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpCatalogRepository.fetchProductById',
        ),
      );
    });
  }

  Future<Either<Failure, ProductItem>> createProduct(
    String vendorId,
    UpsertProductRequest request,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.vendorProducts(vendorId),
        data: request.toJson(),
      );
      return ProductItem.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpCatalogRepository.createProduct',
        ),
      );
    });
  }

  Future<Either<Failure, ProductItem>> updateProduct(
    String vendorId,
    String productId,
    Map<String, dynamic> payload,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.put<Map<String, dynamic>>(
        ApiEndpoints.vendorProductById(vendorId, productId),
        data: payload,
      );
      return ProductItem.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpCatalogRepository.updateProduct',
        ),
      );
    });
  }

  Future<Either<Failure, ProductItem>> upsertProduct({
    required String vendorId,
    String? productId,
    required UpsertProductRequest request,
  }) {
    if (productId != null && productId.isNotEmpty) {
      return updateProduct(vendorId, productId, request.toJson());
    }
    return createProduct(vendorId, request);
  }

  Future<Either<Failure, void>> deleteProduct(
    String vendorId,
    String productId,
  ) {
    return guardRepositoryCall(() async {
      await _dio.delete<void>(
        ApiEndpoints.vendorProductById(vendorId, productId),
      );
    });
  }

  Future<Either<Failure, UploadedImageResult>> uploadImage(String filePath) {
    return guardRepositoryCall(() async {
      final lower = filePath.toLowerCase();
      final subtype = lower.endsWith('.png')
          ? 'png'
          : lower.endsWith('.webp')
              ? 'webp'
              : 'jpeg';
      final filename = filePath.split(RegExp(r'[/\\]')).last;
      final formData = FormData.fromMap({
        'file': await MultipartFile.fromFile(
          filePath,
          filename: filename.isNotEmpty ? filename : 'upload.$subtype',
          contentType: DioMediaType('image', subtype),
        ),
      });
      final res = await _dio.post<Map<String, dynamic>>(
        ApiEndpoints.uploads,
        data: formData,
        options: Options(contentType: 'multipart/form-data'),
      );
      final data = JsonReader.requireMap(
        res.data,
        context: 'ErpCatalogRepository.uploadImage',
      );
      final r = JsonReader(data, 'UploadedImageResult');
      final url = r.reqString('url');
      return UploadedImageResult(
        url: url,
        thumbUrl: r.optString('thumbUrl') ?? url,
      );
    });
  }
}
