/// Centralized `/v1` API endpoint paths matching `nestjs-api/contracts/openapi.json`.
class ApiEndpoints {
  ApiEndpoints._();

  // App config & health
  static const String appConfig = '/app/config';

  // Auth
  static const String authLogin = '/auth/login';
  static const String authRegister = '/auth/register';
  static const String authRefresh = '/auth/refresh';
  static const String authLogout = '/auth/logout';
  static const String authLogoutAll = '/auth/logout-all';
  static const String authSessions = '/auth/sessions';
  static const String authForgotPassword = '/auth/forgot-password';
  static const String authResetPassword = '/auth/reset-password';

  // Current user
  static const String usersMe = '/users/me';
  static const String usersMeChangePassword = '/users/me/change-password';
  static const String usersMeDeleteAccount = '/users/me/delete-account';

  // Notifications & push devices
  static const String notifications = '/notifications';
  static String notificationMarkRead(String id) => '/notifications/$id/read';
  static const String notificationsMarkAllRead = '/notifications/all/read';
  static const String notificationDevices = '/notifications/devices';
  static const String notificationDevicesUnregister =
      '/notifications/devices/unregister';
  static String notificationDeviceByToken(String token) =>
      '/notifications/devices/$token';

  // Marketplace & Catalog
  static const String categories = '/categories';
  static const String attributes = '/attributes';
  static const String products = '/products';
  static String productById(String id) => '/products/$id';
  static String productsByVendorSlug(String slug) => '/products/vendor/$slug';
  static const String search = '/search';
  static const String vendors = '/vendors';
  static const String vendorsMe = '/vendors/me';
  static const String vendorsApply = '/vendors/apply';
  static String vendorBySlug(String slug) => '/vendors/$slug';
  static String vendorStorefrontSections(String vendorId) =>
      '/vendors/$vendorId/sections';

  // Cart, Coupons & Checkout
  static const String cart = '/cart';
  static const String cartItems = '/cart/items';
  static String cartItemById(String itemId) => '/cart/items/$itemId';
  static const String cartMerge = '/cart/merge';
  static String applyCoupon(String vendorId) => '/coupons/apply/$vendorId';
  static const String checkout = '/checkout';

  // Wishlist, Addresses & Reviews
  static const String wishlist = '/wishlist';
  static String wishlistVariant(String variantId) => '/wishlist/$variantId';
  static const String addresses = '/addresses';
  static String addressById(String id) => '/addresses/$id';
  static const String reviews = '/reviews';
  static const String reviewsMe = '/reviews/me';
  static String productReviews(String productId) =>
      '/reviews/products/$productId';
  static String reviewEligibility(String productId) =>
      '/reviews/products/$productId/eligibility';

  // Buyer Orders
  static const String orders = '/orders';
  static String orderById(String id) => '/orders/$id';
  static String orderCancel(String id) => '/orders/$id/cancel';
  static String orderReturn(String id) => '/orders/$id/return';
  static String orderTracking(String id) => '/orders/$id/tracking';

  // Uploads
  static const String uploads = '/uploads';
  static const String uploadsMultiple = '/uploads/multiple';

  // Merchant ERP (vendor-scoped)
  static String vendorById(String vendorId) => '/vendors/$vendorId';
  static String vendorTheme(String vendorId) => '/vendors/$vendorId/theme';
  static String vendorAnalyticsOverview(String vendorId) =>
      '/vendors/$vendorId/analytics/overview';
  static String vendorAnalyticsSalesSeries(String vendorId) =>
      '/vendors/$vendorId/analytics/sales-series';
  static String vendorAnalyticsTopProducts(String vendorId) =>
      '/vendors/$vendorId/analytics/top-products';
  static String vendorAnalyticsReorderQueue(String vendorId) =>
      '/vendors/$vendorId/analytics/reorder-queue';

  static String vendorOrders(String vendorId) => '/vendors/$vendorId/orders';
  static String vendorOrderById(String vendorId, String orderId) =>
      '/vendors/$vendorId/orders/$orderId';
  static String vendorOrderStatus(String vendorId, String orderId) =>
      '/vendors/$vendorId/orders/$orderId/status';
  static String vendorOrderShipments(String vendorId, String orderId) =>
      '/vendors/$vendorId/orders/$orderId/shipments';
  static String vendorOrderShipmentEvents(
    String vendorId,
    String orderId,
    String shipmentId,
  ) =>
      '/vendors/$vendorId/orders/$orderId/shipments/$shipmentId/events';

  static String vendorProducts(String vendorId) =>
      '/vendors/$vendorId/products';
  static String vendorProductById(String vendorId, String productId) =>
      '/vendors/$vendorId/products/$productId';

  static String vendorInventoryLevels(String vendorId) =>
      '/vendors/$vendorId/inventory/levels';
  static String vendorInventoryAdjust(String vendorId) =>
      '/vendors/$vendorId/inventory/adjust';
  static String vendorInventoryMovements(String vendorId) =>
      '/vendors/$vendorId/inventory/movements';
  static String vendorWarehouses(String vendorId) =>
      '/vendors/$vendorId/warehouses';
  static String vendorWarehouseById(String vendorId, String id) =>
      '/vendors/$vendorId/warehouses/$id';
  static String vendorSuppliers(String vendorId) =>
      '/vendors/$vendorId/suppliers';
  static String vendorSupplierById(String vendorId, String id) =>
      '/vendors/$vendorId/suppliers/$id';
  static String vendorPurchaseOrders(String vendorId) =>
      '/vendors/$vendorId/purchase-orders';
  static String vendorPurchaseOrderById(String vendorId, String id) =>
      '/vendors/$vendorId/purchase-orders/$id';
  static String vendorPurchaseOrderMarkOrdered(String vendorId, String id) =>
      '/vendors/$vendorId/purchase-orders/$id/order';
  static String vendorPurchaseOrderReceive(String vendorId, String id) =>
      '/vendors/$vendorId/purchase-orders/$id/receive';
  static String vendorPurchaseOrderCancel(String vendorId, String id) =>
      '/vendors/$vendorId/purchase-orders/$id/cancel';
  static String vendorTransfers(String vendorId) =>
      '/vendors/$vendorId/transfers';
  static String vendorTransferDispatch(String vendorId, String id) =>
      '/vendors/$vendorId/transfers/$id/dispatch';
  static String vendorTransferComplete(String vendorId, String id) =>
      '/vendors/$vendorId/transfers/$id/complete';
  static String vendorTransferCancel(String vendorId, String id) =>
      '/vendors/$vendorId/transfers/$id/cancel';

  static String vendorCustomers(String vendorId) =>
      '/vendors/$vendorId/customers';
  static String vendorCustomerOrders(String vendorId, String userId) =>
      '/vendors/$vendorId/customers/$userId/orders';
  static String vendorCoupons(String vendorId) => '/vendors/$vendorId/coupons';
  static String vendorCouponById(String vendorId, String id) =>
      '/vendors/$vendorId/coupons/$id';
  static String vendorReviews(String vendorId) => '/vendors/$vendorId/reviews';
  static String vendorReviewStatus(String vendorId, String id) =>
      '/vendors/$vendorId/reviews/$id/status';
  static String vendorMembers(String vendorId) => '/vendors/$vendorId/members';
  static String vendorMemberById(String vendorId, String memberId) =>
      '/vendors/$vendorId/members/$memberId';
  static String vendorRoles(String vendorId) => '/vendors/$vendorId/roles';
  static String vendorAuditLogs(String vendorId) =>
      '/vendors/$vendorId/audit-logs';
  static String vendorSectionById(String vendorId, String sectionId) =>
      '/vendors/$vendorId/sections/$sectionId';
  static String vendorSectionsReorder(String vendorId) =>
      '/vendors/$vendorId/sections/reorder';
}
