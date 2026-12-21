import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../features/auth/presentation/bloc/auth_bloc.dart';
import '../../features/auth/presentation/bloc/auth_event.dart';
import '../../features/auth/presentation/bloc/auth_state.dart';
import '../../features/auth/presentation/screens/forgot_password_screen.dart';
import '../../features/auth/presentation/screens/login_screen.dart';
import '../../features/auth/presentation/screens/register_screen.dart';
import '../../features/auth/presentation/screens/reset_password_screen.dart';
import '../../features/buyer_account/presentation/screens/addresses_screen.dart';
import '../../features/buyer_account/presentation/screens/become_vendor_screen.dart';
import '../../features/buyer_account/presentation/screens/buyer_account_screen.dart';
import '../../features/buyer_account/presentation/screens/buyer_order_detail_screen.dart';
import '../../features/buyer_account/presentation/screens/buyer_orders_screen.dart';
import '../../features/buyer_account/presentation/screens/edit_profile_screen.dart';
import '../../features/buyer_account/presentation/screens/notifications_screen.dart';
import '../../features/buyer_account/presentation/screens/security_sessions_screen.dart';
import '../../features/buyer_shell/presentation/buyer_shell_screen.dart';
import '../../features/cart_checkout/domain/entities/cart_entities.dart';
import '../../features/cart_checkout/presentation/bloc/cart_bloc.dart';
import '../../features/cart_checkout/presentation/screens/cart_screen.dart';
import '../../features/cart_checkout/presentation/screens/checkout_screen.dart';
import '../../features/cart_checkout/presentation/screens/order_completed_screen.dart';
import '../../features/erp_catalog/presentation/screens/erp_product_form_screen.dart';
import '../../features/erp_catalog/presentation/screens/erp_products_screen.dart';
import '../../features/erp_inventory/presentation/screens/erp_inventory_screen.dart';
import '../../features/erp_inventory/presentation/screens/erp_movements_screen.dart';
import '../../features/erp_inventory/presentation/screens/erp_purchase_orders_screen.dart';
import '../../features/erp_inventory/presentation/screens/erp_suppliers_screen.dart';
import '../../features/erp_inventory/presentation/screens/erp_transfers_screen.dart';
import '../../features/erp_inventory/presentation/screens/erp_warehouses_screen.dart';
import '../../features/erp_ops/presentation/screens/erp_audit_log_screen.dart';
import '../../features/erp_ops/presentation/screens/erp_coupons_screen.dart';
import '../../features/erp_ops/presentation/screens/erp_customers_screen.dart';
import '../../features/erp_ops/presentation/screens/erp_more_hub_screen.dart';
import '../../features/erp_ops/presentation/screens/erp_reviews_screen.dart';
import '../../features/erp_ops/presentation/screens/erp_store_settings_screen.dart';
import '../../features/erp_ops/presentation/screens/erp_storefront_customizer_screen.dart';
import '../../features/erp_ops/presentation/screens/erp_team_screen.dart';
import '../../features/erp_orders/presentation/screens/erp_order_detail_screen.dart';
import '../../features/erp_orders/presentation/screens/erp_orders_screen.dart';
import '../../features/erp_overview/presentation/screens/erp_overview_screen.dart';
import '../../features/marketplace/domain/entities/catalog_entities.dart';
import '../../features/marketplace/presentation/cubit/collection_cubit.dart';
import '../../features/marketplace/presentation/screens/browse_search_screen.dart';
import '../../features/marketplace/presentation/screens/collection_screen.dart';
import '../../features/marketplace/presentation/screens/compare_screen.dart';
import '../../features/marketplace/presentation/screens/marketplace_home_screen.dart';
import '../../features/marketplace/presentation/screens/product_detail_screen.dart';
import '../../features/marketplace/presentation/screens/stores_directory_screen.dart';
import '../../features/marketplace/presentation/screens/wishlist_screen.dart';
import '../../features/merchant_shell/presentation/merchant_shell_screen.dart';
import '../../features/storefront/presentation/screens/vendor_storefront_screen.dart';
import 'route_names.dart';
import 'router_refresh_stream.dart';

class AppRouter {
  final AuthBloc _authBloc;
  late final GoRouterRefreshStream _refreshListenable;
  late final GoRouter router;
  bool _appliedInitialMerchantLanding = false;

  AppRouter({required AuthBloc authBloc}) : _authBloc = authBloc {
    _refreshListenable = GoRouterRefreshStream(_authBloc.stream);
    router = GoRouter(
      initialLocation: RouteNames.buyerHome,
      refreshListenable: _refreshListenable,
      redirect: _handleRedirect,
      routes: [
        GoRoute(
          path: RouteNames.splash,
          builder: (_, _) => const _AuthGateSplashScreen(),
        ),
        GoRoute(
          path: RouteNames.login,
          builder: (_, state) => LoginScreen(
            redirectTo: state.uri.queryParameters['redirect'],
          ),
        ),
        GoRoute(
          path: RouteNames.register,
          builder: (_, _) => const RegisterScreen(),
        ),
        GoRoute(
          path: RouteNames.forgotPassword,
          builder: (_, _) => const ForgotPasswordScreen(),
        ),
        GoRoute(
          path: RouteNames.resetPassword,
          builder: (_, state) => ResetPasswordScreen(
            initialToken: state.uri.queryParameters['token'],
          ),
        ),
        GoRoute(
          path: RouteNames.productDetail,
          builder: (_, state) => ProductDetailScreen(
            productId: state.pathParameters['id'] ?? '',
          ),
        ),
        GoRoute(
          path: RouteNames.vendorStorefront,
          builder: (_, state) => VendorStorefrontScreen(
            slug: state.pathParameters['slug'] ?? '',
          ),
        ),
        GoRoute(
          path: RouteNames.checkout,
          builder: (_, _) => const CheckoutScreen(),
        ),
        GoRoute(
          path: RouteNames.orderCompleted,
          builder: (_, state) => OrderCompletedScreen(
            result: state.extra is CheckoutResult
                ? state.extra as CheckoutResult
                : null,
          ),
        ),
        GoRoute(
          path: RouteNames.buyerOrderDetail,
          builder: (_, state) => BuyerOrderDetailScreen(
            orderId: state.pathParameters['id'] ?? '',
          ),
        ),
        GoRoute(
          path: RouteNames.wishlist,
          builder: (_, _) => const WishlistScreen(),
        ),
        GoRoute(
          path: RouteNames.compare,
          builder: (_, _) => const CompareScreen(),
        ),
        GoRoute(
          path: RouteNames.buyerHotDeals,
          builder: (_, _) =>
              const CollectionScreen(type: CollectionType.hotDeals),
        ),
        GoRoute(
          path: RouteNames.buyerFeatured,
          builder: (_, _) =>
              const CollectionScreen(type: CollectionType.featured),
        ),
        GoRoute(
          path: RouteNames.buyerNewArrivals,
          builder: (_, _) =>
              const CollectionScreen(type: CollectionType.newArrivals),
        ),
        GoRoute(
          path: RouteNames.buyerStores,
          builder: (_, _) => const StoresDirectoryScreen(),
        ),
        GoRoute(
          path: RouteNames.addresses,
          builder: (_, _) => const AddressesScreen(),
        ),
        GoRoute(
          path: RouteNames.notifications,
          builder: (_, _) => const NotificationsScreen(),
        ),
        GoRoute(
          path: RouteNames.becomeVendor,
          builder: (_, _) => const BecomeVendorScreen(),
        ),
        GoRoute(
          path: RouteNames.buyerSessions,
          builder: (_, _) => const SecuritySessionsScreen(),
        ),
        GoRoute(
          path: RouteNames.buyerEditProfile,
          builder: (_, _) => const EditProfileScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantOrderDetail,
          builder: (_, state) => ErpOrderDetailScreen(
            orderId: state.pathParameters['id'] ?? '',
          ),
        ),
        GoRoute(
          path: RouteNames.merchantProductCreate,
          builder: (_, _) => const ErpProductFormScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantProductEdit,
          builder: (_, state) => ErpProductFormScreen(
            productId: state.pathParameters['id'],
            existing: state.extra is ProductItem
                ? state.extra as ProductItem
                : null,
          ),
        ),
        GoRoute(
          path: RouteNames.merchantMovements,
          builder: (_, _) => const ErpMovementsScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantWarehouses,
          builder: (_, _) => const ErpWarehousesScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantSuppliers,
          builder: (_, _) => const ErpSuppliersScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantPurchaseOrders,
          builder: (_, _) => const ErpPurchaseOrdersScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantTransfers,
          builder: (_, _) => const ErpTransfersScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantCustomers,
          builder: (_, _) => const ErpCustomersScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantCoupons,
          builder: (_, _) => const ErpCouponsScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantReviews,
          builder: (_, _) => const ErpReviewsScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantStorefront,
          builder: (_, _) => const ErpStorefrontCustomizerScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantTeam,
          builder: (_, _) => const ErpTeamScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantAuditLog,
          builder: (_, _) => const ErpAuditLogScreen(),
        ),
        GoRoute(
          path: RouteNames.merchantSettings,
          builder: (_, _) => const ErpStoreSettingsScreen(),
        ),
        StatefulShellRoute.indexedStack(
          builder: (context, _, navigationShell) =>
              BlocSelector<CartBloc, CartState, int>(
            selector: (cartState) => cartState.totals.totalItemCount,
            builder: (_, cartBadgeCount) => BuyerShellScreen(
              navigationShell: navigationShell,
              cartBadgeCount: cartBadgeCount,
            ),
          ),
          branches: [
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.buyerHome,
                  builder: (_, _) => const MarketplaceHomeScreen(),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.buyerBrowse,
                  builder: (_, state) => BrowseSearchScreen(
                    initialCategory: state.uri.queryParameters['category'],
                    initialQuery: state.uri.queryParameters['q'],
                    initialVendorId: state.uri.queryParameters['vendorId'],
                  ),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.buyerCart,
                  builder: (_, _) => const CartScreen(),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.buyerOrders,
                  builder: (_, _) => const BuyerOrdersScreen(),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.buyerAccount,
                  builder: (_, _) => const BuyerAccountScreen(),
                ),
              ],
            ),
          ],
        ),
        StatefulShellRoute.indexedStack(
          builder: (_, _, navigationShell) =>
              MerchantShellScreen(navigationShell: navigationShell),
          branches: [
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.merchantOverview,
                  builder: (_, _) => const ErpOverviewScreen(),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.merchantOrders,
                  builder: (_, _) => const ErpOrdersScreen(),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.merchantProducts,
                  builder: (_, _) => const ErpProductsScreen(),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.merchantInventory,
                  builder: (_, _) => const ErpInventoryScreen(),
                ),
              ],
            ),
            StatefulShellBranch(
              routes: [
                GoRoute(
                  path: RouteNames.merchantMore,
                  builder: (_, _) => const ErpMoreHubScreen(),
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }

  static bool _isAuthRequiredBuyerRoute(String location) {
    return location == RouteNames.checkout ||
        location == RouteNames.addresses ||
        location == RouteNames.notifications ||
        location == RouteNames.becomeVendor ||
        location == RouteNames.buyerSessions ||
        location == RouteNames.buyerEditProfile ||
        location == RouteNames.wishlist ||
        location.startsWith('/buyer/orders/');
  }

  String? _handleRedirect(BuildContext context, GoRouterState state) {
    final authState = _authBloc.state;
    final location = state.matchedLocation;

    final isSplashRoute = location == RouteNames.splash;
    final isMerchantRoute = location.startsWith('/merchant');
    final isProtectedRoute =
        isMerchantRoute || _isAuthRequiredBuyerRoute(location);
    final isAuthRoute = location == RouteNames.login ||
        location == RouteNames.register ||
        location == RouteNames.forgotPassword ||
        location == RouteNames.resetPassword;

    if (authState.status == AuthStatus.unknown ||
        authState.status == AuthStatus.offlineRetry) {
      if (isSplashRoute) return null;
      if (isProtectedRoute) {
        return '${RouteNames.splash}?redirect=${Uri.encodeComponent(state.uri.toString())}';
      }
      return null;
    }

    if (isSplashRoute) {
      final redirect = state.uri.queryParameters['redirect'];
      final validRedirect = redirect != null &&
          redirect.startsWith('/') &&
          !redirect.startsWith('//') &&
          !redirect.startsWith(RouteNames.splash);
      if (authState.isAuthenticated) {
        if (validRedirect) return redirect;
        return authState.appMode == AppMode.merchant
            ? RouteNames.merchantOverview
            : RouteNames.buyerHome;
      }
      if (validRedirect &&
          (redirect.startsWith('/merchant') ||
              _isAuthRequiredBuyerRoute(redirect))) {
        return '${RouteNames.login}?redirect=${Uri.encodeComponent(redirect)}';
      }
      return RouteNames.buyerHome;
    }

    if (isProtectedRoute && !authState.isAuthenticated) {
      return '${RouteNames.login}?redirect=${Uri.encodeComponent(location)}';
    }

    final activeMembership = authState.activeMembership;
    if (isMerchantRoute &&
        authState.isAuthenticated &&
        (activeMembership == null || !activeMembership.canOperateStore) &&
        location != RouteNames.merchantOverview) {
      return RouteNames.merchantOverview;
    }

    if (isAuthRoute && authState.isAuthenticated) {
      final redirect = state.uri.queryParameters['redirect'];
      if (redirect != null &&
          redirect.startsWith('/') &&
          !redirect.startsWith('//')) {
        return redirect;
      }
      return authState.appMode == AppMode.merchant
          ? RouteNames.merchantOverview
          : RouteNames.buyerHome;
    }

    // Honor persisted Merchant Mode preference once on cold-start hydration.
    if (!_appliedInitialMerchantLanding &&
        authState.isAuthenticated &&
        authState.appMode == AppMode.merchant &&
        location == RouteNames.buyerHome) {
      _appliedInitialMerchantLanding = true;
      return RouteNames.merchantOverview;
    }

    return null;
  }

  void dispose() {
    _refreshListenable.dispose();
    router.dispose();
  }
}

class _AuthGateSplashScreen extends StatelessWidget {
  const _AuthGateSplashScreen();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, state) {
        if (state.status == AuthStatus.offlineRetry) {
          return Scaffold(
            body: Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.wifi_off_rounded,
                      size: 48,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'Connection unavailable',
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Unable to verify your session while offline. Retry when connected.',
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 20),
                    FilledButton(
                      onPressed: () =>
                          context.read<AuthBloc>().add(const AuthStarted()),
                      child: const Text('Retry'),
                    ),
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed: () => context
                          .read<AuthBloc>()
                          .add(const AuthSessionExpired()),
                      child: const Text('Continue as Guest'),
                    ),
                  ],
                ),
              ),
            ),
          );
        }
        return const Scaffold(
          body: Center(child: CircularProgressIndicator()),
        );
      },
    );
  }
}
