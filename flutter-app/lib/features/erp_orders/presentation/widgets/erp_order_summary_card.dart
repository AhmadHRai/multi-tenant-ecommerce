import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/detail_card.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';

class ErpOrderSummaryCard extends StatelessWidget {
  final BuyerOrder order;
  final String shortId;
  final DateFormat dateFormat;

  const ErpOrderSummaryCard({
    super.key,
    required this.order,
    required this.shortId,
    required this.dateFormat,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final semantic = context.semanticColors;

    return DetailCard(
      title: 'Order #$shortId',
      trailing: StatusBadge(status: order.status),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Placed ${dateFormat.format(order.createdAt)}',
            style: theme.textTheme.bodySmall?.copyWith(
              color: semantic.mutedForeground,
            ),
          ),
          const Divider(height: 20),
          for (final item in order.items)
            KeyValueRow(
              label: '${item.quantity}× ${item.productTitle}',
              value: item.lineTotal.format(),
              monoValue: true,
            ),
          const Divider(height: 20),
          KeyValueRow(
            label: 'Subtotal',
            value: order.subtotal.format(),
            monoValue: true,
          ),
          KeyValueRow(
            label: 'Shipping',
            value: order.shippingFee.format(),
            monoValue: true,
          ),
          if (order.discountAmount.cents > 0)
            KeyValueRow(
              label: 'Discount',
              value: '-${order.discountAmount.format()}',
              monoValue: true,
              valueColor: semantic.success,
            ),
          const Divider(height: 16),
          KeyValueRow(
            label: 'Total',
            value: order.total.format(),
            monoValue: true,
            emphasize: true,
          ),
        ],
      ),
    );
  }
}
