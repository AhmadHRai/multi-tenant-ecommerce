// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appName => 'MTEcom';

  @override
  String get commonRetry => 'إعادة المحاولة';

  @override
  String get commonCancel => 'إلغاء';

  @override
  String get commonConfirm => 'تأكيد';

  @override
  String get commonSave => 'حفظ';

  @override
  String get commonDelete => 'حذف';

  @override
  String get commonEdit => 'تعديل';

  @override
  String get commonClose => 'إغلاق';

  @override
  String get commonLoading => 'جاري التحميل...';

  @override
  String get commonSearch => 'بحث';

  @override
  String get commonApply => 'تطبيق';

  @override
  String get commonClear => 'مسح';

  @override
  String get commonSeeAll => 'عرض الكل';

  @override
  String get commonSignIn => 'تسجيل الدخول';

  @override
  String get commonSignOut => 'تسجيل الخروج';

  @override
  String get commonCreateAccount => 'إنشاء حساب';

  @override
  String get navBuyerHome => 'الرئيسية';

  @override
  String get navBuyerBrowse => 'الفئات';

  @override
  String get navBuyerCart => 'السلة';

  @override
  String get navBuyerOrders => 'طلباتي';

  @override
  String get navBuyerAccount => 'حسابي';

  @override
  String get navMerchantOverview => 'نظرة عامة';

  @override
  String get navMerchantOrders => 'الطلبات';

  @override
  String get navMerchantProducts => 'المنتجات';

  @override
  String get navMerchantInventory => 'المخزون';

  @override
  String get navMerchantMore => 'المزيد';

  @override
  String get authWelcomeBack => 'مرحباً بعودتك';

  @override
  String get authLoginSubtitle =>
      'سجل دخولك للتسوق وتتبع طلباتك أو إدارة متجرك';

  @override
  String get authCreateAccountTitle => 'إنشاء حساب جديد';

  @override
  String get authRegisterSubtitle => 'انضم إلى MTEcom للتسوق من أفضل المتاجر';

  @override
  String get authEmailLabel => 'البريد الإلكتروني';

  @override
  String get authPasswordLabel => 'كلمة المرور';

  @override
  String get authNameLabel => 'الاسم الكامل';

  @override
  String get authConfirmPasswordLabel => 'تأكيد كلمة المرور';

  @override
  String get authForgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get authForgotPasswordTitle => 'استعادة كلمة المرور';

  @override
  String get authForgotPasswordSubtitle =>
      'أدخل بريدك الإلكتروني وسنرسل لك رمز الاستعادة.';

  @override
  String get authSendResetLink => 'إرسال تعليمات الاستعادة';

  @override
  String get authResetEmailSent =>
      'إذا كان البريد مسجلاً لدينا فقد تم إرسال تعليمات الاستعادة.';

  @override
  String get authResetTokenLabel => 'رمز الاستعادة';

  @override
  String get authNewPasswordLabel => 'كلمة المرور الجديدة';

  @override
  String get authResetPasswordAction => 'تحديث كلمة المرور';

  @override
  String get authResetSuccess =>
      'تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.';

  @override
  String get authNoAccount => 'جديد في MTEcom؟';

  @override
  String get authHaveAccount => 'لديك حساب بالفعل؟';

  @override
  String get authContinueAsGuest => 'متابعة التصفح كزائر';

  @override
  String get authCartMergedBanner => 'تم دمج سلة الزائر في حسابك بنجاح.';

  @override
  String get gateMaintenanceTitle => 'صيانة مجدولة';

  @override
  String get gateMaintenanceFallback =>
      'نقوم حالياً بأعمال صيانة لتحسين تجربتك. يرجى المحاولة لاحقاً.';

  @override
  String get gateForceUpdateTitle => 'تحديث مطلوب';

  @override
  String gateForceUpdateMessage(String latestVersion) {
    return 'يتطلب الاستمرار تحديث التطبيق إلى الإصدار ($latestVersion).';
  }

  @override
  String get gateUpdateNow => 'تحديث الآن';

  @override
  String get modeSwitchToMerchant => 'التبديل إلى لوحة التاجر';

  @override
  String get modeSwitchToBuyer => 'التبديل إلى وضع المتسوق';

  @override
  String get merchantSelectStore => 'اختر المتجر';

  @override
  String get merchantNoStoreTitle => 'ابدأ البيع على MTEcom';

  @override
  String get merchantNoStoreSubtitle =>
      'قدّم طلب فتح متجر لإدارة منتجاتك ومخزونك وطلباتك من هاتفك.';

  @override
  String get merchantApplyNow => 'افتح متجرك الآن';

  @override
  String get merchantPendingTitle => 'طلب المتجر قيد المراجعة';

  @override
  String merchantPendingSubtitle(String storeName) {
    return 'متجرك \"$storeName\" قيد المراجعة حالياً من قبل فريقنا.';
  }

  @override
  String get merchantSuspendedTitle => 'المتجر موقوف مؤقتاً';

  @override
  String merchantSuspendedSubtitle(String storeName) {
    return 'تم تعليق الوصول إلى \"$storeName\" حالياً. تواصل مع الدعم للمساعدة.';
  }

  @override
  String get platformStaffWebOnlyNotice =>
      'لوحة إدارة المنصة متاحة عبر بوابة الويب فقط. ميزات المتسوق والتاجر متاحة هنا.';

  @override
  String get errorGeneric => 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.';

  @override
  String get errorNetwork =>
      'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مجدداً.';

  @override
  String get errorUnauthorized => 'انتهت جلستك. يرجى تسجيل الدخول مجدداً.';

  @override
  String get errorForbidden => 'ليس لديك صلاحية تنفيذ هذا الإجراء.';

  @override
  String get errorNotFound => 'العنصر المطلوب غير موجود.';

  @override
  String get errorRateLimited =>
      'طلبات كثيرة جداً. يرجى الانتظار قليلاً والمحاولة مجدداً.';

  @override
  String get errorConflict =>
      'تعارض الطلب مع تحديث حديث. يرجى التحديث والمحاولة مجدداً.';

  @override
  String get marketplaceSearchHint => 'ابحث عن المنتجات والعلامات والمتاجر...';

  @override
  String get marketplaceHeroTitle => 'نجهّز لكم كل ماتحبون';

  @override
  String get marketplaceHeroSubtitle =>
      'متاجر موثوقة ومخزون شفاف وتقييمات حقيقية.';

  @override
  String get marketplaceExploreNow => 'تصفح الآن';

  @override
  String get marketplaceCompareTooltip => 'مقارنة';

  @override
  String get marketplaceWishlistTooltip => 'المفضلة';

  @override
  String get marketplaceCategoriesTitle => 'الأقسام';

  @override
  String get marketplaceHotDealsTitle => 'عروض التوفير';

  @override
  String get marketplaceFeaturedTitle => 'مختارات مميزة';

  @override
  String get marketplaceNewArrivalsTitle => 'وصل حديثاً';

  @override
  String get marketplaceStoresTitle => 'متاجر مميزة';

  @override
  String get greetingMorning => 'صباح الخير';

  @override
  String get greetingAfternoon => 'مساء الخير';

  @override
  String get greetingEvening => 'مساء الخير';

  @override
  String get marketplaceGuestShopper => 'ضيفنا العزيز';

  @override
  String get marketplaceDeliverToSavedAddress => 'التوصيل إلى موقعك المحدد';

  @override
  String get marketplaceSaved => 'المفضلة';

  @override
  String get marketplaceVisitStore => 'تصفح المتجر';

  @override
  String get marketplaceVerifiedStoreFallback => 'متجر موثّق على MTEcom';

  @override
  String productAddedToCart(String title) {
    return 'تمت إضافة \"$title\" إلى السلة';
  }

  @override
  String get productViewCart => 'السلة';

  @override
  String get productCompareListFull =>
      'قائمة المقارنة ممتلئة (الحد الأقصى 4 منتجات)';

  @override
  String get productRemovedFromCompare => 'تمت الإزالة من المقارنة';

  @override
  String productAddedToCompare(int count) {
    return 'تمت الإضافة للمقارنة ($count/4)';
  }

  @override
  String get productUnavailable => 'غير متوفر';

  @override
  String get productSoldOut => 'نفدت الكمية';

  @override
  String get productFastDeliveryFreeShipping => 'توصيل سريع · شحن مجاني';

  @override
  String get productFastDelivery => 'توصيل سريع';

  @override
  String get productFreeShipping => 'شحن مجاني';

  @override
  String get erpOverviewTitle => 'نظرة عامة';

  @override
  String get erpOrdersTitle => 'الطلبات';

  @override
  String get erpProductsTitle => 'المنتجات';

  @override
  String get erpInventoryTitle => 'المخزون';

  @override
  String get erpCustomersTitle => 'العملاء';

  @override
  String get erpCouponsTitle => 'القسائم';

  @override
  String get erpReviewsTitle => 'إدارة التقييمات';

  @override
  String get erpTeamTitle => 'الفريق والصلاحيات';

  @override
  String get erpAuditLogTitle => 'سجل التدقيق';

  @override
  String get erpStoreSettingsTitle => 'إعدادات المتجر';

  @override
  String get erpStorefrontCustomizerTitle => 'تخصيص الواجهة';

  @override
  String get erpWarehousesTitle => 'المستودعات';

  @override
  String get erpSuppliersTitle => 'الموردون';

  @override
  String get erpPurchaseOrdersTitle => 'أوامر الشراء';

  @override
  String get erpTransfersTitle => 'التحويلات المخزنية';

  @override
  String get erpMovementsTitle => 'سجل حركة المخزون';

  @override
  String get commonSaving => 'جاري الحفظ...';

  @override
  String get commonUnknown => 'غير معروف';

  @override
  String get productDetailAddedToCart => 'تمت الإضافة إلى السلة';

  @override
  String get productDetailEditReview => 'تعديل التقييم';

  @override
  String get productDetailWriteReviewTitle => 'كتابة تقييم';

  @override
  String get productDetailWriteReviewAction => 'أضف تقييم';

  @override
  String get productDetailReviewTitleLabel => 'العنوان (اختياري)';

  @override
  String get productDetailReviewBodyLabel => 'تقييمك';

  @override
  String get productDetailNotFound => 'المنتج غير موجود';

  @override
  String get productDetailInCompareTooltip => 'في قائمة المقارنة';

  @override
  String get productDetailAddCompareTooltip => 'إضافة للمقارنة';

  @override
  String get productDetailOutOfStock => 'نفدت الكمية';

  @override
  String get productDetailAddToCart => 'أضف إلى السلة';

  @override
  String productDetailStockCountSku(int count, String sku) {
    return 'متوفر $count · رمز SKU $sku';
  }

  @override
  String productDetailInStockSku(String sku) {
    return 'متوفر · رمز SKU $sku';
  }

  @override
  String productDetailOutOfStockSku(String sku) {
    return 'نفدت الكمية · رمز SKU $sku';
  }

  @override
  String get productDetailDescription => 'الوصف';

  @override
  String productDetailCustomerReviews(int count) {
    return 'تقييمات العملاء ($count)';
  }

  @override
  String get productDetailNoReviews => 'لا توجد تقييمات بعد.';

  @override
  String get erpCustomizerThemeUpdated => 'تم تحديث مظهر المتجر';

  @override
  String get erpCustomizerDeleteSectionTitle => 'حذف القسم';

  @override
  String erpCustomizerDeleteSectionMessage(String label) {
    return 'إزالة \"$label\" من واجهة متجرك؟';
  }

  @override
  String get erpCustomizerLivePreview => 'معاينة مباشرة';

  @override
  String get erpCustomizerTabTheme => 'المظهر (43)';

  @override
  String get erpCustomizerTabSections => 'الأقسام';

  @override
  String get erpCustomizerModeLight => 'فاتح';

  @override
  String get erpCustomizerModeDark => 'داكن';

  @override
  String get erpCustomizerModeSystem => 'النظام';

  @override
  String get erpCustomizerSaveTheme => 'حفظ المظهر';

  @override
  String get erpCustomizerNoSectionsTitle => 'لا توجد أقسام للواجهة بعد';

  @override
  String get erpCustomizerNoSectionsSubtitle =>
      'سيتم عرض شبكة المنتجات الافتراضية للمتسوقين.';

  @override
  String get erpProductSelectCategoryError => 'يرجى اختيار الفئة قبل الحفظ.';

  @override
  String erpProductInvalidPrice(int index) {
    return 'السعر غير صالح في المتغير $index';
  }

  @override
  String erpProductInvalidCostPrice(int index) {
    return 'سعر التكلفة غير صالح في المتغير $index';
  }

  @override
  String erpProductInvalidComparePrice(int index) {
    return 'سعر المقارنة غير صالح في المتغير $index';
  }

  @override
  String get erpProductEditTitle => 'تعديل المنتج';

  @override
  String get erpProductNewTitle => 'منتج جديد';

  @override
  String get erpProductLockedByModeration => 'مقفول من الإدارة';

  @override
  String get erpProductSaveAction => 'حفظ المنتج';

  @override
  String get erpProductSuspendedBannerTitle => 'تم الإيقاف من إدارة المنصة';

  @override
  String get erpProductSuspendedBannerFallback =>
      'خالف هذا المنتج سياسات المنصة ولا يمكن تعديله أو إعادة نشره حتى تتم استعادته.';

  @override
  String get erpProductTitleLabel => 'اسم المنتج';

  @override
  String get erpProductTitleRequired => 'العنوان';

  @override
  String get erpProductCategoryLabel => 'الفئة';

  @override
  String get erpProductStatusLabel => 'الحالة';

  @override
  String get erpProductSuspendedStatus => 'موقوف من المنصة';

  @override
  String get erpProductSpecsLabel => 'المواصفات (اختياري)';

  @override
  String get erpProductFastDeliverySubtitle =>
      'إبراز التوصيل السريع على بطاقات المتجر';

  @override
  String get erpProductFreeShippingSubtitle =>
      'عرض شارة الشحن المجاني لهذا المنتج';

  @override
  String erpProductImagesHeader(int count) {
    return 'الصور ($count)';
  }

  @override
  String get erpProductUploading => 'جاري الرفع...';

  @override
  String get erpProductUpload => 'رفع';

  @override
  String erpProductVariantsHeader(int count) {
    return 'المتغيرات ($count)';
  }

  @override
  String get erpProductAddVariant => 'إضافة متغير';

  @override
  String erpProductVariantDefaultLabel(int index) {
    return 'المتغير $index (افتراضي)';
  }

  @override
  String erpProductVariantLabel(int index) {
    return 'المتغير $index';
  }

  @override
  String erpProductMarginLabel(String pct) {
    return 'الهامش $pct%';
  }

  @override
  String get erpProductSkuLabel => 'رمز SKU';

  @override
  String get erpProductPriceLabel => 'السعر';

  @override
  String get erpProductCostLabel => 'التكلفة';

  @override
  String get erpProductCompareAtLabel => 'سعر المقارنة (اختياري)';

  @override
  String get erpProductStockLabel => 'المخزون';

  @override
  String get summarySubtotal => 'المجموع الفرعي';

  @override
  String get summaryShipping => 'الشحن';

  @override
  String get summaryDiscount => 'الخصم';

  @override
  String get summaryTotal => 'الإجمالي';

  @override
  String get checkoutTitle => 'إتمام الشراء';

  @override
  String checkoutPlaceOrder(String total) {
    return 'تأكيد الطلب · $total';
  }

  @override
  String get checkoutShippingAddress => 'عنوان الشحن';

  @override
  String get checkoutAddNew => 'إضافة جديد';

  @override
  String get checkoutNoAddress => 'لا يوجد عنوان شحن محفوظ بعد.';

  @override
  String get checkoutAddShippingAddress => 'إضافة عنوان شحن';

  @override
  String get checkoutSaveAddress => 'حفظ العنوان';

  @override
  String get checkoutPaymentMethod => 'طريقة الدفع';

  @override
  String get checkoutCashOnDelivery => 'الدفع عند الاستلام';

  @override
  String get checkoutPayUponDelivery => 'الدفع نقداً عند التوصيل';

  @override
  String get checkoutDevMockPayment => 'دفع فوري تجريبي';

  @override
  String get checkoutDevMockPaymentSubtitle =>
      'محاكاة الدفع الإلكتروني (وضع الاختبار)';

  @override
  String get checkoutMethodLabel => 'الطريقة';

  @override
  String get checkoutCodValue => 'الدفع عند الاستلام (COD)';

  @override
  String get checkoutOrderSummary => 'ملخص الطلب';

  @override
  String checkoutVendorItems(String vendorName, int count) {
    return '$vendorName ($count عناصر)';
  }

  @override
  String checkoutCouponLabel(String code) {
    return 'قسيمة ($code)';
  }

  @override
  String get cartEmptyTitle => 'سلة التسوق فارغة';

  @override
  String get cartEmptySubtitle => 'أضف منتجات من أي متجر لبدء التسوق.';

  @override
  String get cartBrowseProducts => 'تصفح المنتجات';

  @override
  String get cartResolveBlockers => 'يرجى المعالجة قبل إتمام الشراء:';

  @override
  String get cartDiscounts => 'الخصومات';

  @override
  String cartProceedToCheckout(int count) {
    return 'المتابعة لإتمام الشراء ($count)';
  }

  @override
  String cartVendorShipping(String amount) {
    return 'الشحن: $amount';
  }

  @override
  String cartItemSku(String sku) {
    return 'رمز SKU: $sku';
  }

  @override
  String cartPriceChangedFrom(String price) {
    return 'تغير السعر من $price';
  }

  @override
  String get cartCouponHint => 'رمز قسيمة المتجر';

  @override
  String get cartVendorUnavailableHint => 'المتجر غير متاح مؤقتاً';

  @override
  String get statusActive => 'نشط';

  @override
  String get statusDefault => 'افتراضي';

  @override
  String get statusPublished => 'منشور';

  @override
  String get statusDelivered => 'تم التوصيل';

  @override
  String get statusPaid => 'مدفوع';

  @override
  String get statusCompleted => 'مكتمل';

  @override
  String get statusReceived => 'تم الاستلام';

  @override
  String get statusApproved => 'مقبول';

  @override
  String get statusPending => 'قيد الانتظار';

  @override
  String get statusPendingPayment => 'في انتظار الدفع';

  @override
  String get statusProcessing => 'قيد المعالجة';

  @override
  String get statusPacked => 'تم التجهيز';

  @override
  String get statusOrdered => 'تم الطلب';

  @override
  String get statusInTransit => 'في الطريق';

  @override
  String get statusPartial => 'جزئي';

  @override
  String get statusReturnRequested => 'طلب إرجاع';

  @override
  String get statusDraft => 'مسودة';

  @override
  String get statusLowStock => 'مخزون منخفض';

  @override
  String get statusFlagged => 'مُبلّغ عنه';

  @override
  String get statusConfirmed => 'مؤكد';

  @override
  String get statusShipped => 'تم الشحن';

  @override
  String get statusDispatched => 'تم الإرسال';

  @override
  String get statusCancelled => 'ملغي';

  @override
  String get statusSuspended => 'موقوف';

  @override
  String get statusRemoved => 'محذوف';

  @override
  String get statusRejected => 'مرفوض';

  @override
  String get statusFailed => 'فشل';

  @override
  String get statusRefunded => 'مسترد';

  @override
  String get statusReturned => 'مُرجع';

  @override
  String get statusArchived => 'مؤرشف';
}
