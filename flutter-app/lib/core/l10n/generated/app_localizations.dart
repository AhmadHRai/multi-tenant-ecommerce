import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
  ];

  /// No description provided for @appName.
  ///
  /// In en, this message translates to:
  /// **'MTEcom'**
  String get appName;

  /// No description provided for @commonRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get commonRetry;

  /// No description provided for @commonCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get commonCancel;

  /// No description provided for @commonConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get commonConfirm;

  /// No description provided for @commonSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get commonSave;

  /// No description provided for @commonDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get commonDelete;

  /// No description provided for @commonEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get commonEdit;

  /// No description provided for @commonClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get commonClose;

  /// No description provided for @commonLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading...'**
  String get commonLoading;

  /// No description provided for @commonSearch.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get commonSearch;

  /// No description provided for @commonApply.
  ///
  /// In en, this message translates to:
  /// **'Apply'**
  String get commonApply;

  /// No description provided for @commonClear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get commonClear;

  /// No description provided for @commonSeeAll.
  ///
  /// In en, this message translates to:
  /// **'See all'**
  String get commonSeeAll;

  /// No description provided for @commonSignIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get commonSignIn;

  /// No description provided for @commonSignOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get commonSignOut;

  /// No description provided for @commonCreateAccount.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get commonCreateAccount;

  /// No description provided for @navBuyerHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navBuyerHome;

  /// No description provided for @navBuyerBrowse.
  ///
  /// In en, this message translates to:
  /// **'Browse'**
  String get navBuyerBrowse;

  /// No description provided for @navBuyerCart.
  ///
  /// In en, this message translates to:
  /// **'Cart'**
  String get navBuyerCart;

  /// No description provided for @navBuyerOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get navBuyerOrders;

  /// No description provided for @navBuyerAccount.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get navBuyerAccount;

  /// No description provided for @navMerchantOverview.
  ///
  /// In en, this message translates to:
  /// **'Overview'**
  String get navMerchantOverview;

  /// No description provided for @navMerchantOrders.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get navMerchantOrders;

  /// No description provided for @navMerchantProducts.
  ///
  /// In en, this message translates to:
  /// **'Products'**
  String get navMerchantProducts;

  /// No description provided for @navMerchantInventory.
  ///
  /// In en, this message translates to:
  /// **'Inventory'**
  String get navMerchantInventory;

  /// No description provided for @navMerchantMore.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get navMerchantMore;

  /// No description provided for @authWelcomeBack.
  ///
  /// In en, this message translates to:
  /// **'Welcome back'**
  String get authWelcomeBack;

  /// No description provided for @authLoginSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to shop, track orders, or manage your store'**
  String get authLoginSubtitle;

  /// No description provided for @authCreateAccountTitle.
  ///
  /// In en, this message translates to:
  /// **'Create your account'**
  String get authCreateAccountTitle;

  /// No description provided for @authRegisterSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Join MTEcom to shop across independent stores'**
  String get authRegisterSubtitle;

  /// No description provided for @authEmailLabel.
  ///
  /// In en, this message translates to:
  /// **'Email address'**
  String get authEmailLabel;

  /// No description provided for @authPasswordLabel.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get authPasswordLabel;

  /// No description provided for @authNameLabel.
  ///
  /// In en, this message translates to:
  /// **'Full name'**
  String get authNameLabel;

  /// No description provided for @authConfirmPasswordLabel.
  ///
  /// In en, this message translates to:
  /// **'Confirm password'**
  String get authConfirmPasswordLabel;

  /// No description provided for @authForgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot password?'**
  String get authForgotPassword;

  /// No description provided for @authForgotPasswordTitle.
  ///
  /// In en, this message translates to:
  /// **'Reset your password'**
  String get authForgotPasswordTitle;

  /// No description provided for @authForgotPasswordSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Enter your email and we will send you a reset token.'**
  String get authForgotPasswordSubtitle;

  /// No description provided for @authSendResetLink.
  ///
  /// In en, this message translates to:
  /// **'Send reset instructions'**
  String get authSendResetLink;

  /// No description provided for @authResetEmailSent.
  ///
  /// In en, this message translates to:
  /// **'If an account exists for this email, reset instructions have been sent.'**
  String get authResetEmailSent;

  /// No description provided for @authResetTokenLabel.
  ///
  /// In en, this message translates to:
  /// **'Reset token'**
  String get authResetTokenLabel;

  /// No description provided for @authNewPasswordLabel.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get authNewPasswordLabel;

  /// No description provided for @authResetPasswordAction.
  ///
  /// In en, this message translates to:
  /// **'Update password'**
  String get authResetPasswordAction;

  /// No description provided for @authResetSuccess.
  ///
  /// In en, this message translates to:
  /// **'Password updated. You can now sign in.'**
  String get authResetSuccess;

  /// No description provided for @authNoAccount.
  ///
  /// In en, this message translates to:
  /// **'New to MTEcom?'**
  String get authNoAccount;

  /// No description provided for @authHaveAccount.
  ///
  /// In en, this message translates to:
  /// **'Already have an account?'**
  String get authHaveAccount;

  /// No description provided for @authContinueAsGuest.
  ///
  /// In en, this message translates to:
  /// **'Continue browsing as guest'**
  String get authContinueAsGuest;

  /// No description provided for @authCartMergedBanner.
  ///
  /// In en, this message translates to:
  /// **'Your guest cart was merged into your account.'**
  String get authCartMergedBanner;

  /// No description provided for @gateMaintenanceTitle.
  ///
  /// In en, this message translates to:
  /// **'Scheduled Maintenance'**
  String get gateMaintenanceTitle;

  /// No description provided for @gateMaintenanceFallback.
  ///
  /// In en, this message translates to:
  /// **'We are performing maintenance to improve MTEcom. Please try again shortly.'**
  String get gateMaintenanceFallback;

  /// No description provided for @gateForceUpdateTitle.
  ///
  /// In en, this message translates to:
  /// **'Update Required'**
  String get gateForceUpdateTitle;

  /// No description provided for @gateForceUpdateMessage.
  ///
  /// In en, this message translates to:
  /// **'A newer version ({latestVersion}) of MTEcom is required to continue.'**
  String gateForceUpdateMessage(String latestVersion);

  /// No description provided for @gateUpdateNow.
  ///
  /// In en, this message translates to:
  /// **'Update now'**
  String get gateUpdateNow;

  /// No description provided for @modeSwitchToMerchant.
  ///
  /// In en, this message translates to:
  /// **'Switch to Merchant ERP'**
  String get modeSwitchToMerchant;

  /// No description provided for @modeSwitchToBuyer.
  ///
  /// In en, this message translates to:
  /// **'Switch to Buyer Mode'**
  String get modeSwitchToBuyer;

  /// No description provided for @merchantSelectStore.
  ///
  /// In en, this message translates to:
  /// **'Select Store'**
  String get merchantSelectStore;

  /// No description provided for @merchantNoStoreTitle.
  ///
  /// In en, this message translates to:
  /// **'Start selling on MTEcom'**
  String get merchantNoStoreTitle;

  /// No description provided for @merchantNoStoreSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Apply for a vendor store to manage products, inventory, and orders from your phone.'**
  String get merchantNoStoreSubtitle;

  /// No description provided for @merchantApplyNow.
  ///
  /// In en, this message translates to:
  /// **'Become a Vendor'**
  String get merchantApplyNow;

  /// No description provided for @merchantPendingTitle.
  ///
  /// In en, this message translates to:
  /// **'Store Application Pending'**
  String get merchantPendingTitle;

  /// No description provided for @merchantPendingSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Your store \"{storeName}\" is currently under review by our team.'**
  String merchantPendingSubtitle(String storeName);

  /// No description provided for @merchantSuspendedTitle.
  ///
  /// In en, this message translates to:
  /// **'Store Suspended'**
  String get merchantSuspendedTitle;

  /// No description provided for @merchantSuspendedSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Access to \"{storeName}\" is currently suspended. Contact platform support for assistance.'**
  String merchantSuspendedSubtitle(String storeName);

  /// No description provided for @platformStaffWebOnlyNotice.
  ///
  /// In en, this message translates to:
  /// **'Platform Admin Console is available on the web portal. Buyer and Vendor features remain available here.'**
  String get platformStaffWebOnlyNotice;

  /// No description provided for @errorGeneric.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Please try again.'**
  String get errorGeneric;

  /// No description provided for @errorNetwork.
  ///
  /// In en, this message translates to:
  /// **'Unable to reach the server. Check your connection and try again.'**
  String get errorNetwork;

  /// No description provided for @errorUnauthorized.
  ///
  /// In en, this message translates to:
  /// **'Your session has expired. Please sign in again.'**
  String get errorUnauthorized;

  /// No description provided for @errorForbidden.
  ///
  /// In en, this message translates to:
  /// **'You do not have permission to perform this action.'**
  String get errorForbidden;

  /// No description provided for @errorNotFound.
  ///
  /// In en, this message translates to:
  /// **'The requested item could not be found.'**
  String get errorNotFound;

  /// No description provided for @errorRateLimited.
  ///
  /// In en, this message translates to:
  /// **'Too many requests. Please wait a moment and try again.'**
  String get errorRateLimited;

  /// No description provided for @errorConflict.
  ///
  /// In en, this message translates to:
  /// **'This request conflicts with a recent change. Please refresh and try again.'**
  String get errorConflict;

  /// No description provided for @marketplaceSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search products, brands & stores...'**
  String get marketplaceSearchHint;

  /// No description provided for @marketplaceHeroTitle.
  ///
  /// In en, this message translates to:
  /// **'Shop independent stores in one place'**
  String get marketplaceHeroTitle;

  /// No description provided for @marketplaceHeroSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Curated multi-vendor catalog with transparent stock & verified reviews.'**
  String get marketplaceHeroSubtitle;

  /// No description provided for @marketplaceExploreNow.
  ///
  /// In en, this message translates to:
  /// **'Explore Catalog'**
  String get marketplaceExploreNow;

  /// No description provided for @marketplaceCompareTooltip.
  ///
  /// In en, this message translates to:
  /// **'Compare'**
  String get marketplaceCompareTooltip;

  /// No description provided for @marketplaceWishlistTooltip.
  ///
  /// In en, this message translates to:
  /// **'Wishlist'**
  String get marketplaceWishlistTooltip;

  /// No description provided for @marketplaceCategoriesTitle.
  ///
  /// In en, this message translates to:
  /// **'Categories'**
  String get marketplaceCategoriesTitle;

  /// No description provided for @marketplaceHotDealsTitle.
  ///
  /// In en, this message translates to:
  /// **'Hot Deals'**
  String get marketplaceHotDealsTitle;

  /// No description provided for @marketplaceFeaturedTitle.
  ///
  /// In en, this message translates to:
  /// **'Featured Products'**
  String get marketplaceFeaturedTitle;

  /// No description provided for @marketplaceNewArrivalsTitle.
  ///
  /// In en, this message translates to:
  /// **'New Arrivals'**
  String get marketplaceNewArrivalsTitle;

  /// No description provided for @marketplaceStoresTitle.
  ///
  /// In en, this message translates to:
  /// **'Featured Stores'**
  String get marketplaceStoresTitle;

  /// No description provided for @greetingMorning.
  ///
  /// In en, this message translates to:
  /// **'Good morning'**
  String get greetingMorning;

  /// No description provided for @greetingAfternoon.
  ///
  /// In en, this message translates to:
  /// **'Good afternoon'**
  String get greetingAfternoon;

  /// No description provided for @greetingEvening.
  ///
  /// In en, this message translates to:
  /// **'Good evening'**
  String get greetingEvening;

  /// No description provided for @marketplaceGuestShopper.
  ///
  /// In en, this message translates to:
  /// **'Guest Shopper'**
  String get marketplaceGuestShopper;

  /// No description provided for @marketplaceDeliverToSavedAddress.
  ///
  /// In en, this message translates to:
  /// **'Deliver to your saved address'**
  String get marketplaceDeliverToSavedAddress;

  /// No description provided for @marketplaceSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get marketplaceSaved;

  /// No description provided for @marketplaceVisitStore.
  ///
  /// In en, this message translates to:
  /// **'Visit Store'**
  String get marketplaceVisitStore;

  /// No description provided for @marketplaceVerifiedStoreFallback.
  ///
  /// In en, this message translates to:
  /// **'Verified store on MTEcom'**
  String get marketplaceVerifiedStoreFallback;

  /// No description provided for @productAddedToCart.
  ///
  /// In en, this message translates to:
  /// **'Added \"{title}\" to cart'**
  String productAddedToCart(String title);

  /// No description provided for @productViewCart.
  ///
  /// In en, this message translates to:
  /// **'View Cart'**
  String get productViewCart;

  /// No description provided for @productCompareListFull.
  ///
  /// In en, this message translates to:
  /// **'Compare list is full (max 4 products)'**
  String get productCompareListFull;

  /// No description provided for @productRemovedFromCompare.
  ///
  /// In en, this message translates to:
  /// **'Removed from compare'**
  String get productRemovedFromCompare;

  /// No description provided for @productAddedToCompare.
  ///
  /// In en, this message translates to:
  /// **'Added to compare ({count}/4)'**
  String productAddedToCompare(int count);

  /// No description provided for @productUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Unavailable'**
  String get productUnavailable;

  /// No description provided for @productSoldOut.
  ///
  /// In en, this message translates to:
  /// **'Sold out'**
  String get productSoldOut;

  /// No description provided for @productFastDeliveryFreeShipping.
  ///
  /// In en, this message translates to:
  /// **'Fast delivery · Free shipping'**
  String get productFastDeliveryFreeShipping;

  /// No description provided for @productFastDelivery.
  ///
  /// In en, this message translates to:
  /// **'Fast delivery'**
  String get productFastDelivery;

  /// No description provided for @productFreeShipping.
  ///
  /// In en, this message translates to:
  /// **'Free shipping'**
  String get productFreeShipping;

  /// No description provided for @erpOverviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Overview'**
  String get erpOverviewTitle;

  /// No description provided for @erpOrdersTitle.
  ///
  /// In en, this message translates to:
  /// **'Orders'**
  String get erpOrdersTitle;

  /// No description provided for @erpProductsTitle.
  ///
  /// In en, this message translates to:
  /// **'Products'**
  String get erpProductsTitle;

  /// No description provided for @erpInventoryTitle.
  ///
  /// In en, this message translates to:
  /// **'Inventory'**
  String get erpInventoryTitle;

  /// No description provided for @erpCustomersTitle.
  ///
  /// In en, this message translates to:
  /// **'Customers CRM'**
  String get erpCustomersTitle;

  /// No description provided for @erpCouponsTitle.
  ///
  /// In en, this message translates to:
  /// **'Coupons'**
  String get erpCouponsTitle;

  /// No description provided for @erpReviewsTitle.
  ///
  /// In en, this message translates to:
  /// **'Reviews Moderation'**
  String get erpReviewsTitle;

  /// No description provided for @erpTeamTitle.
  ///
  /// In en, this message translates to:
  /// **'Team & Roles'**
  String get erpTeamTitle;

  /// No description provided for @erpAuditLogTitle.
  ///
  /// In en, this message translates to:
  /// **'Audit Log'**
  String get erpAuditLogTitle;

  /// No description provided for @erpStoreSettingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Store Settings'**
  String get erpStoreSettingsTitle;

  /// No description provided for @erpStorefrontCustomizerTitle.
  ///
  /// In en, this message translates to:
  /// **'Storefront Customizer'**
  String get erpStorefrontCustomizerTitle;

  /// No description provided for @erpWarehousesTitle.
  ///
  /// In en, this message translates to:
  /// **'Warehouses'**
  String get erpWarehousesTitle;

  /// No description provided for @erpSuppliersTitle.
  ///
  /// In en, this message translates to:
  /// **'Suppliers'**
  String get erpSuppliersTitle;

  /// No description provided for @erpPurchaseOrdersTitle.
  ///
  /// In en, this message translates to:
  /// **'Purchase Orders'**
  String get erpPurchaseOrdersTitle;

  /// No description provided for @erpTransfersTitle.
  ///
  /// In en, this message translates to:
  /// **'Stock Transfers'**
  String get erpTransfersTitle;

  /// No description provided for @erpMovementsTitle.
  ///
  /// In en, this message translates to:
  /// **'Stock Movements Ledger'**
  String get erpMovementsTitle;

  /// No description provided for @commonSaving.
  ///
  /// In en, this message translates to:
  /// **'Saving...'**
  String get commonSaving;

  /// No description provided for @commonUnknown.
  ///
  /// In en, this message translates to:
  /// **'Unknown'**
  String get commonUnknown;

  /// No description provided for @productDetailAddedToCart.
  ///
  /// In en, this message translates to:
  /// **'Added to cart'**
  String get productDetailAddedToCart;

  /// No description provided for @productDetailEditReview.
  ///
  /// In en, this message translates to:
  /// **'Edit Review'**
  String get productDetailEditReview;

  /// No description provided for @productDetailWriteReviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Write a Review'**
  String get productDetailWriteReviewTitle;

  /// No description provided for @productDetailWriteReviewAction.
  ///
  /// In en, this message translates to:
  /// **'Write Review'**
  String get productDetailWriteReviewAction;

  /// No description provided for @productDetailReviewTitleLabel.
  ///
  /// In en, this message translates to:
  /// **'Title (optional)'**
  String get productDetailReviewTitleLabel;

  /// No description provided for @productDetailReviewBodyLabel.
  ///
  /// In en, this message translates to:
  /// **'Your Review'**
  String get productDetailReviewBodyLabel;

  /// No description provided for @productDetailNotFound.
  ///
  /// In en, this message translates to:
  /// **'Product not found'**
  String get productDetailNotFound;

  /// No description provided for @productDetailInCompareTooltip.
  ///
  /// In en, this message translates to:
  /// **'In compare list'**
  String get productDetailInCompareTooltip;

  /// No description provided for @productDetailAddCompareTooltip.
  ///
  /// In en, this message translates to:
  /// **'Add to compare'**
  String get productDetailAddCompareTooltip;

  /// No description provided for @productDetailOutOfStock.
  ///
  /// In en, this message translates to:
  /// **'Out of Stock'**
  String get productDetailOutOfStock;

  /// No description provided for @productDetailAddToCart.
  ///
  /// In en, this message translates to:
  /// **'Add to Cart'**
  String get productDetailAddToCart;

  /// No description provided for @productDetailStockCountSku.
  ///
  /// In en, this message translates to:
  /// **'{count} in stock · SKU {sku}'**
  String productDetailStockCountSku(int count, String sku);

  /// No description provided for @productDetailInStockSku.
  ///
  /// In en, this message translates to:
  /// **'In stock · SKU {sku}'**
  String productDetailInStockSku(String sku);

  /// No description provided for @productDetailOutOfStockSku.
  ///
  /// In en, this message translates to:
  /// **'Out of stock · SKU {sku}'**
  String productDetailOutOfStockSku(String sku);

  /// No description provided for @productDetailDescription.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get productDetailDescription;

  /// No description provided for @productDetailCustomerReviews.
  ///
  /// In en, this message translates to:
  /// **'Customer Reviews ({count})'**
  String productDetailCustomerReviews(int count);

  /// No description provided for @productDetailNoReviews.
  ///
  /// In en, this message translates to:
  /// **'No reviews yet.'**
  String get productDetailNoReviews;

  /// No description provided for @erpCustomizerThemeUpdated.
  ///
  /// In en, this message translates to:
  /// **'Storefront theme updated'**
  String get erpCustomizerThemeUpdated;

  /// No description provided for @erpCustomizerDeleteSectionTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete Section'**
  String get erpCustomizerDeleteSectionTitle;

  /// No description provided for @erpCustomizerDeleteSectionMessage.
  ///
  /// In en, this message translates to:
  /// **'Remove \"{label}\" from your storefront?'**
  String erpCustomizerDeleteSectionMessage(String label);

  /// No description provided for @erpCustomizerLivePreview.
  ///
  /// In en, this message translates to:
  /// **'Live Preview'**
  String get erpCustomizerLivePreview;

  /// No description provided for @erpCustomizerTabTheme.
  ///
  /// In en, this message translates to:
  /// **'Theme (43)'**
  String get erpCustomizerTabTheme;

  /// No description provided for @erpCustomizerTabSections.
  ///
  /// In en, this message translates to:
  /// **'Sections'**
  String get erpCustomizerTabSections;

  /// No description provided for @erpCustomizerModeLight.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get erpCustomizerModeLight;

  /// No description provided for @erpCustomizerModeDark.
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get erpCustomizerModeDark;

  /// No description provided for @erpCustomizerModeSystem.
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get erpCustomizerModeSystem;

  /// No description provided for @erpCustomizerSaveTheme.
  ///
  /// In en, this message translates to:
  /// **'Save Theme'**
  String get erpCustomizerSaveTheme;

  /// No description provided for @erpCustomizerNoSectionsTitle.
  ///
  /// In en, this message translates to:
  /// **'No storefront sections yet'**
  String get erpCustomizerNoSectionsTitle;

  /// No description provided for @erpCustomizerNoSectionsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Fallback product grid will be displayed to shoppers.'**
  String get erpCustomizerNoSectionsSubtitle;

  /// No description provided for @erpProductSelectCategoryError.
  ///
  /// In en, this message translates to:
  /// **'Please select a category before saving.'**
  String get erpProductSelectCategoryError;

  /// No description provided for @erpProductInvalidPrice.
  ///
  /// In en, this message translates to:
  /// **'Invalid price on variant {index}'**
  String erpProductInvalidPrice(int index);

  /// No description provided for @erpProductInvalidCostPrice.
  ///
  /// In en, this message translates to:
  /// **'Invalid cost price on variant {index}'**
  String erpProductInvalidCostPrice(int index);

  /// No description provided for @erpProductInvalidComparePrice.
  ///
  /// In en, this message translates to:
  /// **'Invalid compare-at price on variant {index}'**
  String erpProductInvalidComparePrice(int index);

  /// No description provided for @erpProductEditTitle.
  ///
  /// In en, this message translates to:
  /// **'Edit Product'**
  String get erpProductEditTitle;

  /// No description provided for @erpProductNewTitle.
  ///
  /// In en, this message translates to:
  /// **'New Product'**
  String get erpProductNewTitle;

  /// No description provided for @erpProductLockedByModeration.
  ///
  /// In en, this message translates to:
  /// **'Locked by Moderation'**
  String get erpProductLockedByModeration;

  /// No description provided for @erpProductSaveAction.
  ///
  /// In en, this message translates to:
  /// **'Save Product'**
  String get erpProductSaveAction;

  /// No description provided for @erpProductSuspendedBannerTitle.
  ///
  /// In en, this message translates to:
  /// **'Suspended by Platform Moderation'**
  String get erpProductSuspendedBannerTitle;

  /// No description provided for @erpProductSuspendedBannerFallback.
  ///
  /// In en, this message translates to:
  /// **'This listing violated marketplace policies and cannot be edited or republished until restored.'**
  String get erpProductSuspendedBannerFallback;

  /// No description provided for @erpProductTitleLabel.
  ///
  /// In en, this message translates to:
  /// **'Product Title'**
  String get erpProductTitleLabel;

  /// No description provided for @erpProductTitleRequired.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get erpProductTitleRequired;

  /// No description provided for @erpProductCategoryLabel.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get erpProductCategoryLabel;

  /// No description provided for @erpProductStatusLabel.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get erpProductStatusLabel;

  /// No description provided for @erpProductSuspendedStatus.
  ///
  /// In en, this message translates to:
  /// **'Suspended by Platform'**
  String get erpProductSuspendedStatus;

  /// No description provided for @erpProductSpecsLabel.
  ///
  /// In en, this message translates to:
  /// **'Specifications (optional)'**
  String get erpProductSpecsLabel;

  /// No description provided for @erpProductFastDeliverySubtitle.
  ///
  /// In en, this message translates to:
  /// **'Highlight expedited fulfillment on storefront cards'**
  String get erpProductFastDeliverySubtitle;

  /// No description provided for @erpProductFreeShippingSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Show free shipping badge for this product'**
  String get erpProductFreeShippingSubtitle;

  /// No description provided for @erpProductImagesHeader.
  ///
  /// In en, this message translates to:
  /// **'Images ({count})'**
  String erpProductImagesHeader(int count);

  /// No description provided for @erpProductUploading.
  ///
  /// In en, this message translates to:
  /// **'Uploading...'**
  String get erpProductUploading;

  /// No description provided for @erpProductUpload.
  ///
  /// In en, this message translates to:
  /// **'Upload'**
  String get erpProductUpload;

  /// No description provided for @erpProductVariantsHeader.
  ///
  /// In en, this message translates to:
  /// **'Variants ({count})'**
  String erpProductVariantsHeader(int count);

  /// No description provided for @erpProductAddVariant.
  ///
  /// In en, this message translates to:
  /// **'Add Variant'**
  String get erpProductAddVariant;

  /// No description provided for @erpProductVariantDefaultLabel.
  ///
  /// In en, this message translates to:
  /// **'Variant {index} (Default)'**
  String erpProductVariantDefaultLabel(int index);

  /// No description provided for @erpProductVariantLabel.
  ///
  /// In en, this message translates to:
  /// **'Variant {index}'**
  String erpProductVariantLabel(int index);

  /// No description provided for @erpProductMarginLabel.
  ///
  /// In en, this message translates to:
  /// **'Margin {pct}%'**
  String erpProductMarginLabel(String pct);

  /// No description provided for @erpProductSkuLabel.
  ///
  /// In en, this message translates to:
  /// **'SKU'**
  String get erpProductSkuLabel;

  /// No description provided for @erpProductPriceLabel.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get erpProductPriceLabel;

  /// No description provided for @erpProductCostLabel.
  ///
  /// In en, this message translates to:
  /// **'Cost'**
  String get erpProductCostLabel;

  /// No description provided for @erpProductCompareAtLabel.
  ///
  /// In en, this message translates to:
  /// **'Compare At (opt)'**
  String get erpProductCompareAtLabel;

  /// No description provided for @erpProductStockLabel.
  ///
  /// In en, this message translates to:
  /// **'Stock'**
  String get erpProductStockLabel;

  /// No description provided for @summarySubtotal.
  ///
  /// In en, this message translates to:
  /// **'Subtotal'**
  String get summarySubtotal;

  /// No description provided for @summaryShipping.
  ///
  /// In en, this message translates to:
  /// **'Shipping'**
  String get summaryShipping;

  /// No description provided for @summaryDiscount.
  ///
  /// In en, this message translates to:
  /// **'Discount'**
  String get summaryDiscount;

  /// No description provided for @summaryTotal.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get summaryTotal;

  /// No description provided for @checkoutTitle.
  ///
  /// In en, this message translates to:
  /// **'Checkout'**
  String get checkoutTitle;

  /// No description provided for @checkoutPlaceOrder.
  ///
  /// In en, this message translates to:
  /// **'Place Order · {total}'**
  String checkoutPlaceOrder(String total);

  /// No description provided for @checkoutShippingAddress.
  ///
  /// In en, this message translates to:
  /// **'Shipping Address'**
  String get checkoutShippingAddress;

  /// No description provided for @checkoutAddNew.
  ///
  /// In en, this message translates to:
  /// **'Add New'**
  String get checkoutAddNew;

  /// No description provided for @checkoutNoAddress.
  ///
  /// In en, this message translates to:
  /// **'No shipping address saved yet.'**
  String get checkoutNoAddress;

  /// No description provided for @checkoutAddShippingAddress.
  ///
  /// In en, this message translates to:
  /// **'Add Shipping Address'**
  String get checkoutAddShippingAddress;

  /// No description provided for @checkoutSaveAddress.
  ///
  /// In en, this message translates to:
  /// **'Save Address'**
  String get checkoutSaveAddress;

  /// No description provided for @checkoutPaymentMethod.
  ///
  /// In en, this message translates to:
  /// **'Payment Method'**
  String get checkoutPaymentMethod;

  /// No description provided for @checkoutCashOnDelivery.
  ///
  /// In en, this message translates to:
  /// **'Cash on Delivery'**
  String get checkoutCashOnDelivery;

  /// No description provided for @checkoutPayUponDelivery.
  ///
  /// In en, this message translates to:
  /// **'Pay upon delivery'**
  String get checkoutPayUponDelivery;

  /// No description provided for @checkoutDevMockPayment.
  ///
  /// In en, this message translates to:
  /// **'Mock Instant Payment'**
  String get checkoutDevMockPayment;

  /// No description provided for @checkoutDevMockPaymentSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Simulated online payment (test mode)'**
  String get checkoutDevMockPaymentSubtitle;

  /// No description provided for @checkoutMethodLabel.
  ///
  /// In en, this message translates to:
  /// **'Method'**
  String get checkoutMethodLabel;

  /// No description provided for @checkoutCodValue.
  ///
  /// In en, this message translates to:
  /// **'Cash on Delivery (COD)'**
  String get checkoutCodValue;

  /// No description provided for @checkoutOrderSummary.
  ///
  /// In en, this message translates to:
  /// **'Order Summary'**
  String get checkoutOrderSummary;

  /// No description provided for @checkoutVendorItems.
  ///
  /// In en, this message translates to:
  /// **'{vendorName} ({count} items)'**
  String checkoutVendorItems(String vendorName, int count);

  /// No description provided for @checkoutCouponLabel.
  ///
  /// In en, this message translates to:
  /// **'Coupon ({code})'**
  String checkoutCouponLabel(String code);

  /// No description provided for @cartEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'Your cart is empty'**
  String get cartEmptyTitle;

  /// No description provided for @cartEmptySubtitle.
  ///
  /// In en, this message translates to:
  /// **'Add products from any store to start shopping.'**
  String get cartEmptySubtitle;

  /// No description provided for @cartBrowseProducts.
  ///
  /// In en, this message translates to:
  /// **'Browse products'**
  String get cartBrowseProducts;

  /// No description provided for @cartResolveBlockers.
  ///
  /// In en, this message translates to:
  /// **'Resolve before checkout:'**
  String get cartResolveBlockers;

  /// No description provided for @cartDiscounts.
  ///
  /// In en, this message translates to:
  /// **'Discounts'**
  String get cartDiscounts;

  /// No description provided for @cartProceedToCheckout.
  ///
  /// In en, this message translates to:
  /// **'Proceed to Checkout ({count})'**
  String cartProceedToCheckout(int count);

  /// No description provided for @cartVendorShipping.
  ///
  /// In en, this message translates to:
  /// **'Ship: {amount}'**
  String cartVendorShipping(String amount);

  /// No description provided for @cartItemSku.
  ///
  /// In en, this message translates to:
  /// **'SKU: {sku}'**
  String cartItemSku(String sku);

  /// No description provided for @cartPriceChangedFrom.
  ///
  /// In en, this message translates to:
  /// **'Price changed from {price}'**
  String cartPriceChangedFrom(String price);

  /// No description provided for @cartCouponHint.
  ///
  /// In en, this message translates to:
  /// **'Store coupon code'**
  String get cartCouponHint;

  /// No description provided for @cartVendorUnavailableHint.
  ///
  /// In en, this message translates to:
  /// **'Store temporarily unavailable'**
  String get cartVendorUnavailableHint;

  /// No description provided for @statusActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get statusActive;

  /// No description provided for @statusDefault.
  ///
  /// In en, this message translates to:
  /// **'Default'**
  String get statusDefault;

  /// No description provided for @statusPublished.
  ///
  /// In en, this message translates to:
  /// **'Published'**
  String get statusPublished;

  /// No description provided for @statusDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get statusDelivered;

  /// No description provided for @statusPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get statusPaid;

  /// No description provided for @statusCompleted.
  ///
  /// In en, this message translates to:
  /// **'Completed'**
  String get statusCompleted;

  /// No description provided for @statusReceived.
  ///
  /// In en, this message translates to:
  /// **'Received'**
  String get statusReceived;

  /// No description provided for @statusApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get statusApproved;

  /// No description provided for @statusPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get statusPending;

  /// No description provided for @statusPendingPayment.
  ///
  /// In en, this message translates to:
  /// **'Pending Payment'**
  String get statusPendingPayment;

  /// No description provided for @statusProcessing.
  ///
  /// In en, this message translates to:
  /// **'Processing'**
  String get statusProcessing;

  /// No description provided for @statusPacked.
  ///
  /// In en, this message translates to:
  /// **'Packed'**
  String get statusPacked;

  /// No description provided for @statusOrdered.
  ///
  /// In en, this message translates to:
  /// **'Ordered'**
  String get statusOrdered;

  /// No description provided for @statusInTransit.
  ///
  /// In en, this message translates to:
  /// **'In Transit'**
  String get statusInTransit;

  /// No description provided for @statusPartial.
  ///
  /// In en, this message translates to:
  /// **'Partial'**
  String get statusPartial;

  /// No description provided for @statusReturnRequested.
  ///
  /// In en, this message translates to:
  /// **'Return Requested'**
  String get statusReturnRequested;

  /// No description provided for @statusDraft.
  ///
  /// In en, this message translates to:
  /// **'Draft'**
  String get statusDraft;

  /// No description provided for @statusLowStock.
  ///
  /// In en, this message translates to:
  /// **'Low Stock'**
  String get statusLowStock;

  /// No description provided for @statusFlagged.
  ///
  /// In en, this message translates to:
  /// **'Flagged'**
  String get statusFlagged;

  /// No description provided for @statusConfirmed.
  ///
  /// In en, this message translates to:
  /// **'Confirmed'**
  String get statusConfirmed;

  /// No description provided for @statusShipped.
  ///
  /// In en, this message translates to:
  /// **'Shipped'**
  String get statusShipped;

  /// No description provided for @statusDispatched.
  ///
  /// In en, this message translates to:
  /// **'Dispatched'**
  String get statusDispatched;

  /// No description provided for @statusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get statusCancelled;

  /// No description provided for @statusSuspended.
  ///
  /// In en, this message translates to:
  /// **'Suspended'**
  String get statusSuspended;

  /// No description provided for @statusRemoved.
  ///
  /// In en, this message translates to:
  /// **'Removed'**
  String get statusRemoved;

  /// No description provided for @statusRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get statusRejected;

  /// No description provided for @statusFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get statusFailed;

  /// No description provided for @statusRefunded.
  ///
  /// In en, this message translates to:
  /// **'Refunded'**
  String get statusRefunded;

  /// No description provided for @statusReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get statusReturned;

  /// No description provided for @statusArchived.
  ///
  /// In en, this message translates to:
  /// **'Archived'**
  String get statusArchived;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
