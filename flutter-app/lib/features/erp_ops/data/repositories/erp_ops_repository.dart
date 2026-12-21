import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/models/paginated_response.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../../auth/domain/entities/auth_user.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';
import '../../../storefront/domain/entities/storefront_entities.dart';
import '../../domain/entities/erp_ops_entities.dart';

export '../../domain/entities/erp_ops_entities.dart';

class ErpOpsRepository {
  final Dio _dio;

  const ErpOpsRepository(this._dio);

  Future<Either<Failure, PaginatedResponse<CustomerCrmItem>>> fetchCustomers(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorCustomers(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpOpsRepository.fetchCustomers',
        ),
        CustomerCrmItem.fromJson,
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<BuyerOrder>>> fetchCustomerOrders(
    String vendorId,
    String userId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorCustomerOrders(vendorId, userId),
        queryParameters: const {'page': 1, 'limit': 25},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpOpsRepository.fetchCustomerOrders',
        ),
        BuyerOrder.fromJson,
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<CouponItem>>> fetchCoupons(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorCoupons(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpOpsRepository.fetchCoupons',
        ),
        CouponItem.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> createCoupon(
    String vendorId,
    Map<String, dynamic> payload,
  ) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorCoupons(vendorId),
        data: payload,
      );
    });
  }

  Future<Either<Failure, void>> toggleCoupon(
    String vendorId,
    String couponId,
    bool isActive,
  ) {
    return guardRepositoryCall(() async {
      await _dio.put<void>(
        ApiEndpoints.vendorCouponById(vendorId, couponId),
        data: {'isActive': isActive},
      );
    });
  }

  Future<Either<Failure, void>> deleteCoupon(
    String vendorId,
    String couponId,
  ) {
    return guardRepositoryCall(() async {
      await _dio.delete<void>(
        ApiEndpoints.vendorCouponById(vendorId, couponId),
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<ReviewItem>>> fetchVendorReviews(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorReviews(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpOpsRepository.fetchVendorReviews',
        ),
        ReviewItem.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> moderateReview(
    String vendorId,
    String reviewId,
    String status,
  ) {
    return guardRepositoryCall(() async {
      await _dio.patch<void>(
        ApiEndpoints.vendorReviewStatus(vendorId, reviewId),
        data: {'status': status},
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<VendorTeamMember>>> fetchTeamMembers(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorMembers(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpOpsRepository.fetchTeamMembers',
        ),
        VendorTeamMember.fromJson,
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<VendorRoleSummary>>> fetchRoles(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorRoles(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpOpsRepository.fetchRoles',
        ),
        VendorRoleSummary.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> inviteMember({
    required String vendorId,
    required String email,
    required String roleId,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorMembers(vendorId),
        data: {'email': email.trim(), 'roleId': roleId},
      );
    });
  }

  Future<Either<Failure, void>> removeMember(
    String vendorId,
    String memberId,
  ) {
    return guardRepositoryCall(() async {
      await _dio.delete<void>(
        ApiEndpoints.vendorMemberById(vendorId, memberId),
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<AuditLogEntry>>> fetchAuditLogs(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.vendorAuditLogs(vendorId),
        queryParameters: const {'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'ErpOpsRepository.fetchAuditLogs',
        ),
        AuditLogEntry.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> updateVendorSettings(
    String vendorId,
    Map<String, dynamic> payload,
  ) {
    return guardRepositoryCall(() async {
      await _dio.patch<void>(
        ApiEndpoints.vendorById(vendorId),
        data: payload,
      );
    });
  }

  Future<Either<Failure, void>> updateVendorTheme(
    String vendorId,
    Map<String, dynamic> payload,
  ) {
    return guardRepositoryCall(() async {
      await _dio.patch<void>(
        ApiEndpoints.vendorTheme(vendorId),
        data: payload,
      );
    });
  }

  Future<Either<Failure, List<StoreSectionItem>>> fetchAllSections(
    String vendorId,
  ) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<List<dynamic>>(
        ApiEndpoints.vendorStorefrontSections(vendorId),
      );
      final sections = JsonReader.requireObjectList<StoreSectionItem>(
        res.data,
        context: 'ErpOpsRepository.fetchAllSections',
        parser: StoreSectionItem.fromJson,
      ).toList(growable: false)
        ..sort((a, b) => a.order.compareTo(b.order));
      return sections;
    });
  }

  Future<Either<Failure, void>> toggleSectionVisibility(
    String vendorId,
    String sectionId,
    bool isVisible,
  ) {
    return guardRepositoryCall(() async {
      await _dio.patch<void>(
        ApiEndpoints.vendorSectionById(vendorId, sectionId),
        data: {'isVisible': isVisible},
      );
    });
  }

  Future<Either<Failure, void>> reorderSections(
    String vendorId,
    List<String> orderedIds,
  ) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorSectionsReorder(vendorId),
        data: {'sectionIds': orderedIds},
      );
    });
  }

  Future<Either<Failure, void>> deleteSection(
    String vendorId,
    String sectionId,
  ) {
    return guardRepositoryCall(() async {
      await _dio.delete<void>(
        ApiEndpoints.vendorSectionById(vendorId, sectionId),
      );
    });
  }
}
