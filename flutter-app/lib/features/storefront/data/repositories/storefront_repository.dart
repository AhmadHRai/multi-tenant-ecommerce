import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/models/paginated_response.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';
import '../../domain/entities/storefront_entities.dart';

class StorefrontRepository {
  final Dio _dio;

  const StorefrontRepository(this._dio);

  Future<Either<Failure, VendorStorefrontProfile>> fetchVendorBySlug(
    String slug,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorBySlug(slug),
      );
      return VendorStorefrontProfile.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'StorefrontRepository.fetchVendorBySlug',
        ),
      );
    });
  }

  Future<Either<Failure, List<StoreSectionItem>>> fetchStoreSections(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<List<dynamic>>(
        ApiEndpoints.vendorStorefrontSections(vendorId),
      );
      final sections = JsonReader.requireObjectList<StoreSectionItem>(
        res.data,
        context: 'StorefrontRepository.fetchStoreSections',
        parser: StoreSectionItem.fromJson,
      ).where((s) => s.isVisible).toList(growable: false)
        ..sort((a, b) => a.order.compareTo(b.order));
      return sections;
    });
  }

  Future<Either<Failure, PaginatedResponse<ProductItem>>> fetchVendorProducts(
    String vendorSlug, {
    int limit = 12,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.productsByVendorSlug(vendorSlug),
        queryParameters: <String, dynamic>{
          'page': 1,
          'limit': limit,
        },
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'StorefrontRepository.fetchVendorProducts',
        ),
        ProductItem.fromJson,
      );
    });
  }
}
