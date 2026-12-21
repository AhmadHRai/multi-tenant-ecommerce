class RouteNames {
  RouteNames._();

  // Auth & Boot Gate
  static const String splash = '/splash';
  static const String login = '/login';
  static const String register = '/register';
  static const String forgotPassword = '/forgot-password';
  static const String resetPassword = '/reset-password';

  // Buyer Shell tabs
  static const String buyerHome = '/buyer/home';
  static const String buyerBrowse = '/buyer/browse';
  static const String buyerCart = '/buyer/cart';
  static const String buyerOrders = '/buyer/orders';
  static const String buyerAccount = '/buyer/account';

  // Buyer sub-routes (wired in F2/F3)
  static const String productDetail = '/product/:id';
  static String productDetailPath(String id) => '/product/$id';
  static const String vendorStorefront = '/store/:slug';
  static String vendorStorefrontPath(String slug) => '/store/$slug';
  static const String checkout = '/checkout';
  static const String orderCompleted = '/order-completed';
  static const String buyerOrderDetail = '/buyer/orders/:id';
  static String buyerOrderDetailPath(String id) => '/buyer/orders/$id';
  static const String wishlist = '/buyer/wishlist';
  static const String compare = '/buyer/compare';
  static const String buyerHotDeals = '/buyer/hot-deals';
  static const String buyerFeatured = '/buyer/featured';
  static const String buyerNewArrivals = '/buyer/new-arrivals';
  static const String buyerStores = '/buyer/stores';
  static const String addresses = '/buyer/addresses';
  static const String notifications = '/buyer/notifications';
  static const String becomeVendor = '/buyer/become-vendor';
  static const String buyerSessions = '/buyer/sessions';
  static const String buyerEditProfile = '/buyer/edit-profile';

  // Merchant Shell tabs
  static const String merchantOverview = '/merchant/overview';
  static const String merchantOrders = '/merchant/orders';
  static const String merchantProducts = '/merchant/products';
  static const String merchantInventory = '/merchant/inventory';
  static const String merchantMore = '/merchant/more';

  // Merchant sub-routes (wired in F4/F5/F6)
  static const String merchantOrderDetail = '/merchant/orders/:id';
  static String merchantOrderDetailPath(String id) => '/merchant/orders/$id';
  static const String merchantProductCreate = '/merchant/products/create';
  static const String merchantProductEdit = '/merchant/products/:id/edit';
  static String merchantProductEditPath(String id) =>
      '/merchant/products/$id/edit';
  static const String merchantMovements = '/merchant/inventory/movements';
  static const String merchantWarehouses = '/merchant/inventory/warehouses';
  static const String merchantSuppliers = '/merchant/inventory/suppliers';
  static const String merchantPurchaseOrders =
      '/merchant/inventory/purchase-orders';
  static const String merchantTransfers = '/merchant/inventory/transfers';
  static const String merchantCustomers = '/merchant/more/customers';
  static const String merchantCoupons = '/merchant/more/coupons';
  static const String merchantReviews = '/merchant/more/reviews';
  static const String merchantStorefront = '/merchant/more/storefront';
  static const String merchantTeam = '/merchant/more/team';
  static const String merchantAuditLog = '/merchant/more/audit-log';
  static const String merchantSettings = '/merchant/more/settings';
}
