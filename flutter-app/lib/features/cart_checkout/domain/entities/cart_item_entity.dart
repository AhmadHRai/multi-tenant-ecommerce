import 'package:equatable/equatable.dart';
import '../../../../core/models/money.dart';
import '../../../../core/parsing/json_reader.dart';

class CartItemEntity extends Equatable {
  final String id;
  final String variantId;
  final String productId;
  final String productTitle;
  final String sku;
  final String? imageUrl;
  final String vendorId;
  final String vendorName;
  final String vendorSlug;
  final String vendorStatus;
  final Money vendorFlatShippingFee;
  final Money currentPrice;
  final Money priceAtAdd;
  final int quantity;
  final int availableStock;
  final bool trackInventory;
  final String productStatus;

  const CartItemEntity({
    required this.id,
    required this.variantId,
    required this.productId,
    required this.productTitle,
    required this.sku,
    this.imageUrl,
    required this.vendorId,
    required this.vendorName,
    required this.vendorSlug,
    required this.vendorStatus,
    required this.vendorFlatShippingFee,
    required this.currentPrice,
    required this.priceAtAdd,
    required this.quantity,
    required this.availableStock,
    required this.trackInventory,
    required this.productStatus,
  });

  factory CartItemEntity.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'CartItemEntity');
    final variantMap = r.reqMap('variant');
    final vr = JsonReader(variantMap, 'CartItemEntity.variant');
    final productMap = vr.reqMap('product');
    final pr = JsonReader(productMap, 'CartItemEntity.variant.product');
    final vendorMap = pr.optMap('vendor');
    final vendR =
        vendorMap != null ? JsonReader(vendorMap, 'CartItemEntity.vendor') : null;

    String? imageUrl;
    final varImgs = vr.optList<Map<String, dynamic>>(
      'images',
      (m) => m,
    );
    if (varImgs != null && varImgs.isNotEmpty) {
      imageUrl = JsonReader(varImgs.first, 'CartItemEntity.variant.images[0]')
          .optString('url');
    }
    if (imageUrl == null) {
      final prodImgs = pr.optList<Map<String, dynamic>>(
        'images',
        (m) => m,
      );
      if (prodImgs != null && prodImgs.isNotEmpty) {
        imageUrl = JsonReader(prodImgs.first, 'CartItemEntity.product.images[0]')
            .optString('url');
      }
    }

    int availableStock = vr.reqInt('stock');
    final levels = vr.optList<Map<String, dynamic>>(
      'inventoryLevels',
      (m) => m,
    );
    if (levels != null && levels.isNotEmpty) {
      var maxAvail = 0;
      for (final lvl in levels) {
        final lr = JsonReader(lvl, 'CartItemEntity.inventoryLevel');
        final onHand = lr.reqInt('onHand');
        final reserved = lr.reqInt('reserved');
        final avail = (onHand - reserved).clamp(0, 999999);
        if (avail > maxAvail) {
          maxAvail = avail;
        }
      }
      availableStock = maxAvail;
    }

    final currentPrice = vr.reqMoney('price');
    final vendorId =
        vendR?.optString('id') ?? pr.reqString('vendorId');

    return CartItemEntity(
      id: r.reqString('id'),
      variantId: r.optString('productVariantId') ?? vr.reqString('id'),
      productId: pr.reqString('id'),
      productTitle: pr.reqString('title'),
      sku: vr.reqString('sku'),
      imageUrl: imageUrl,
      vendorId: vendorId,
      vendorName: vendR?.reqString('name') ?? 'Store',
      vendorSlug: vendR?.optString('slug') ?? '',
      vendorStatus: vendR?.optString('status') ?? 'active',
      vendorFlatShippingFee: vendR?.optMoney('flatShippingFee') ?? Money.zero,
      currentPrice: currentPrice,
      priceAtAdd: r.optMoney('priceAtAdd') ?? currentPrice,
      quantity: r.reqInt('quantity'),
      availableStock: availableStock,
      trackInventory: vr.optBool('trackInventory') ?? true,
      productStatus: pr.optString('status') ?? 'published',
    );
  }

  Money get lineTotal => currentPrice * quantity;
  bool get hasPriceChanged => currentPrice != priceAtAdd;
  bool get isOutOfStock => trackInventory && availableStock < quantity;
  bool get isVendorUnavailable => vendorStatus != 'active';
  bool get isProductUnavailable => productStatus != 'published';

  @override
  List<Object?> get props => [
        id,
        variantId,
        productId,
        productTitle,
        sku,
        imageUrl,
        vendorId,
        vendorName,
        vendorSlug,
        vendorStatus,
        vendorFlatShippingFee,
        currentPrice,
        priceAtAdd,
        quantity,
        availableStock,
        trackInventory,
        productStatus,
      ];
}

class AppliedCoupon extends Equatable {
  final String vendorId;
  final String code;
  final String discountType;
  final Money discountValue;
  final Money computedDiscount;
  final Money? minSubtotal;

  const AppliedCoupon({
    required this.vendorId,
    required this.code,
    required this.discountType,
    required this.discountValue,
    required this.computedDiscount,
    this.minSubtotal,
  });

  @override
  List<Object?> get props => [
        vendorId,
        code,
        discountType,
        discountValue,
        computedDiscount,
        minSubtotal,
      ];
}

class VendorCartGroup extends Equatable {
  final String vendorId;
  final String vendorName;
  final String vendorSlug;
  final String vendorStatus;
  final Money shippingFee;
  final List<CartItemEntity> items;
  final AppliedCoupon? coupon;

  const VendorCartGroup({
    required this.vendorId,
    required this.vendorName,
    required this.vendorSlug,
    required this.vendorStatus,
    required this.shippingFee,
    required this.items,
    this.coupon,
  });

  Money get subtotal =>
      items.fold<Money>(Money.zero, (sum, item) => sum + item.lineTotal);

  Money get discount {
    final c = coupon;
    if (c == null) return Money.zero;
    if (c.discountType == 'percentage') {
      final pct = subtotal.percentage(c.discountValue.asDouble);
      return pct > subtotal ? subtotal : pct;
    }
    return c.computedDiscount > subtotal ? subtotal : c.computedDiscount;
  }

  Money get total => (subtotal - discount + shippingFee).clampMinZero();

  @override
  List<Object?> get props => [
        vendorId,
        vendorName,
        vendorSlug,
        vendorStatus,
        shippingFee,
        items,
        coupon,
      ];
}

class CartTotalsSummary extends Equatable {
  final Money subtotal;
  final Money shipping;
  final Money discount;
  final Money total;
  final int totalItemCount;
  final List<String> blockers;

  const CartTotalsSummary({
    required this.subtotal,
    required this.shipping,
    required this.discount,
    required this.total,
    required this.totalItemCount,
    required this.blockers,
  });

  bool get canCheckout => totalItemCount > 0 && blockers.isEmpty;

  @override
  List<Object?> get props => [
        subtotal,
        shipping,
        discount,
        total,
        totalItemCount,
        blockers,
      ];
}
