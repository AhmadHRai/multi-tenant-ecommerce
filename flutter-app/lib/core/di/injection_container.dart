import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:get_it/get_it.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../features/app_config/data/repositories/app_config_repository.dart';
import '../../features/app_config/presentation/cubit/app_config_cubit.dart';
import '../../features/auth/data/repositories/auth_repository_impl.dart';
import '../../features/auth/domain/repositories/auth_repository.dart';
import '../../features/auth/presentation/bloc/auth_bloc.dart';
import '../../features/auth/presentation/bloc/auth_event.dart';
import '../../features/auth/presentation/cubit/password_reset_cubit.dart';
import '../../features/buyer_account/data/repositories/buyer_account_repository.dart';
import '../../features/buyer_account/presentation/cubit/account_security_cubit.dart';
import '../../features/buyer_account/presentation/cubit/addresses_cubit.dart';
import '../../features/buyer_account/presentation/cubit/buyer_order_detail_cubit.dart';
import '../../features/buyer_account/presentation/cubit/buyer_orders_cubit.dart';
import '../../features/buyer_account/presentation/cubit/notifications_cubit.dart';
import '../../features/cart_checkout/data/repositories/cart_checkout_repository.dart';
import '../../features/cart_checkout/presentation/bloc/cart_bloc.dart';
import '../../features/cart_checkout/presentation/cubit/checkout_cubit.dart';
import '../../features/erp_catalog/data/repositories/erp_catalog_repository.dart';
import '../../features/erp_catalog/presentation/cubit/erp_product_form_cubit.dart';
import '../../features/erp_catalog/presentation/cubit/erp_products_cubit.dart';
import '../../features/erp_inventory/data/repositories/erp_inventory_repository.dart';
import '../../features/erp_inventory/presentation/cubit/erp_inventory_cubit.dart';
import '../../features/erp_inventory/presentation/cubit/erp_supply_chain_cubits.dart';
import '../../features/erp_ops/data/repositories/erp_ops_repository.dart';
import '../../features/erp_ops/presentation/cubit/erp_ops_cubits.dart';
import '../../features/erp_orders/data/repositories/erp_orders_repository.dart';
import '../../features/erp_orders/presentation/cubit/erp_order_detail_cubit.dart';
import '../../features/erp_orders/presentation/cubit/erp_orders_cubit.dart';
import '../../features/erp_overview/data/repositories/erp_analytics_repository.dart';
import '../../features/erp_overview/presentation/cubit/erp_overview_cubit.dart';
import '../../features/marketplace/data/repositories/marketplace_repository.dart';
import '../../features/marketplace/presentation/bloc/catalog_search_bloc.dart';
import '../../features/marketplace/presentation/cubit/collection_cubit.dart';
import '../../features/marketplace/presentation/cubit/compare_cubit.dart';
import '../../features/marketplace/presentation/cubit/marketplace_home_cubit.dart';
import '../../features/marketplace/presentation/cubit/product_detail_cubit.dart';
import '../../features/marketplace/presentation/cubit/wishlist_cubit.dart';
import '../../features/storefront/data/repositories/storefront_repository.dart';
import '../../features/storefront/presentation/cubit/storefront_cubit.dart';
import '../l10n/locale_cubit.dart';
import '../network/dio_client.dart';
import '../push/push_notification_service.dart';
import '../router/app_router.dart';
import '../storage/app_preferences.dart';
import '../storage/secure_token_storage.dart';
import '../theme/marketplace_channel.dart';
import '../theme/theme_cubit.dart';

final GetIt sl = GetIt.instance;

Future<void> initDependencies() async {
  // Platform primitives
  final prefs = await SharedPreferences.getInstance();
  final packageInfo = await PackageInfo.fromPlatform();
  const secureStorage = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
  );

  sl
    ..registerSingleton<PackageInfo>(packageInfo)
    ..registerSingleton<AppPreferences>(AppPreferences(prefs))
    ..registerSingleton<TokenStorage>(const SecureTokenStorage(secureStorage))
    ..registerLazySingleton<PushTokenProvider>(
      () => const NoOpPushTokenProvider(),
    )
    ..registerLazySingleton<ThemeCubit>(() => ThemeCubit(sl<AppPreferences>()))
    ..registerLazySingleton<LocaleCubit>(
      () => LocaleCubit(sl<AppPreferences>()),
    )
    ..registerLazySingleton<MarketplaceChannelCubit>(
      () => MarketplaceChannelCubit(),
    );

  // Networking (with single-flight refresh wired to AuthBloc session expiry)
  sl.registerSingleton<Dio>(
    DioClientFactory.create(
      tokenStorage: sl<TokenStorage>(),
      preferences: sl<AppPreferences>(),
      appVersionProvider: () => sl<PackageInfo>().version,
      guestCartEnabled: () =>
          !sl.isRegistered<AppConfigCubit>() ||
          sl<AppConfigCubit>().state.config.featureFlags.guestCart,
      onSessionExpired: () async {
        if (sl.isRegistered<AuthBloc>()) {
          sl<AuthBloc>().add(const AuthSessionExpired());
        }
      },
    ),
  );

  sl.registerLazySingleton<PushNotificationService>(
    () => PushNotificationService(
      dio: sl<Dio>(),
      tokenProvider: sl<PushTokenProvider>(),
    ),
  );

  // App Config startup/resume gate
  sl
    ..registerLazySingleton<AppConfigRepository>(
      () => AppConfigRepositoryImpl(
        dio: sl<Dio>(),
        prefs: sl<AppPreferences>(),
      ),
    )
    ..registerLazySingleton<AppConfigCubit>(
      () => AppConfigCubit(
        repository: sl<AppConfigRepository>(),
        appVersionProvider: () => sl<PackageInfo>().version,
      ),
    );

  // Auth
  sl
    ..registerLazySingleton<AuthRepository>(
      () => AuthRepositoryImpl(
        dio: sl<Dio>(),
        tokenStorage: sl<TokenStorage>(),
        prefs: sl<AppPreferences>(),
        pushService: sl<PushNotificationService>(),
        appVersionProvider: () => sl<PackageInfo>().version,
      ),
    )
    ..registerLazySingleton<AuthBloc>(
      () => AuthBloc(
        repository: sl<AuthRepository>(),
        prefs: sl<AppPreferences>(),
        pushService: sl<PushNotificationService>(),
        pushFeatureEnabled: () =>
            sl<AppConfigCubit>().state.config.featureFlags.pushNotifications,
        appVersionProvider: () => sl<PackageInfo>().version,
      ),
    )
    ..registerFactory<PasswordResetCubit>(
      () => PasswordResetCubit(sl<AuthRepository>()),
    );

  // Marketplace & Storefront
  sl
    ..registerLazySingleton<MarketplaceRepository>(
      () => MarketplaceRepository(sl<Dio>()),
    )
    ..registerLazySingleton<StorefrontRepository>(
      () => StorefrontRepository(sl<Dio>()),
    )
    ..registerLazySingleton<WishlistCubit>(
      () => WishlistCubit(sl<MarketplaceRepository>()),
    )
    ..registerLazySingleton<CompareCubit>(
      () => CompareCubit(
        prefs: sl<AppPreferences>(),
        repository: sl<MarketplaceRepository>(),
      ),
    )
    ..registerLazySingleton<CartCheckoutRepository>(
      () => CartCheckoutRepository(sl<Dio>()),
    )
    ..registerLazySingleton<CartBloc>(
      () => CartBloc(sl<CartCheckoutRepository>()),
    )
    ..registerLazySingleton<BuyerAccountRepository>(
      () => BuyerAccountRepository(sl<Dio>(), tokenStorage: sl<TokenStorage>()),
    )
    ..registerLazySingleton<ErpAnalyticsRepository>(
      () => ErpAnalyticsRepository(sl<Dio>()),
    )
    ..registerLazySingleton<ErpOrdersRepository>(
      () => ErpOrdersRepository(sl<Dio>()),
    )
    ..registerLazySingleton<ErpCatalogRepository>(
      () => ErpCatalogRepository(sl<Dio>()),
    )
    ..registerLazySingleton<ErpInventoryRepository>(
      () => ErpInventoryRepository(sl<Dio>()),
    )
    ..registerLazySingleton<ErpOpsRepository>(
      () => ErpOpsRepository(sl<Dio>()),
    )
    // Buyer presentation factories
    ..registerFactory<MarketplaceHomeCubit>(
      () => MarketplaceHomeCubit(sl<MarketplaceRepository>()),
    )
    ..registerFactory<CatalogSearchBloc>(
      () => CatalogSearchBloc(sl<MarketplaceRepository>()),
    )
    ..registerFactory<ProductDetailCubit>(
      () => ProductDetailCubit(sl<MarketplaceRepository>()),
    )
    ..registerFactoryParam<CollectionCubit, CollectionType, void>(
      (type, _) => CollectionCubit(
        repository: sl<MarketplaceRepository>(),
        type: type,
      ),
    )
    ..registerFactory<StoresDirectoryCubit>(
      () => StoresDirectoryCubit(sl<MarketplaceRepository>()),
    )
    ..registerFactory<StorefrontCubit>(
      () => StorefrontCubit(sl<StorefrontRepository>()),
    )
    ..registerFactory<CheckoutCubit>(
      () => CheckoutCubit(sl<CartCheckoutRepository>()),
    )
    ..registerFactory<BuyerOrdersCubit>(
      () => BuyerOrdersCubit(sl<BuyerAccountRepository>()),
    )
    ..registerFactoryParam<BuyerOrderDetailCubit, String, void>(
      (orderId, _) => BuyerOrderDetailCubit(
        repository: sl<BuyerAccountRepository>(),
        orderId: orderId,
      ),
    )
    ..registerFactory<AddressesCubit>(
      () => AddressesCubit(sl<CartCheckoutRepository>()),
    )
    ..registerFactory<NotificationsCubit>(
      () => NotificationsCubit(sl<BuyerAccountRepository>()),
    )
    ..registerFactory<AccountSecurityCubit>(
      () => AccountSecurityCubit(sl<BuyerAccountRepository>()),
    )
    // Merchant ERP core presentation factories
    ..registerFactory<ErpOverviewCubit>(
      () => ErpOverviewCubit(sl<ErpAnalyticsRepository>()),
    )
    ..registerFactory<ErpOrdersCubit>(
      () => ErpOrdersCubit(sl<ErpOrdersRepository>()),
    )
    ..registerFactory<ErpOrderDetailCubit>(
      () => ErpOrderDetailCubit(sl<ErpOrdersRepository>()),
    )
    ..registerFactory<ErpProductsCubit>(
      () => ErpProductsCubit(sl<ErpCatalogRepository>()),
    )
    ..registerFactory<ErpProductFormCubit>(
      () => ErpProductFormCubit(
        catalogRepository: sl<ErpCatalogRepository>(),
        marketplaceRepository: sl<MarketplaceRepository>(),
      ),
    )
    // Merchant ERP inventory & supply chain presentation factories
    ..registerFactory<ErpInventoryCubit>(
      () => ErpInventoryCubit(sl<ErpInventoryRepository>()),
    )
    ..registerFactory<ErpMovementsCubit>(
      () => ErpMovementsCubit(sl<ErpInventoryRepository>()),
    )
    ..registerFactory<ErpWarehousesCubit>(
      () => ErpWarehousesCubit(sl<ErpInventoryRepository>()),
    )
    ..registerFactory<ErpSuppliersCubit>(
      () => ErpSuppliersCubit(sl<ErpInventoryRepository>()),
    )
    ..registerFactory<ErpPurchaseOrdersCubit>(
      () => ErpPurchaseOrdersCubit(sl<ErpInventoryRepository>()),
    )
    ..registerFactory<ErpTransfersCubit>(
      () => ErpTransfersCubit(sl<ErpInventoryRepository>()),
    )
    // Merchant ERP ops presentation factories
    ..registerFactory<ErpCustomersCubit>(
      () => ErpCustomersCubit(sl<ErpOpsRepository>()),
    )
    ..registerFactory<ErpCouponsCubit>(
      () => ErpCouponsCubit(sl<ErpOpsRepository>()),
    )
    ..registerFactory<ErpReviewsCubit>(
      () => ErpReviewsCubit(sl<ErpOpsRepository>()),
    )
    ..registerFactory<ErpTeamCubit>(
      () => ErpTeamCubit(sl<ErpOpsRepository>()),
    )
    ..registerFactory<ErpAuditLogCubit>(
      () => ErpAuditLogCubit(sl<ErpOpsRepository>()),
    )
    ..registerFactory<ErpStoreSettingsCubit>(
      () => ErpStoreSettingsCubit(
        opsRepository: sl<ErpOpsRepository>(),
        storefrontRepository: sl<StorefrontRepository>(),
      ),
    )
    ..registerFactory<ErpStorefrontCustomizerCubit>(
      () => ErpStorefrontCustomizerCubit(
        opsRepository: sl<ErpOpsRepository>(),
        storefrontRepository: sl<StorefrontRepository>(),
      ),
    );

  // Wipe user-scoped caches on logout/session expiry & reload on authentication
  sl<AuthBloc>()
    ..registerLogoutListener(() {
      sl<WishlistCubit>().clear();
      sl<CartBloc>().add(const CartClearedLocally());
    })
    ..registerAuthenticatedListener(() {
      sl<CartBloc>().add(const CartLoaded());
      sl<WishlistCubit>().load();
    });

  // Router
  sl.registerLazySingleton<AppRouter>(
    () => AppRouter(authBloc: sl<AuthBloc>()),
  );
}
