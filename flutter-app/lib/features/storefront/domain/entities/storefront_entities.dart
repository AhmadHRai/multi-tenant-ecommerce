import 'package:equatable/equatable.dart';
import '../../../../core/models/money.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';

class StoreAnnouncementBar extends Equatable {
  final bool enabled;
  final String text;
  final String? link;

  const StoreAnnouncementBar({
    this.enabled = false,
    this.text = '',
    this.link,
  });

  factory StoreAnnouncementBar.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const StoreAnnouncementBar();
    final r = JsonReader(json, 'StoreAnnouncementBar');
    return StoreAnnouncementBar(
      enabled: r.optBool('enabled') ?? false,
      text: r.optString('text') ?? '',
      link: r.optString('link'),
    );
  }

  @override
  List<Object?> get props => [enabled, text, link];
}

class VendorStorefrontProfile extends Equatable {
  final String id;
  final String slug;
  final String name;
  final String status;
  final String? description;
  final String? logoUrl;
  final String? bannerUrl;
  final String? aboutText;
  final String? returnPolicy;
  final String? shippingPolicy;
  final Money flatShippingFee;
  final String themeName;
  final String themeMode;
  final StoreAnnouncementBar announcementBar;
  final Map<String, String> socialLinks;

  const VendorStorefrontProfile({
    required this.id,
    required this.slug,
    required this.name,
    required this.status,
    this.description,
    this.logoUrl,
    this.bannerUrl,
    this.aboutText,
    this.returnPolicy,
    this.shippingPolicy,
    this.flatShippingFee = Money.zero,
    this.themeName = 'default',
    this.themeMode = 'light',
    this.announcementBar = const StoreAnnouncementBar(),
    this.socialLinks = const {},
  });

  factory VendorStorefrontProfile.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'VendorStorefrontProfile');
    final rawTheme = r.optMap('theme');
    String themeName = 'default';
    String themeMode = 'light';
    StoreAnnouncementBar announcement = const StoreAnnouncementBar();

    if (rawTheme != null) {
      final tr = JsonReader(rawTheme, 'VendorStorefrontProfile.theme');
      themeName = tr.optString('themeName', aliases: const ['name']) ?? 'default';
      themeMode = tr.optString('mode') ?? 'light';
      announcement = StoreAnnouncementBar.fromJson(tr.optMap('announcementBar'));
    }

    final rawSocial = r.optMap('socialLinks');
    final socials = <String, String>{};
    if (rawSocial != null) {
      for (final e in rawSocial.entries) {
        final v = e.value?.toString().trim() ?? '';
        if (v.isNotEmpty) socials[e.key] = v;
      }
    }

    return VendorStorefrontProfile(
      id: r.reqString('id'),
      slug: r.reqString('slug'),
      name: r.reqString('name'),
      status: r.reqString('status'),
      description: r.optString('description'),
      logoUrl: r.optString('logoUrl'),
      bannerUrl: r.optString('bannerUrl'),
      aboutText: r.optString('aboutText'),
      returnPolicy: r.optString('returnPolicy'),
      shippingPolicy: r.optString('shippingPolicy'),
      flatShippingFee: r.optMoney('flatShippingFee') ?? Money.zero,
      themeName: themeName,
      themeMode: themeMode,
      announcementBar: announcement,
      socialLinks: socials,
    );
  }

  bool get isActive => status == 'active';

  @override
  List<Object?> get props => [
        id,
        slug,
        name,
        status,
        description,
        logoUrl,
        bannerUrl,
        aboutText,
        returnPolicy,
        shippingPolicy,
        flatShippingFee,
        themeName,
        themeMode,
        announcementBar,
        socialLinks,
      ];
}

class StoreTestimonialItem extends Equatable {
  final String id;
  final int rating;
  final String? title;
  final String? body;
  final String userName;
  final String productTitle;

  const StoreTestimonialItem({
    required this.id,
    required this.rating,
    this.title,
    this.body,
    required this.userName,
    required this.productTitle,
  });

  factory StoreTestimonialItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'StoreTestimonialItem');
    final userMap = r.optMap('user');
    final productMap = r.optMap('product');
    return StoreTestimonialItem(
      id: r.reqString('id'),
      rating: r.reqInt('rating'),
      title: r.optString('title'),
      body: r.optString('body'),
      userName: userMap != null
          ? (JsonReader(userMap, 'StoreTestimonialItem.user').optString('name') ??
              'Customer')
          : 'Customer',
      productTitle: productMap != null
          ? (JsonReader(productMap, 'StoreTestimonialItem.product')
                  .optString('title') ??
              '')
          : '',
    );
  }

  @override
  List<Object?> get props => [id, rating, title, body, userName, productTitle];
}

class StoreSectionItem extends Equatable {
  final String id;
  final String vendorId;
  final String type;
  final String? title;
  final int order;
  final bool isVisible;
  final Map<String, dynamic> config;
  final List<ProductItem> resolvedProducts;
  final List<CategoryItem> resolvedCategories;
  final List<StoreTestimonialItem> resolvedTestimonials;

  const StoreSectionItem({
    required this.id,
    required this.vendorId,
    required this.type,
    this.title,
    required this.order,
    required this.isVisible,
    this.config = const {},
    this.resolvedProducts = const [],
    this.resolvedCategories = const [],
    this.resolvedTestimonials = const [],
  });

  factory StoreSectionItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'StoreSectionItem');
    return StoreSectionItem(
      id: r.reqString('id'),
      vendorId: r.reqString('vendorId'),
      type: r.reqString('type'),
      title: r.optString('title'),
      order: r.optInt('order') ?? 0,
      isVisible: r.optBool('isVisible') ?? true,
      config: r.optMap('config') ?? const {},
      resolvedProducts: r.optList<ProductItem>(
            'resolvedProducts',
            ProductItem.fromJson,
            aliases: const ['products'],
          ) ??
          const [],
      resolvedCategories: r.optList<CategoryItem>(
            'resolvedCategories',
            CategoryItem.fromJson,
            aliases: const ['categories'],
          ) ??
          const [],
      resolvedTestimonials: r.optList<StoreTestimonialItem>(
            'resolvedTestimonials',
            StoreTestimonialItem.fromJson,
            aliases: const ['testimonials'],
          ) ??
          const [],
    );
  }

  @override
  List<Object?> get props => [
        id,
        vendorId,
        type,
        title,
        order,
        isVisible,
        config,
        resolvedProducts,
        resolvedCategories,
        resolvedTestimonials,
      ];
}
