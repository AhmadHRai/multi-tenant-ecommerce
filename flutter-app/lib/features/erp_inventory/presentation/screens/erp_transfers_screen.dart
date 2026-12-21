import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../domain/entities/erp_inventory_entities.dart';
import '../cubit/erp_supply_chain_cubits.dart';

class ErpTransfersScreen extends StatelessWidget {
  const ErpTransfersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpTransfersCubit>(
      create: (_) {
        final cubit = sl<ErpTransfersCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpTransfersView(vendorId: vendorId),
    );
  }
}

class _ErpTransfersView extends StatelessWidget {
  final String? vendorId;

  const _ErpTransfersView({required this.vendorId});

  @override
  Widget build(BuildContext context) {
    final canWrite = context
            .watch<AuthBloc>()
            .state
            .activeMembership
            ?.role
            .hasPermission(VendorPermissions.transfersWrite) ??
        false;
    final semantic = context.semanticColors;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(AppLocalizations.of(context).erpTransfersTitle),
      ),
      body: BlocBuilder<ErpTransfersCubit, ErpListState<StockTransferItem>>(
        builder: (context, state) {
          if (state.isLoading) return const SkeletonListView();
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: vendorId == null
                  ? null
                  : () => context.read<ErpTransfersCubit>().load(vendorId!),
            );
          }
          if (state.items.isEmpty) {
            return const EmptyState(
              icon: Icons.swap_horiz_rounded,
              title: 'No stock transfers yet',
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context.read<ErpTransfersCubit>().load(vendorId!);
              }
            },
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: state.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final tr = state.items[i];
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
                                '${tr.fromWarehouseName} → ${tr.toWarehouseName}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            StatusBadge(status: tr.status),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          '${tr.itemCount} items',
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: semantic.mutedForeground,
                          ),
                        ),
                        if (canWrite && vendorId != null) ...[
                          const SizedBox(height: 10),
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              if (tr.status == 'draft')
                                FilledButton(
                                  onPressed: state.isMutating
                                      ? null
                                      : () async {
                                          final res = await context
                                              .read<ErpTransfersCubit>()
                                              .dispatch(vendorId!, tr.id);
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
                                  child: const Text('Dispatch'),
                                ),
                              if (tr.status == 'in_transit' ||
                                  tr.status == 'dispatched')
                                FilledButton(
                                  onPressed: state.isMutating
                                      ? null
                                      : () async {
                                          final res = await context
                                              .read<ErpTransfersCubit>()
                                              .complete(vendorId!, tr.id);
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
                                  child: const Text('Complete'),
                                ),
                              if (tr.status == 'draft' ||
                                  tr.status == 'in_transit')
                                OutlinedButton(
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: theme.colorScheme.error,
                                  ),
                                  onPressed: state.isMutating
                                      ? null
                                      : () async {
                                          final ok = await showConfirmDialog(
                                            context,
                                            title: 'Cancel Transfer',
                                            message:
                                                'Cancel this stock transfer?',
                                            destructive: true,
                                          );
                                          if (!ok || !context.mounted) return;
                                          final res = await context
                                              .read<ErpTransfersCubit>()
                                              .cancel(vendorId!, tr.id);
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
