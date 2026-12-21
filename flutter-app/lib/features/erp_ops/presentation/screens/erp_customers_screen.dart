import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';
import '../../../erp_inventory/presentation/cubit/erp_supply_chain_cubits.dart';
import '../../domain/entities/erp_ops_entities.dart';
import '../cubit/erp_ops_cubits.dart';

class ErpCustomersScreen extends StatelessWidget {
  const ErpCustomersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpCustomersCubit>(
      create: (_) {
        final cubit = sl<ErpCustomersCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpCustomersView(vendorId: vendorId),
    );
  }
}

class _ErpCustomersView extends StatelessWidget {
  final String? vendorId;

  const _ErpCustomersView({required this.vendorId});

  Future<void> _showOrders(
    BuildContext context,
    CustomerCrmItem customer,
  ) async {
    final vId = vendorId;
    if (vId == null) return;
    final res = await context
        .read<ErpCustomersCubit>()
        .fetchCustomerOrders(vId, customer.userId);
    if (!context.mounted) return;
    List<BuyerOrder>? orders;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (list) => orders = list,
    );
    if (orders == null) return;
    final list = orders!;
    await showAppBottomSheet<void>(
      context: context,
      title: '${customer.name} — Orders (${list.length})',
      subtitle: customer.email,
      builder: (ctx) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final o in list)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(
                'Order #${o.id.length > 8 ? o.id.substring(0, 8) : o.id}',
                style: AppTheme.monoStyle(
                  Theme.of(ctx).textTheme.titleSmall,
                  fontWeight: FontWeight.w600,
                ),
              ),
              subtitle: Text(o.total.format()),
              trailing: StatusBadge(status: o.status),
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final semantic = context.semanticColors;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.of(context).erpCustomersTitle)),
      body: BlocBuilder<ErpCustomersCubit, ErpListState<CustomerCrmItem>>(
        builder: (context, state) {
          if (state.isLoading) return const SkeletonListView();
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: vendorId == null
                  ? null
                  : () => context.read<ErpCustomersCubit>().load(vendorId!),
            );
          }
          if (state.items.isEmpty) {
            return const EmptyState(
              icon: Icons.people_outline_rounded,
              title: 'No customers yet',
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context.read<ErpCustomersCubit>().load(vendorId!);
              }
            },
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: state.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final c = state.items[i];
                return Card(
                  child: ListTile(
                    title: Text(
                      c.name,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      '${c.email} · ${c.orderCount} orders',
                      style: TextStyle(color: semantic.mutedForeground),
                    ),
                    trailing: Text(
                      c.totalSpent.format(),
                      style: AppTheme.monoStyle(
                        theme.textTheme.titleSmall,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    onTap: () => _showOrders(context, c),
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }
}
