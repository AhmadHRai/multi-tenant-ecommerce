import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/detail_card.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/section_header.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../app_config/presentation/cubit/app_config_cubit.dart';
import '../cubit/buyer_order_detail_cubit.dart';

class BuyerOrderDetailScreen extends StatelessWidget {
  final String orderId;

  const BuyerOrderDetailScreen({super.key, required this.orderId});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<BuyerOrderDetailCubit>(
      create: (_) => sl<BuyerOrderDetailCubit>(param1: orderId)..load(),
      child: const _BuyerOrderDetailView(),
    );
  }
}

class _BuyerOrderDetailView extends StatelessWidget {
  const _BuyerOrderDetailView();

  Future<void> _cancelOrder(BuildContext context) async {
    final confirmed = await showConfirmDialog(
      context,
      title: 'Cancel Order',
      message: 'Are you sure you want to cancel this order?',
      confirmLabel: 'Cancel Order',
      destructive: true,
    );
    if (!confirmed || !context.mounted) return;
    final res = await context.read<BuyerOrderDetailCubit>().cancelOrder();
    if (!context.mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) {},
    );
  }

  Future<void> _requestReturn(BuildContext context) async {
    final confirmed = await showConfirmDialog(
      context,
      title: 'Request Return',
      message: 'Submit a return request for this delivered order?',
      confirmLabel: 'Request Return',
    );
    if (!confirmed || !context.mounted) return;
    final res = await context.read<BuyerOrderDetailCubit>().requestReturn();
    if (!context.mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) {},
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final semantic = context.semanticColors;
    final allowCancelFlag = context
        .watch<AppConfigCubit>()
        .state
        .config
        .featureFlags
        .orderCancellation;

    return BlocBuilder<BuyerOrderDetailCubit, BuyerOrderDetailState>(
      builder: (context, state) {
        if (state.isLoading) {
          return Scaffold(
            appBar: AppBar(title: const Text('Order Detail')),
            body: const SkeletonListView(itemCount: 3, itemHeight: 120),
          );
        }
        if (state.failure != null || state.order == null) {
          return Scaffold(
            appBar: AppBar(title: const Text('Order Detail')),
            body: ErrorView(
              message: state.failure != null
                  ? presentFailure(context, state.failure!)
                  : 'Order not found',
              onRetry: () => context.read<BuyerOrderDetailCubit>().load(),
            ),
          );
        }

        final order = state.order!;
        final tracking = state.tracking;
        final dtFmt = DateFormat.yMMMd().add_jm();

        return Scaffold(
          appBar: AppBar(title: const Text('Order Detail')),
          body: RefreshIndicator(
            onRefresh: () => context.read<BuyerOrderDetailCubit>().load(),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
              children: [
                DetailCard(
                  title: order.vendorName ?? 'Order',
                  trailing: StatusBadge(status: order.status),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Placed ${dtFmt.format(order.createdAt)}',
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
                ),
                if (tracking != null && tracking.shipments.isNotEmpty) ...[
                  const SectionHeader(
                    title: 'Shipment Tracking',
                    padding: EdgeInsets.fromLTRB(0, 20, 0, 8),
                  ),
                  for (final ship in tracking.shipments) ...[
                    DetailCard(
                      title: ship.carrier,
                      trailing: Text(
                        ship.trackingNumber,
                        style: AppTheme.monoStyle(theme.textTheme.labelMedium),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          for (final ev in ship.events)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 10),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Padding(
                                    padding: const EdgeInsets.only(top: 5),
                                    child: Container(
                                      width: 8,
                                      height: 8,
                                      decoration: BoxDecoration(
                                        color: theme.colorScheme.primary,
                                        shape: BoxShape.circle,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          ev.title,
                                          style: const TextStyle(
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                        if ((ev.location ?? '').isNotEmpty)
                                          Text(
                                            ev.location!,
                                            style: theme.textTheme.bodySmall
                                                ?.copyWith(
                                              color: semantic.mutedForeground,
                                            ),
                                          ),
                                        Text(
                                          dtFmt.format(ev.occurredAt),
                                          style: theme.textTheme.labelSmall
                                              ?.copyWith(
                                            color: semantic.mutedForeground,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 10),
                  ],
                ],
                if (tracking != null && tracking.statusHistory.isNotEmpty) ...[
                  const SectionHeader(
                    title: 'Status History',
                    padding: EdgeInsets.fromLTRB(0, 16, 0, 8),
                  ),
                  Card(
                    child: Column(
                      children: [
                        for (var i = 0; i < tracking.statusHistory.length; i++)
                          Column(
                            children: [
                              if (i > 0) const Divider(height: 1),
                              ListTile(
                                dense: true,
                                leading: StatusBadge(
                                  status: tracking.statusHistory[i].status,
                                ),
                                title: Text(
                                  tracking.statusHistory[i].note ??
                                      tracking.statusHistory[i].status,
                                ),
                                subtitle: Text(
                                  dtFmt.format(
                                    tracking.statusHistory[i].createdAt,
                                  ),
                                ),
                              ),
                            ],
                          ),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 20),
                if (allowCancelFlag && order.canBuyerCancel)
                  OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: theme.colorScheme.error,
                    ),
                    onPressed:
                        state.isActing ? null : () => _cancelOrder(context),
                    icon: const Icon(Icons.cancel_outlined),
                    label: const Text('Cancel Order'),
                  ),
                if (order.canRequestReturn) ...[
                  const SizedBox(height: 8),
                  FilledButton.icon(
                    onPressed:
                        state.isActing ? null : () => _requestReturn(context),
                    icon: const Icon(Icons.assignment_return_outlined),
                    label: const Text('Request Return'),
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}
