import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../cubit/erp_order_detail_cubit.dart';
import '../widgets/erp_order_actions_section.dart';
import '../widgets/erp_order_shipments_section.dart';
import '../widgets/erp_order_summary_card.dart';

class ErpOrderDetailScreen extends StatelessWidget {
  final String orderId;

  const ErpOrderDetailScreen({super.key, required this.orderId});

  @override
  Widget build(BuildContext context) {
    final active = context.read<AuthBloc>().state.activeMembership;
    final canRead =
        active?.role.hasPermission(VendorPermissions.ordersRead) ?? false;
    final vendorId = active?.vendorId;

    return BlocProvider<ErpOrderDetailCubit>(
      create: (_) {
        final cubit = sl<ErpOrderDetailCubit>();
        if (canRead && vendorId != null) {
          cubit.load(vendorId, orderId);
        }
        return cubit;
      },
      child: _ErpOrderDetailView(orderId: orderId),
    );
  }
}

class _ErpOrderDetailView extends StatelessWidget {
  final String orderId;

  const _ErpOrderDetailView({required this.orderId});

  Future<void> _transition(
    BuildContext context,
    String vendorId,
    String nextStatus,
  ) async {
    final res = await context.read<ErpOrderDetailCubit>().updateStatus(
          vendorId: vendorId,
          orderId: orderId,
          status: nextStatus,
        );
    if (!context.mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) {},
    );
  }

  Future<void> _cancelOrder(BuildContext context, String vendorId) async {
    final confirmed = await showConfirmDialog(
      context,
      title: 'Cancel Order',
      message: 'Are you sure you want to cancel this order?',
      confirmLabel: 'Cancel Order',
      destructive: true,
    );
    if (!confirmed || !context.mounted) return;
    await _transition(context, vendorId, 'cancelled');
  }

  Future<void> _manageReturn(
    BuildContext context,
    String vendorId, {
    required bool approve,
    bool restock = true,
  }) async {
    final res = await context.read<ErpOrderDetailCubit>().manageReturn(
          vendorId: vendorId,
          orderId: orderId,
          approve: approve,
          restock: restock,
        );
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
    final active = context.watch<AuthBloc>().state.activeMembership;
    final vendorId = active?.vendorId;
    final canRead =
        active?.role.hasPermission(VendorPermissions.ordersRead) ?? false;
    final canFulfill =
        active?.role.hasPermission(VendorPermissions.ordersFulfill) ?? false;
    final canShip =
        active?.role.hasPermission(VendorPermissions.shipmentsWrite) ?? false;
    final canReturn =
        active?.role.hasPermission(VendorPermissions.returnsManage) ?? false;

    if (!canRead) {
      return Scaffold(
        appBar: AppBar(title: const Text('Order Detail')),
        body: const EmptyState(
          icon: Icons.lock_outline_rounded,
          title: 'Orders restricted',
          subtitle: 'Your role does not include orders:read permission.',
        ),
      );
    }

    return BlocBuilder<ErpOrderDetailCubit, ErpOrderDetailState>(
      builder: (context, state) {
        if (state.isLoading) {
          return Scaffold(
            appBar: AppBar(title: const Text('Order Detail')),
            body: const SkeletonListView(itemCount: 3, itemHeight: 120),
          );
        }
        if (state.failure != null || state.detail == null) {
          return Scaffold(
            appBar: AppBar(title: const Text('Order Detail')),
            body: ErrorView(
              message: state.failure != null
                  ? presentFailure(context, state.failure!)
                  : 'Order not found',
              onRetry: vendorId == null
                  ? null
                  : () =>
                      context.read<ErpOrderDetailCubit>().load(vendorId, orderId),
            ),
          );
        }

        final order = state.detail!.order;
        final shipments = state.detail!.shipments;
        final shortId =
            order.id.length > 8 ? order.id.substring(0, 8) : order.id;
        final dtFmt = DateFormat.yMMMd().add_jm();

        return Scaffold(
          appBar: AppBar(title: Text('Order #$shortId')),
          body: RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context
                    .read<ErpOrderDetailCubit>()
                    .load(vendorId, orderId);
              }
            },
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 32),
              children: [
                ErpOrderSummaryCard(
                  order: order,
                  shortId: shortId,
                  dateFormat: dtFmt,
                ),
                if (vendorId != null && (canFulfill || canShip || canReturn))
                  ErpOrderActionsSection(
                    order: order,
                    canFulfill: canFulfill,
                    canShip: canShip,
                    canReturn: canReturn,
                    isActing: state.isActing,
                    onTransition: (status) =>
                        _transition(context, vendorId, status),
                    onCreateShipment: () => showCreateShipmentSheet(
                      context: context,
                      vendorId: vendorId,
                      orderId: orderId,
                    ),
                    onManageReturn: ({required approve}) =>
                        _manageReturn(context, vendorId, approve: approve),
                    onCancelOrder: () => _cancelOrder(context, vendorId),
                  ),
                if (shipments.isNotEmpty)
                  ErpOrderShipmentsSection(
                    shipments: shipments,
                    dateFormat: dtFmt,
                    canAddEvent: canFulfill && vendorId != null,
                    onAddTrackingEvent: (ship) => showAddTrackingEventSheet(
                      context: context,
                      vendorId: vendorId!,
                      orderId: orderId,
                      shipment: ship,
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}
