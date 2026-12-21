import 'package:equatable/equatable.dart';
import '../../../../core/models/money.dart';
import '../../../../core/parsing/json_reader.dart';

class ProductImageItem extends Equatable {
  final String id;
  final String url;
  final int order;
  final String? variantId;

  const ProductImageItem({
    required this.id,
    required this.url,
    required this.order,
    this.variantId,
  });

  factory ProductImageItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ProductImageItem');
    return ProductImageItem(
      id: r.reqString('id'),
      url: r.reqString('url'),
      order: r.optInt('order') ?? 0,
      variantId: r.optString('variantId'),
    );
  }

  @override
  List<Object?> get props => [id, url, order, variantId];
}

class ProductVariantItem extends Equatable {
  final String id;
  final String productId;
  final String sku;
  final Money price;
  final Money? compareAtPrice;
  final Money costPrice;
  final String? barcode;
  final bool trackInventory;
  final int stock;
  final Map<String, String> attributes;
  final bool isDefault;

  const ProductVariantItem({
    required this.id,
    required this.productId,
    required this.sku,
    required this.price,
    this.compareAtPrice,
    this.costPrice = Money.zero,
    this.barcode,
    this.trackInventory = true,
    required this.stock,
    this.attributes = const {},
    this.isDefault = false,
  });

  factory ProductVariantItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ProductVariantItem');
    final rawAttrs = r.optMap('attributes');
    final attrs = <String, String>{};
    if (rawAttrs != null) {
      for (final entry in rawAttrs.entries) {
        final v = entry.value?.toString().trim() ?? '';
        if (v.isNotEmpty) {
          attrs[entry.key] = v;
        }
      }
    }
    return ProductVariantItem(
      id: r.reqString('id'),
      productId: r.optString('productId') ?? '',
      sku: r.reqString('sku'),
      price: r.reqMoney('price'),
      compareAtPrice: r.optMoney('compareAtPrice'),
      costPrice: r.optMoney('costPrice') ?? Money.zero,
      barcode: r.optString('barcode'),
      trackInventory: r.optBool('trackInventory') ?? true,
      stock: r.reqInt('stock'),
      attributes: attrs,
      isDefault: r.optBool('isDefault') ?? false,
    );
  }

  bool get isInStock => !trackInventory || stock > 0;
  bool get hasGenuineDiscount =>
      compareAtPrice != null && compareAtPrice! > price;

  @override
  List<Object?> get props => [
        id,
        productId,
        sku,
        price,
        compareAtPrice,
        costPrice,
        barcode,
        trackInventory,
        stock,
        attributes,
        isDefault,
      ];
}

class ProductVendorInfo extends Equatable {
  final String id;
  final String name;
  final String slug;
  final String? logoUrl;
  final String? status;

  const ProductVendorInfo({
    required this.id,
    required this.name,
    required this.slug,
    this.logoUrl,
    this.status,
  });

  factory ProductVendorInfo.fromJson(
    Map<String, dynamic> json, {
    String? fallbackId,
  }) {
    final r = JsonReader(json, 'ProductVendorInfo');
    final id = r.optString('id') ??
        (fallbackId != null && fallbackId.isNotEmpty
            ? fallbackId
            : r.reqString('id'));
    return ProductVendorInfo(
      id: id,
      name: r.reqString('name'),
      slug: r.reqString('slug'),
      logoUrl: r.optString('logoUrl'),
      status: r.optString('status'),
    );
  }

  @override
  List<Object?> get props => [id, name, slug, logoUrl, status];
}

class ProductItem extends Equatable {
  final String id;
  final String vendorId;
  final String categoryId;
  final String title;
  final String description;
  final String? specifications;
  final String status;
  final String? moderationReason;
  final DateTime? moderatedAt;
  final Money? basePrice;
  final bool fastDelivery;
  final bool freeShipping;
  final double avgRating;
  final int reviewCount;
  final List<ProductImageItem> images;
  final List<ProductVariantItem> variants;
  final ProductVendorInfo? vendor;
  final String? categoryName;
  final String? categorySlug;

  const ProductItem({
    required this.id,
    required this.vendorId,
    required this.categoryId,
    required this.title,
    required this.description,
    this.specifications,
    this.status = 'published',
    this.moderationReason,
    this.moderatedAt,
    this.basePrice,
    this.fastDelivery = false,
    this.freeShipping = false,
    this.avgRating = 0,
    this.reviewCount = 0,
    this.images = const [],
    this.variants = const [],
    this.vendor,
    this.categoryName,
    this.categorySlug,
  });

  factory ProductItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ProductItem');
    final vendorId = r.reqString('vendorId');
    final rawVendor = r.optMap('vendor');
    final rawCategory = r.optMap('category');

    return ProductItem(
      id: r.reqString('id'),
      vendorId: vendorId,
      categoryId: r.optString('categoryId') ?? '',
      title: r.reqString('title'),
      description: r.optString('description') ?? '',
      specifications: r.optString('specifications'),
      status: r.reqString('status'),
      moderationReason: r.optString('moderationReason'),
      moderatedAt: r.optDateTime('moderatedAt'),
      basePrice: r.optMoney('basePrice'),
      fastDelivery: r.optBool('fastDelivery') ?? false,
      freeShipping: r.optBool('freeShipping') ?? false,
      avgRating: r.optDouble('avgRating') ?? 0,
      reviewCount: r.optInt('reviewCount') ?? 0,
      images: r.optList<ProductImageItem>('images', ProductImageItem.fromJson) ??
          const <ProductImageItem>[],
      variants:
          r.optList<ProductVariantItem>('variants', ProductVariantItem.fromJson) ??
              const <ProductVariantItem>[],
      vendor: rawVendor != null
          ? ProductVendorInfo.fromJson(rawVendor, fallbackId: vendorId)
          : null,
      categoryName: rawCategory != null
          ? JsonReader(rawCategory, 'ProductItem.category').optString('name')
          : null,
      categorySlug: rawCategory != null
          ? JsonReader(rawCategory, 'ProductItem.category').optString('slug')
          : null,
    );
  }

  ProductVariantItem? get defaultVariant {
    if (variants.isEmpty) return null;
    for (final v in variants) {
      if (v.isDefault) return v;
    }
    return variants.first;
  }

  Money get displayPrice => defaultVariant?.price ?? basePrice ?? Money.zero;
  Money? get displayCompareAtPrice => defaultVariant?.compareAtPrice;
  bool get hasGenuineDiscount =>
      displayCompareAtPrice != null && displayCompareAtPrice! > displayPrice;
  int get totalStock => variants.isEmpty
      ? 0
      : variants.fold<int>(0, (sum, v) => sum + v.stock);
  bool get isInStock =>
      variants.isEmpty ? true : variants.any((v) => v.isInStock);
  String? get primaryImageUrl => images.isNotEmpty ? images.first.url : null;
  bool get isSuspended => status == 'suspended';
  bool get isPubliclyAvailable =>
      status == 'published' &&
      (vendor?.status == null || vendor?.status == 'active');

  @override
  List<Object?> get props => [
        id,
        vendorId,
        categoryId,
        title,
        description,
        specifications,
        status,
        moderationReason,
        moderatedAt,
        basePrice,
        fastDelivery,
        freeShipping,
        avgRating,
        reviewCount,
        images,
        variants,
        vendor,
        categoryName,
        categorySlug,
      ];
}
