// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appName => 'MTEcom';

  @override
  String get commonRetry => 'Retry';

  @override
  String get commonCancel => 'Cancel';

  @override
  String get commonConfirm => 'Confirm';

  @override
  String get commonSave => 'Save';

  @override
  String get commonDelete => 'Delete';

  @override
  String get commonEdit => 'Edit';

  @override
  String get commonClose => 'Close';

  @override
  String get commonLoading => 'Loading...';

  @override
  String get commonSearch => 'Search';

  @override
  String get commonApply => 'Apply';

  @override
  String get commonClear => 'Clear';

  @override
  String get commonSeeAll => 'See all';

  @override
  String get commonSignIn => 'Sign in';

  @override
  String get commonSignOut => 'Sign out';

  @override
  String get commonCreateAccount => 'Create account';

  @override
  String get navBuyerHome => 'Home';

  @override
  String get navBuyerBrowse => 'Browse';

  @override
  String get navBuyerCart => 'Cart';

  @override
  String get navBuyerOrders => 'Orders';

  @override
  String get navBuyerAccount => 'Account';

  @override
  String get navMerchantOverview => 'Overview';

  @override
  String get navMerchantOrders => 'Orders';

  @override
  String get navMerchantProducts => 'Products';

  @override
  String get navMerchantInventory => 'Inventory';

  @override
  String get navMerchantMore => 'More';

  @override
  String get authWelcomeBack => 'Welcome back';

  @override
  String get authLoginSubtitle =>
      'Sign in to shop, track orders, or manage your store';

  @override
  String get authCreateAccountTitle => 'Create your account';

  @override
  String get authRegisterSubtitle =>
      'Join MTEcom to shop across independent stores';

  @override
  String get authEmailLabel => 'Email address';

  @override
  String get authPasswordLabel => 'Password';

  @override
  String get authNameLabel => 'Full name';

  @override
  String get authConfirmPasswordLabel => 'Confirm password';

  @override
  String get authForgotPassword => 'Forgot password?';

  @override
  String get authForgotPasswordTitle => 'Reset your password';

  @override
  String get authForgotPasswordSubtitle =>
      'Enter your email and we will send you a reset token.';

  @override
  String get authSendResetLink => 'Send reset instructions';

  @override
  String get authResetEmailSent =>
      'If an account exists for this email, reset instructions have been sent.';

  @override
  String get authResetTokenLabel => 'Reset token';

  @override
  String get authNewPasswordLabel => 'New password';

  @override
  String get authResetPasswordAction => 'Update password';

  @override
  String get authResetSuccess => 'Password updated. You can now sign in.';

  @override
  String get authNoAccount => 'New to MTEcom?';

  @override
  String get authHaveAccount => 'Already have an account?';

  @override
  String get authContinueAsGuest => 'Continue browsing as guest';

  @override
  String get authCartMergedBanner =>
      'Your guest cart was merged into your account.';

  @override
  String get gateMaintenanceTitle => 'Scheduled Maintenance';

  @override
  String get gateMaintenanceFallback =>
      'We are performing maintenance to improve MTEcom. Please try again shortly.';

  @override
  String get gateForceUpdateTitle => 'Update Required';

  @override
  String gateForceUpdateMessage(String latestVersion) {
    return 'A newer version ($latestVersion) of MTEcom is required to continue.';
  }

  @override
  String get gateUpdateNow => 'Update now';

  @override
  String get modeSwitchToMerchant => 'Switch to Merchant ERP';

  @override
  String get modeSwitchToBuyer => 'Switch to Buyer Mode';

  @override
  String get merchantSelectStore => 'Select Store';

  @override
  String get merchantNoStoreTitle => 'Start selling on MTEcom';

  @override
  String get merchantNoStoreSubtitle =>
      'Apply for a vendor store to manage products, inventory, and orders from your phone.';

  @override
  String get merchantApplyNow => 'Become a Vendor';

  @override
  String get merchantPendingTitle => 'Store Application Pending';

  @override
  String merchantPendingSubtitle(String storeName) {
    return 'Your store \"$storeName\" is currently under review by our team.';
  }

  @override
  String get merchantSuspendedTitle => 'Store Suspended';

  @override
  String merchantSuspendedSubtitle(String storeName) {
    return 'Access to \"$storeName\" is currently suspended. Contact platform support for assistance.';
  }

  @override
  String get platformStaffWebOnlyNotice =>
      'Platform Admin Console is available on the web portal. Buyer and Vendor features remain available here.';

  @override
  String get errorGeneric => 'Something went wrong. Please try again.';

  @override
  String get errorNetwork =>
      'Unable to reach the server. Check your connection and try again.';

  @override
  String get errorUnauthorized =>
      'Your session has expired. Please sign in again.';

  @override
  String get errorForbidden =>
      'You do not have permission to perform this action.';

  @override
  String get errorNotFound => 'The requested item could not be found.';

  @override
  String get errorRateLimited =>
      'Too many requests. Please wait a moment and try again.';

  @override
  String get errorConflict =>
      'This request conflicts with a recent change. Please refresh and try again.';

  @override
  String get marketplaceSearchHint => 'Search products, brands & stores...';

  @override
  String get marketplaceHeroTitle => 'Shop independent stores in one place';

  @override
  String get marketplaceHeroSubtitle =>
      'Curated multi-vendor catalog with transparent stock & verified reviews.';

  @override
  String get marketplaceExploreNow => 'Explore Catalog';

  @override
  String get marketplaceCompareTooltip => 'Compare';

  @override
  String get marketplaceWishlistTooltip => 'Wishlist';

  @override
  String get marketplaceCategoriesTitle => 'Categories';

  @override
  String get marketplaceHotDealsTitle => 'Hot Deals';

  @override
  String get marketplaceFeaturedTitle => 'Featured Products';

  @override
  String get marketplaceNewArrivalsTitle => 'New Arrivals';

  @override
  String get marketplaceStoresTitle => 'Featured Stores';

  @override
  String get greetingMorning => 'Good morning';

  @override
  String get greetingAfternoon => 'Good afternoon';

  @override
  String get greetingEvening => 'Good evening';

  @override
  String get marketplaceGuestShopper => 'Guest Shopper';

  @override
  String get marketplaceDeliverToSavedAddress =>
      'Deliver to your saved address';

  @override
  String get marketplaceSaved => 'Saved';

  @override
  String get marketplaceVisitStore => 'Visit Store';

  @override
  String get marketplaceVerifiedStoreFallback => 'Verified store on MTEcom';

  @override
  String productAddedToCart(String title) {
    return 'Added \"$title\" to cart';
  }

  @override
  String get productViewCart => 'View Cart';

  @override
  String get productCompareListFull => 'Compare list is full (max 4 products)';

  @override
  String get productRemovedFromCompare => 'Removed from compare';

  @override
  String productAddedToCompare(int count) {
    return 'Added to compare ($count/4)';
  }

  @override
  String get productUnavailable => 'Unavailable';

  @override
  String get productSoldOut => 'Sold out';

  @override
  String get productFastDeliveryFreeShipping => 'Fast delivery · Free shipping';

  @override
  String get productFastDelivery => 'Fast delivery';

  @override
  String get productFreeShipping => 'Free shipping';

  @override
  String get erpOverviewTitle => 'Overview';

  @override
  String get erpOrdersTitle => 'Orders';

  @override
  String get erpProductsTitle => 'Products';

  @override
  String get erpInventoryTitle => 'Inventory';

  @override
  String get erpCustomersTitle => 'Customers CRM';

  @override
  String get erpCouponsTitle => 'Coupons';

  @override
  String get erpReviewsTitle => 'Reviews Moderation';

  @override
  String get erpTeamTitle => 'Team & Roles';

  @override
  String get erpAuditLogTitle => 'Audit Log';

  @override
  String get erpStoreSettingsTitle => 'Store Settings';

  @override
  String get erpStorefrontCustomizerTitle => 'Storefront Customizer';

  @override
  String get erpWarehousesTitle => 'Warehouses';

  @override
  String get erpSuppliersTitle => 'Suppliers';

  @override
  String get erpPurchaseOrdersTitle => 'Purchase Orders';

  @override
  String get erpTransfersTitle => 'Stock Transfers';

  @override
  String get erpMovementsTitle => 'Stock Movements Ledger';

  @override
  String get commonSaving => 'Saving...';

  @override
  String get commonUnknown => 'Unknown';

  @override
  String get productDetailAddedToCart => 'Added to cart';

  @override
  String get productDetailEditReview => 'Edit Review';

  @override
  String get productDetailWriteReviewTitle => 'Write a Review';

  @override
  String get productDetailWriteReviewAction => 'Write Review';

  @override
  String get productDetailReviewTitleLabel => 'Title (optional)';

  @override
  String get productDetailReviewBodyLabel => 'Your Review';

  @override
  String get productDetailNotFound => 'Product not found';

  @override
  String get productDetailInCompareTooltip => 'In compare list';

  @override
  String get productDetailAddCompareTooltip => 'Add to compare';

  @override
  String get productDetailOutOfStock => 'Out of Stock';

  @override
  String get productDetailAddToCart => 'Add to Cart';

  @override
  String productDetailStockCountSku(int count, String sku) {
    return '$count in stock · SKU $sku';
  }

  @override
  String productDetailInStockSku(String sku) {
    return 'In stock · SKU $sku';
  }

  @override
  String productDetailOutOfStockSku(String sku) {
    return 'Out of stock · SKU $sku';
  }

  @override
  String get productDetailDescription => 'Description';

  @override
  String productDetailCustomerReviews(int count) {
    return 'Customer Reviews ($count)';
  }

  @override
  String get productDetailNoReviews => 'No reviews yet.';

  @override
  String get erpCustomizerThemeUpdated => 'Storefront theme updated';

  @override
  String get erpCustomizerDeleteSectionTitle => 'Delete Section';

  @override
  String erpCustomizerDeleteSectionMessage(String label) {
    return 'Remove \"$label\" from your storefront?';
  }

  @override
  String get erpCustomizerLivePreview => 'Live Preview';

  @override
  String get erpCustomizerTabTheme => 'Theme (43)';

  @override
  String get erpCustomizerTabSections => 'Sections';

  @override
  String get erpCustomizerModeLight => 'Light';

  @override
  String get erpCustomizerModeDark => 'Dark';

  @override
  String get erpCustomizerModeSystem => 'System';

  @override
  String get erpCustomizerSaveTheme => 'Save Theme';

  @override
  String get erpCustomizerNoSectionsTitle => 'No storefront sections yet';

  @override
  String get erpCustomizerNoSectionsSubtitle =>
      'Fallback product grid will be displayed to shoppers.';

  @override
  String get erpProductSelectCategoryError =>
      'Please select a category before saving.';

  @override
  String erpProductInvalidPrice(int index) {
    return 'Invalid price on variant $index';
  }

  @override
  String erpProductInvalidCostPrice(int index) {
    return 'Invalid cost price on variant $index';
  }

  @override
  String erpProductInvalidComparePrice(int index) {
    return 'Invalid compare-at price on variant $index';
  }

  @override
  String get erpProductEditTitle => 'Edit Product';

  @override
  String get erpProductNewTitle => 'New Product';

  @override
  String get erpProductLockedByModeration => 'Locked by Moderation';

  @override
  String get erpProductSaveAction => 'Save Product';

  @override
  String get erpProductSuspendedBannerTitle =>
      'Suspended by Platform Moderation';

  @override
  String get erpProductSuspendedBannerFallback =>
      'This listing violated marketplace policies and cannot be edited or republished until restored.';

  @override
  String get erpProductTitleLabel => 'Product Title';

  @override
  String get erpProductTitleRequired => 'Title';

  @override
  String get erpProductCategoryLabel => 'Category';

  @override
  String get erpProductStatusLabel => 'Status';

  @override
  String get erpProductSuspendedStatus => 'Suspended by Platform';

  @override
  String get erpProductSpecsLabel => 'Specifications (optional)';

  @override
  String get erpProductFastDeliverySubtitle =>
      'Highlight expedited fulfillment on storefront cards';

  @override
  String get erpProductFreeShippingSubtitle =>
      'Show free shipping badge for this product';

  @override
  String erpProductImagesHeader(int count) {
    return 'Images ($count)';
  }

  @override
  String get erpProductUploading => 'Uploading...';

  @override
  String get erpProductUpload => 'Upload';

  @override
  String erpProductVariantsHeader(int count) {
    return 'Variants ($count)';
  }

  @override
  String get erpProductAddVariant => 'Add Variant';

  @override
  String erpProductVariantDefaultLabel(int index) {
    return 'Variant $index (Default)';
  }

  @override
  String erpProductVariantLabel(int index) {
    return 'Variant $index';
  }

  @override
  String erpProductMarginLabel(String pct) {
    return 'Margin $pct%';
  }

  @override
  String get erpProductSkuLabel => 'SKU';

  @override
  String get erpProductPriceLabel => 'Price';

  @override
  String get erpProductCostLabel => 'Cost';

  @override
  String get erpProductCompareAtLabel => 'Compare At (opt)';

  @override
  String get erpProductStockLabel => 'Stock';

  @override
  String get summarySubtotal => 'Subtotal';

  @override
  String get summaryShipping => 'Shipping';

  @override
  String get summaryDiscount => 'Discount';

  @override
  String get summaryTotal => 'Total';

  @override
  String get checkoutTitle => 'Checkout';

  @override
  String checkoutPlaceOrder(String total) {
    return 'Place Order · $total';
  }

  @override
  String get checkoutShippingAddress => 'Shipping Address';

  @override
  String get checkoutAddNew => 'Add New';

  @override
  String get checkoutNoAddress => 'No shipping address saved yet.';

  @override
  String get checkoutAddShippingAddress => 'Add Shipping Address';

  @override
  String get checkoutSaveAddress => 'Save Address';

  @override
  String get checkoutPaymentMethod => 'Payment Method';

  @override
  String get checkoutCashOnDelivery => 'Cash on Delivery';

  @override
  String get checkoutPayUponDelivery => 'Pay upon delivery';

  @override
  String get checkoutDevMockPayment => 'Mock Instant Payment';

  @override
  String get checkoutDevMockPaymentSubtitle =>
      'Simulated online payment (test mode)';

  @override
  String get checkoutMethodLabel => 'Method';

  @override
  String get checkoutCodValue => 'Cash on Delivery (COD)';

  @override
  String get checkoutOrderSummary => 'Order Summary';

  @override
  String checkoutVendorItems(String vendorName, int count) {
    return '$vendorName ($count items)';
  }

  @override
  String checkoutCouponLabel(String code) {
    return 'Coupon ($code)';
  }

  @override
  String get cartEmptyTitle => 'Your cart is empty';

  @override
  String get cartEmptySubtitle =>
      'Add products from any store to start shopping.';

  @override
  String get cartBrowseProducts => 'Browse products';

  @override
  String get cartResolveBlockers => 'Resolve before checkout:';

  @override
  String get cartDiscounts => 'Discounts';

  @override
  String cartProceedToCheckout(int count) {
    return 'Proceed to Checkout ($count)';
  }

  @override
  String cartVendorShipping(String amount) {
    return 'Ship: $amount';
  }

  @override
  String cartItemSku(String sku) {
    return 'SKU: $sku';
  }

  @override
  String cartPriceChangedFrom(String price) {
    return 'Price changed from $price';
  }

  @override
  String get cartCouponHint => 'Store coupon code';

  @override
  String get cartVendorUnavailableHint => 'Store temporarily unavailable';

  @override
  String get statusActive => 'Active';

  @override
  String get statusDefault => 'Default';

  @override
  String get statusPublished => 'Published';

  @override
  String get statusDelivered => 'Delivered';

  @override
  String get statusPaid => 'Paid';

  @override
  String get statusCompleted => 'Completed';

  @override
  String get statusReceived => 'Received';

  @override
  String get statusApproved => 'Approved';

  @override
  String get statusPending => 'Pending';

  @override
  String get statusPendingPayment => 'Pending Payment';

  @override
  String get statusProcessing => 'Processing';

  @override
  String get statusPacked => 'Packed';

  @override
  String get statusOrdered => 'Ordered';

  @override
  String get statusInTransit => 'In Transit';

  @override
  String get statusPartial => 'Partial';

  @override
  String get statusReturnRequested => 'Return Requested';

  @override
  String get statusDraft => 'Draft';

  @override
  String get statusLowStock => 'Low Stock';

  @override
  String get statusFlagged => 'Flagged';

  @override
  String get statusConfirmed => 'Confirmed';

  @override
  String get statusShipped => 'Shipped';

  @override
  String get statusDispatched => 'Dispatched';

  @override
  String get statusCancelled => 'Cancelled';

  @override
  String get statusSuspended => 'Suspended';

  @override
  String get statusRemoved => 'Removed';

  @override
  String get statusRejected => 'Rejected';

  @override
  String get statusFailed => 'Failed';

  @override
  String get statusRefunded => 'Refunded';

  @override
  String get statusReturned => 'Returned';

  @override
  String get statusArchived => 'Archived';
}
