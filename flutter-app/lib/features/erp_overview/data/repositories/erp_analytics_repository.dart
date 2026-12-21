import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/models/paginated_response.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../domain/entities/erp_analytics_entities.dart';

export '../../domain/entities/erp_analytics_entities.dart';

class ErpAnalyticsRepository {
  final Dio _dio;

  const ErpAnalyticsRepository(this._dio);

  Future<Either<Failure, ErpAnalyticsOverview>> fetchOverview(
    String vendorId, {
    required DateTime from,
    required DateTime to,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorAnalyticsOverview(vendorId),
        queryParameters: {
          'from': from.toIso8601String(),
          'to': to.toIso8601String(),
        },
      );
      return ErpAnalyticsOverview.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpAnalyticsRepository.fetchOverview',
        ),
      );
    });
  }

  Future<Either<Failure, List<SalesSeriesPoint>>> fetchSalesSeries(
    String vendorId, {
    required DateTime from,
    required DateTime to,
    String granularity = 'day',
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<List<dynamic>>(
        ApiEndpoints.vendorAnalyticsSalesSeries(vendorId),
        queryParameters: {
          'from': from.toIso8601String(),
          'to': to.toIso8601String(),
          'granularity': granularity,
        },
      );
      return JsonReader.requireObjectList<SalesSeriesPoint>(
        res.data,
        context: 'ErpAnalyticsRepository.fetchSalesSeries',
        parser: SalesSeriesPoint.fromJson,
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<TopProductMetric>>> fetchTopProducts(
    String vendorId, {
    required DateTime from,
    required DateTime to,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorAnalyticsTopProducts(vendorId),
        queryParameters: {
          'from': from.toIso8601String(),
          'to': to.toIso8601String(),
          'page': 1,
          'limit': 10,
        },
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpAnalyticsRepository.fetchTopProducts',
        ),
        TopProductMetric.fromJson,
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<ReorderQueueItem>>>
      fetchReorderQueue(String vendorId) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorAnalyticsReorderQueue(vendorId),
        queryParameters: const {'page': 1, 'limit': 10},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpAnalyticsRepository.fetchReorderQueue',
        ),
        ReorderQueueItem.fromJson,
      );
    });
  }
}
