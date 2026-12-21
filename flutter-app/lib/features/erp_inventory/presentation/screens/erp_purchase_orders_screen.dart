import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../domain/entities/erp_inventory_entities.dart';
import '../cubit/erp_supply_chain_cubits.dart';

class ErpPurchaseOrdersScreen extends StatelessWidget {
  const ErpPurchaseOrdersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpPurchaseOrdersCubit>(
      create: (_) {
        final cubit = sl<ErpPurchaseOrdersCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpPurchaseOrdersView(vendorId: vendorId),
    );
  }
}

class _ErpPurchaseOrdersView extends StatelessWidget {
  final String? vendorId;

  const _ErpPurchaseOrdersView({required this.vendorId});

  @override
  Widget build(BuildContext context) {
    final canWrite = context
            .watch<AuthBloc>()
            .state
            .activeMembership
            ?.role
            .hasPermission(VendorPermissions.purchaseOrdersWrite) ??
        false;
    final semantic = context.semanticColors;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(AppLocalizations.of(context).erpPurchaseOrdersTitle),
      ),
      body: BlocBuilder<ErpPurchaseOrdersCubit, ErpListState<PurchaseOrderItem>>(
        builder: (context, state) {
          if (state.isLoading) return const SkeletonListView();
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: vendorId == null
                  ? null
                  : () =>
                      context.read<ErpPurchaseOrdersCubit>().load(vendorId!),
            );
          }
          if (state.items.isEmpty) {
            return const EmptyState(
              icon: Icons.shopping_bag_outlined,
              title: 'No purchase orders yet',
            );
          }

          return RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context.read<ErpPurchaseOrdersCubit>().load(vendorId!);
              }
            },
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: state.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final po = state.items[i];
                final label = (po.poNumber ?? '').isNotEmpty
                    ? po.poNumber!
                    : 'PO #${po.id.length > 8 ? po.id.substring(0, 8) : po.id}';
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                label,
                                style: AppTheme.monoStyle(
                                  theme.textTheme.titleSmall,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            StatusBadge(status: po.status),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          '${po.supplierName} → ${po.warehouseName}',
                          style: theme.textTheme.bodyMedium,
                        ),
                        const SizedBox(height: 4),
                        Row(
                          children: [
                            Text(
                              '${po.itemCount} items',
                              style: theme.textTheme.bodySmall?.copyWith(
                                color: semantic.mutedForeground,
                              ),
                            ),
                            const Spacer(),
                            Text(
                              po.totalCost.format(),
                              style: AppTheme.monoStyle(
                                theme.textTheme.titleSmall,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                        if (canWrite && vendorId != null) ...[
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              if (po.status == 'draft')
                                FilledButton(
                                  onPressed: state.isMutating
                                      ? null
                                      : () async {
                                          final res = await context
                                              .read<ErpPurchaseOrdersCubit>()
                                              .markOrdered(vendorId!, po.id);
                                          if (!context.mounted) return;
                                          res.fold(
                                            (f) => ScaffoldMessenger.of(context)
                                                .showSnackBar(
                                              SnackBar(
                                                content: Text(
                                                  presentFailure(context, f),
                                                ),
                                              ),
                                            ),
                                            (_) {},
                                          );
                                        },
                                  child: const Text('Mark Ordered'),
                                ),
                              if (po.status == 'ordered' ||
                                  po.status == 'partial')
                                FilledButton(
                                  onPressed: state.isMutating
                                      ? null
                                      : () async {
                                          final res = await context
                                              .read<ErpPurchaseOrdersCubit>()
                                              .receiveGoods(vendorId!, po);
                                          if (!context.mounted) return;
                                          res.fold(
                                            (f) => ScaffoldMessenger.of(context)
                                                .showSnackBar(
                                              SnackBar(
                                                content: Text(
                                                  presentFailure(context, f),
                                                ),
                                              ),
                                            ),
                                            (_) {},
                                          );
                                        },
                                  child: const Text('Receive Goods'),
                                ),
                              if (po.status == 'draft' ||
                                  po.status == 'ordered')
                                OutlinedButton(
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: theme.colorScheme.error,
                                  ),
                                  onPressed: state.isMutating
                                      ? null
                                      : () async {
                                          final ok = await showConfirmDialog(
                                            context,
                                            title: 'Cancel Purchase Order',
                                            message:
                                                'Cancel $label? This cannot be undone.',
                                            destructive: true,
                                          );
                                          if (!ok || !context.mounted) return;
                                          final res = await context
                                              .read<ErpPurchaseOrdersCubit>()
                                              .cancel(vendorId!, po.id);
                                          if (!context.mounted) return;
                                          res.fold(
                                            (f) => ScaffoldMessenger.of(context)
                                                .showSnackBar(
                                              SnackBar(
                                                content: Text(
                                                  presentFailure(context, f),
                                                ),
                                              ),
                                            ),
                                            (_) {},
                                          );
                                        },
                                  child: const Text('Cancel'),
                                ),
                            ],
                          ),
                        ],
                      ],
                    ),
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
