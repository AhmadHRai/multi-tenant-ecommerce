import 'package:equatable/equatable.dart';
import '../../../../core/models/money.dart';
import '../../../../core/parsing/json_reader.dart';

class OrderLineItem extends Equatable {
  final String id;
  final String productTitle;
  final String sku;
  final int quantity;
  final Money unitPrice;
  final Money unitCost;

  const OrderLineItem({
    required this.id,
    required this.productTitle,
    required this.sku,
    required this.quantity,
    required this.unitPrice,
    this.unitCost = Money.zero,
  });

  factory OrderLineItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'OrderLineItem');
    final variantMap = r.optMap('variant');
    final vr = variantMap != null
        ? JsonReader(variantMap, 'OrderLineItem.variant')
        : null;
    final productMap = vr?.optMap('product');
    final pr = productMap != null
        ? JsonReader(productMap, 'OrderLineItem.variant.product')
        : null;
    final title = pr?.optString('title') ?? r.optString('title') ?? 'Item';
    return OrderLineItem(
      id: r.reqString('id'),
      productTitle: title,
      sku: vr?.optString('sku') ?? r.optString('sku') ?? '',
      quantity: r.reqInt('quantity'),
      unitPrice: r.reqMoney('unitPriceAtPurchase', aliases: const ['unitPrice']),
      unitCost: r.optMoney('unitCostAtPurchase') ?? Money.zero,
    );
  }

  Money get lineTotal => unitPrice * quantity;

  @override
  List<Object?> get props => [id, productTitle, sku, quantity, unitPrice, unitCost];
}

class BuyerOrder extends Equatable {
  final String id;
  final String status;
  final String paymentStatus;
  final Money subtotal;
  final Money shippingFee;
  final Money discountAmount;
  final Money total;
  final String? vendorName;
  final String? vendorId;
  final String? buyerName;
  final String? buyerEmail;
  final Map<String, dynamic>? shippingAddressSnapshot;
  final List<OrderLineItem> items;
  final DateTime createdAt;

  const BuyerOrder({
    required this.id,
    required this.status,
    required this.paymentStatus,
    required this.subtotal,
    required this.shippingFee,
    required this.discountAmount,
    required this.total,
    this.vendorName,
    this.vendorId,
    this.buyerName,
    this.buyerEmail,
    this.shippingAddressSnapshot,
    this.items = const [],
    required this.createdAt,
  });

  factory BuyerOrder.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'BuyerOrder');
    final vendorMap = r.optMap('vendor');
    final userMap = r.optMap('user');
    return BuyerOrder(
      id: r.reqString('id'),
      status: r.reqString('status'),
      paymentStatus: r.reqString('paymentStatus'),
      subtotal: r.reqMoney('subtotal'),
      shippingFee: r.optMoney('shippingFee') ?? Money.zero,
      discountAmount: r.optMoney('discountAmount') ?? Money.zero,
      total: r.reqMoney('total'),
      vendorName: vendorMap != null
          ? JsonReader(vendorMap, 'BuyerOrder.vendor').optString('name')
          : null,
      vendorId: r.optString('vendorId'),
      buyerName: userMap != null
          ? JsonReader(userMap, 'BuyerOrder.user').optString('name')
          : null,
      buyerEmail: userMap != null
          ? JsonReader(userMap, 'BuyerOrder.user').optString('email')
          : null,
      shippingAddressSnapshot: r.optMap('shippingAddressSnapshot'),
      items: r.optList<OrderLineItem>('items', OrderLineItem.fromJson) ??
          const [],
      createdAt: r.reqDateTime('createdAt'),
    );
  }

  bool get canBuyerCancel => status == 'pending' || status == 'confirmed';
  bool get canRequestReturn => status == 'delivered';

  @override
  List<Object?> get props => [
        id,
        status,
        paymentStatus,
        subtotal,
        shippingFee,
        discountAmount,
        total,
        vendorName,
        vendorId,
        items,
        createdAt,
      ];
}

class CheckoutResult extends Equatable {
  final String checkoutSessionId;
  final List<BuyerOrder> orders;

  const CheckoutResult({
    required this.checkoutSessionId,
    required this.orders,
  });

  factory CheckoutResult.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'CheckoutResult');
    return CheckoutResult(
      checkoutSessionId: r.reqString('checkoutSessionId'),
      orders: r.reqList<BuyerOrder>('orders', BuyerOrder.fromJson),
    );
  }

  @override
  List<Object?> get props => [checkoutSessionId, orders];
}
