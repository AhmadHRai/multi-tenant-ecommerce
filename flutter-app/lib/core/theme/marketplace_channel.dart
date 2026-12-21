import 'package:equatable/equatable.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Consumer marketplace channel / vertical with its own full-chrome ambient
/// color system (header wash, active pills, promo gradient, category pastels,
/// product prices, quick-add buttons, and bottom nav indicator).
@immutable
class MarketplaceChannel extends Equatable {
  final String id;
  final String labelEn;
  final String labelAr;
  final String searchHintEn;
  final String searchHintAr;
  final String promoHeadlineEn;
  final String promoHeadlineAr;
  final String promoSubEn;
  final String promoSubAr;
  final IconData icon;
  final Color primary;
  final Color primaryDeep;
  final Color pastelSurface;
  final Color headerWashStart;
  final Color headerWashEnd;
  final List<Color> bannerGradient;
  final String? categorySlugHint;

  const MarketplaceChannel({
    required this.id,
    required this.labelEn,
    required this.labelAr,
    required this.searchHintEn,
    required this.searchHintAr,
    required this.promoHeadlineEn,
    required this.promoHeadlineAr,
    required this.promoSubEn,
    required this.promoSubAr,
    required this.icon,
    required this.primary,
    required this.primaryDeep,
    required this.pastelSurface,
    required this.headerWashStart,
    required this.headerWashEnd,
    required this.bannerGradient,
    this.categorySlugHint,
  });

  String label(bool isArabic) => isArabic ? labelAr : labelEn;
  String searchHint(bool isArabic) => isArabic ? searchHintAr : searchHintEn;
  String promoHeadline(bool isArabic) =>
      isArabic ? promoHeadlineAr : promoHeadlineEn;
  String promoSub(bool isArabic) => isArabic ? promoSubAr : promoSubEn;

  static const MarketplaceChannel mall = MarketplaceChannel(
    id: 'mall',
    labelEn: 'Marketplace',
    labelAr: 'المتجر',
    searchHintEn: 'Search fashion, electronics & home...',
    searchHintAr: 'ابحث عن : الأزياء والإلكترونيات...',
    promoHeadlineEn: 'Curated Brands, Delivered Fast',
    promoHeadlineAr: 'نجهّز لكم كل ماتحبون',
    promoSubEn: 'Verified independent stores & authentic picks',
    promoSubAr: 'متاجر موثوقة وتجربة تسوّق استثنائية',
    icon: Icons.shopping_bag_outlined,
    primary: Color(0xFF2563EB),
    primaryDeep: Color(0xFF1D4ED8),
    pastelSurface: Color(0xFFEFF6FF),
    headerWashStart: Color(0xFFDBEAFE),
    headerWashEnd: Color(0xFFFAFAFA),
    bannerGradient: [Color(0xFF3B82F6), Color(0xFF1D4ED8)],
  );

  static const MarketplaceChannel dining = MarketplaceChannel(
    id: 'dining',
    labelEn: 'Taste',
    labelAr: 'مذاق',
    searchHintEn: 'Search dishes, cafes & fresh picks...',
    searchHintAr: 'ابحث عن : المأكولات والمشروبات...',
    promoHeadlineEn: 'Fresh Picks, Hot Offers Daily',
    promoHeadlineAr: 'أشهى العروض تصلك بسرعة',
    promoSubEn: 'Handpicked gourmet stores with live tracking',
    promoSubAr: 'جودة عالية وتوصيل سريع حتى بابك',
    icon: Icons.restaurant_menu_rounded,
    primary: Color(0xFFC8232C),
    primaryDeep: Color(0xFF991B1B),
    pastelSurface: Color(0xFFFDECEC),
    headerWashStart: Color(0xFFFAD4D6),
    headerWashEnd: Color(0xFFFFFAFA),
    bannerGradient: [Color(0xFFEF4444), Color(0xFFB91C1C)],
  );

  static const MarketplaceChannel hyper = MarketplaceChannel(
    id: 'hyper',
    labelEn: 'Hyper',
    labelAr: 'هايبر',
    searchHintEn: 'Search groceries & daily essentials...',
    searchHintAr: 'ابحث عن : المنتجات الطازجة والمجمدات...',
    promoHeadlineEn: 'Everyday Essentials, Smart Savings',
    promoHeadlineAr: 'عروض التوفير اليومية لك ولعائلتك',
    promoSubEn: 'Stock up from trusted hypermarkets & stores',
    promoSubAr: 'منتجات طازجة بأسعار تنافسية وتوصيل مضمون',
    icon: Icons.local_grocery_store_outlined,
    primary: Color(0xFF1B85B8),
    primaryDeep: Color(0xFF0369A1),
    pastelSurface: Color(0xFFE8F5FC),
    headerWashStart: Color(0xFFCDE9F8),
    headerWashEnd: Color(0xFFF8FCFF),
    bannerGradient: [Color(0xFF38BDF8), Color(0xFF0284C7)],
  );

  static const MarketplaceChannel global = MarketplaceChannel(
    id: 'global',
    labelEn: 'Global',
    labelAr: 'عالمي',
    searchHintEn: 'Search international & flagship brands...',
    searchHintAr: 'ابحث عن : الماركات العالمية...',
    promoHeadlineEn: 'Global Flagships, One Checkout',
    promoHeadlineAr: 'ماركات عالمية في سلة واحدة',
    promoSubEn: 'Multi-vendor checkout with transparent pricing',
    promoSubAr: 'تسوق عالمي بأسعار واضحة وضمان أصالة',
    icon: Icons.public_rounded,
    primary: Color(0xFF0D9488),
    primaryDeep: Color(0xFF0F766E),
    pastelSurface: Color(0xFFE6FAF7),
    headerWashStart: Color(0xFFC6F1EB),
    headerWashEnd: Color(0xFFF7FEFD),
    bannerGradient: [Color(0xFF2DD4BF), Color(0xFF0F766E)],
  );

  static const MarketplaceChannel deals = MarketplaceChannel(
    id: 'deals',
    labelEn: 'Flash',
    labelAr: 'عروض',
    searchHintEn: 'Search verified real discounts...',
    searchHintAr: 'ابحث عن : أقوى التخفيضات...',
    promoHeadlineEn: 'Verified Real Discounts Only',
    promoHeadlineAr: 'تخفيضات حقيقية بدون مبالغة',
    promoSubEn: 'Every deal checked against real compare-at prices',
    promoSubAr: 'خصومات موثقة مباشرة من المتاجر',
    icon: Icons.bolt_rounded,
    primary: Color(0xFF7C3AED),
    primaryDeep: Color(0xFF5B21B6),
    pastelSurface: Color(0xFFF3EEFF),
    headerWashStart: Color(0xFFE1D4FE),
    headerWashEnd: Color(0xFFFCFAFF),
    bannerGradient: [Color(0xFFA78BFA), Color(0xFF6D28D9)],
  );

  static const List<MarketplaceChannel> all = <MarketplaceChannel>[
    mall,
    dining,
    hyper,
    global,
    deals,
  ];

  @override
  List<Object?> get props => [id];
}

class MarketplaceChannelCubit extends Cubit<MarketplaceChannel> {
  MarketplaceChannelCubit() : super(MarketplaceChannel.mall);

  void select(MarketplaceChannel channel) => emit(channel);
}
