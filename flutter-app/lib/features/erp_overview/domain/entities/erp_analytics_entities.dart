import 'package:equatable/equatable.dart';
import '../../../../core/models/money.dart';
import '../../../../core/parsing/json_reader.dart';

class ErpAnalyticsOverview extends Equatable {
  final Money gmv;
  final Money netRevenue;
  final Money cogs;
  final Money grossProfit;
  final double grossMarginPct;
  final int orderCount;
  final Money aov;
  final int lowStockCount;
  final Money inventoryValuation;
  final Map<String, int> ordersByStatus;

  const ErpAnalyticsOverview({
    required this.gmv,
    required this.netRevenue,
    required this.cogs,
    required this.grossProfit,
    required this.grossMarginPct,
    required this.orderCount,
    required this.aov,
    required this.lowStockCount,
    required this.inventoryValuation,
    this.ordersByStatus = const {},
  });

  factory ErpAnalyticsOverview.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ErpAnalyticsOverview');
    final rawStatus = r.optMap('ordersByStatus');
    final statusMap = <String, int>{};
    if (rawStatus != null) {
      final sr = JsonReader(rawStatus, 'ErpAnalyticsOverview.ordersByStatus');
      for (final key in rawStatus.keys) {
        statusMap[key] = sr.reqInt(key);
      }
    }
    return ErpAnalyticsOverview(
      gmv: r.reqMoney('gmv'),
      netRevenue: r.reqMoney('netRevenue'),
      cogs: r.reqMoney('cogs'),
      grossProfit: r.reqMoney('grossProfit'),
      grossMarginPct: r.reqDouble('grossMarginPct'),
      orderCount: r.reqInt('orderCount'),
      aov: r.reqMoney('aov'),
      lowStockCount: r.reqInt('lowStockCount'),
      inventoryValuation: r.reqMoney('inventoryValuation'),
      ordersByStatus: statusMap,
    );
  }

  @override
  List<Object?> get props => [
        gmv,
        netRevenue,
        cogs,
        grossProfit,
        grossMarginPct,
        orderCount,
        aov,
        lowStockCount,
        inventoryValuation,
        ordersByStatus,
      ];
}

class SalesSeriesPoint extends Equatable {
  final String bucket;
  final Money netRevenue;
  final Money grossProfit;
  final int orderCount;

  const SalesSeriesPoint({
    required this.bucket,
    required this.netRevenue,
    required this.grossProfit,
    required this.orderCount,
  });

  factory SalesSeriesPoint.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'SalesSeriesPoint');
    return SalesSeriesPoint(
      bucket: r.reqString('bucket'),
      netRevenue: r.reqMoney('netRevenue'),
      grossProfit: r.reqMoney('grossProfit'),
      orderCount: r.reqInt('orderCount'),
    );
  }

  @override
  List<Object?> get props => [bucket, netRevenue, grossProfit, orderCount];
}

class TopProductMetric extends Equatable {
  final String productId;
  final String title;
  final int unitsSold;
  final Money revenue;
  final Money grossProfit;

  const TopProductMetric({
    required this.productId,
    required this.title,
    required this.unitsSold,
    required this.revenue,
    required this.grossProfit,
  });

  factory TopProductMetric.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'TopProductMetric');
    return TopProductMetric(
      productId: r.reqString('productId'),
      title: r.reqString('title'),
      unitsSold: r.reqInt('unitsSold'),
      revenue: r.reqMoney('revenue'),
      grossProfit: r.reqMoney('grossProfit'),
    );
  }

  @override
  List<Object?> get props => [productId, title, unitsSold, revenue, grossProfit];
}

class ReorderQueueItem extends Equatable {
  final String variantId;
  final String sku;
  final String productTitle;
  final String warehouseName;
  final int available;
  final int lowStockThreshold;

  const ReorderQueueItem({
    required this.variantId,
    required this.sku,
    required this.productTitle,
    required this.warehouseName,
    required this.available,
    required this.lowStockThreshold,
  });

  factory ReorderQueueItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'ReorderQueueItem');
    final variantMap = r.optMap('variant');
    final vr = variantMap != null
        ? JsonReader(variantMap, 'ReorderQueueItem.variant')
        : null;
    final productMap = vr?.optMap('product');
    final pr = productMap != null
        ? JsonReader(productMap, 'ReorderQueueItem.variant.product')
        : null;
    final warehouseMap = r.optMap('warehouse');
    final wr = warehouseMap != null
        ? JsonReader(warehouseMap, 'ReorderQueueItem.warehouse')
        : null;
    final availableOpt = r.optInt('available');
    final int available;
    if (availableOpt != null) {
      available = availableOpt;
    } else {
      final onHand = r.reqInt('onHand');
      final reserved = r.optInt('reserved') ?? 0;
      available = onHand - reserved;
    }
    return ReorderQueueItem(
      variantId: r.reqString('variantId'),
      sku: vr?.optString('sku') ?? r.optString('sku') ?? '',
      productTitle: pr?.optString('title') ?? r.optString('productTitle') ?? 'Variant',
      warehouseName: wr?.optString('name') ?? r.optString('warehouseName') ?? '',
      available: available,
      lowStockThreshold:
          r.optInt('reorderPoint', aliases: const ['lowStockThreshold']) ?? 0,
    );
  }

  @override
  List<Object?> get props => [
        variantId,
        sku,
        productTitle,
        warehouseName,
        available,
        lowStockThreshold,
      ];
}
