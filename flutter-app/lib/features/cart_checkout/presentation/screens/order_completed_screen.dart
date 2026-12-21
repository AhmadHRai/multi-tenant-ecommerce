import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../domain/entities/cart_entities.dart';

class OrderCompletedScreen extends StatelessWidget {
  final CheckoutResult? result;

  const OrderCompletedScreen({super.key, this.result});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final orders = result?.orders ?? const <BuyerOrder>[];

    return Scaffold(
      appBar: AppBar(title: const Text('Order Confirmed')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          const Icon(
            Icons.check_circle_rounded,
            size: 64,
            color: Color(0xFF059669),
          ),
          const SizedBox(height: 14),
          Text(
            'Thank you for your order!',
            textAlign: TextAlign.center,
            style: theme.textTheme.headlineSmall?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          if ((result?.checkoutSessionId ?? '').isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              'Session: ${result!.checkoutSessionId}',
              textAlign: TextAlign.center,
              style: theme.textTheme.bodySmall?.copyWith(
                color: theme.colorScheme.onSurfaceVariant,
              ),
            ),
          ],
          const SizedBox(height: 24),
          for (final order in orders)
            Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: ListTile(
                title: Text(
                  order.vendorName ??
                      'Order #${order.id.length > 8 ? order.id.substring(0, 8) : order.id}',
                ),
                subtitle: Text('Total: ${order.total.format()}'),
                trailing: StatusBadge(status: order.status),
                onTap: () =>
                    context.push(RouteNames.buyerOrderDetailPath(order.id)),
              ),
            ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: () => context.go(RouteNames.buyerOrders),
            child: const Text('View My Orders'),
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: () => context.go(RouteNames.buyerHome),
            child: const Text('Continue Shopping'),
          ),
        ],
      ),
    );
  }
}
