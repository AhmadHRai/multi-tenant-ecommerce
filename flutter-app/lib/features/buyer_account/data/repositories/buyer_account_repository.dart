import 'package:dio/dio.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/config/api_endpoints.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/error/repository_guard.dart';
import '../../../../core/models/paginated_response.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../../../core/storage/secure_token_storage.dart';
import '../../../auth/domain/entities/auth_user.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';
import '../../domain/entities/buyer_account_entities.dart';

export '../../domain/entities/buyer_account_entities.dart';

class BuyerAccountRepository {
  final Dio _dio;
  final TokenStorage _tokenStorage;

  const BuyerAccountRepository(
    this._dio, {
    required TokenStorage tokenStorage,
  }) : _tokenStorage = tokenStorage;

  Future<Either<Failure, PaginatedResponse<BuyerOrder>>> fetchMyOrders({
    String? status,
    int page = 1,
    int limit = 20,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.orders,
        queryParameters: <String, dynamic>{
          'page': page,
          'limit': limit,
          if (status != null && status.isNotEmpty) 'status': status,
        },
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'BuyerAccountRepository.fetchMyOrders',
        ),
        BuyerOrder.fromJson,
      );
    });
  }

  Future<Either<Failure, BuyerOrder>> fetchOrderDetail(String id) {
    return guardRepositoryCall(() async {
      final res =
          await _dio.get<Map<String, dynamic>>(ApiEndpoints.orderById(id));
      return BuyerOrder.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'BuyerAccountRepository.fetchOrderDetail',
        ),
      );
    });
  }

  Future<Either<Failure, OrderTrackingInfo>> fetchOrderTracking(String id) {
    return guardRepositoryCall(() async {
      final res =
          await _dio.get<Map<String, dynamic>>(ApiEndpoints.orderTracking(id));
      return OrderTrackingInfo.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'BuyerAccountRepository.fetchOrderTracking',
        ),
      );
    });
  }

  Future<Either<Failure, void>> cancelOrder({
    required String id,
    required String idempotencyKey,
    String? reason,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.orderCancel(id),
        data: <String, dynamic>{
          if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
        },
        options: Options(headers: {'Idempotency-Key': idempotencyKey}),
      );
    });
  }

  Future<Either<Failure, void>> requestReturn({
    required String id,
    required String idempotencyKey,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.orderReturn(id),
        options: Options(headers: {'Idempotency-Key': idempotencyKey}),
      );
    });
  }

  Future<Either<Failure, AuthUser>> updateProfile({
    required String name,
    String? phone,
  }) {
    return guardRepositoryCall(() async {
      final res = await _dio.patch<Map<String, dynamic>>(
        ApiEndpoints.usersMe,
        data: <String, dynamic>{
          'name': name.trim(),
          'phone': phone?.trim().isEmpty == true ? null : phone?.trim(),
        },
      );
      return AuthUser.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'BuyerAccountRepository.updateProfile',
        ),
      );
    });
  }

  Future<Either<Failure, void>> changePassword({
    required String currentPassword,
    required String newPassword,
  }) {
    return guardRepositoryCall(() async {
      final refreshToken = await _tokenStorage.getRefreshToken();
      await _dio.post<void>(
        ApiEndpoints.usersMeChangePassword,
        data: <String, dynamic>{
          'currentPassword': currentPassword,
          'newPassword': newPassword,
          if (refreshToken != null && refreshToken.trim().isNotEmpty)
            'currentRefreshToken': refreshToken.trim(),
        },
      );
    });
  }

  Future<Either<Failure, void>> deleteAccount({required String password}) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.usersMeDeleteAccount,
        data: <String, dynamic>{'password': password},
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<ActiveSessionItem>>>
      fetchActiveSessions() {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.authSessions,
        queryParameters: const <String, dynamic>{'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'BuyerAccountRepository.fetchActiveSessions',
        ),
        ActiveSessionItem.fromJson,
      );
    });
  }

  Future<Either<Failure, PaginatedResponse<NotificationItem>>>
      fetchNotifications() {
    return guardRepositoryCall(() async {
      final res = await _dio.get<Map<String, dynamic>>(
        ApiEndpoints.notifications,
        queryParameters: const <String, dynamic>{'page': 1, 'limit': 50},
      );
      return PaginatedResponse.fromJson(
        JsonReader.requireMap(
          res.data,
          context: 'BuyerAccountRepository.fetchNotifications',
        ),
        NotificationItem.fromJson,
      );
    });
  }

  Future<Either<Failure, void>> markNotificationRead(String id) {
    return guardRepositoryCall(() async {
      await _dio.patch<void>(ApiEndpoints.notificationMarkRead(id));
    });
  }

  Future<Either<Failure, void>> markAllNotificationsRead() {
    return guardRepositoryCall(() async {
      await _dio.patch<void>(ApiEndpoints.notificationsMarkAllRead);
    });
  }

  Future<Either<Failure, void>> applyAsVendor({
    required String name,
    required String slug,
    String? description,
  }) {
    return guardRepositoryCall(() async {
      await _dio.post<void>(
        ApiEndpoints.vendorsApply,
        data: <String, dynamic>{
          'name': name.trim(),
          'slug': slug.trim().toLowerCase(),
          if (description != null && description.trim().isNotEmpty)
            'description': description.trim(),
        },
      );
    });
  }
}
