import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../merchant_shell/presentation/merchant_app_bar.dart';
import '../../domain/entities/erp_inventory_entities.dart';
import '../cubit/erp_inventory_cubit.dart';

class ErpInventoryScreen extends StatelessWidget {
  const ErpInventoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ErpInventoryCubit>(
      create: (_) => sl<ErpInventoryCubit>(),
      child: const _ErpInventoryView(),
    );
  }
}

class _ErpInventoryView extends StatelessWidget {
  const _ErpInventoryView();

  static const List<String> _validReasons = <String>[
    'correction',
    'cycle_count',
    'damaged',
    'lost',
    'found',
  ];

  Future<void> _openAdjustSheet(
    BuildContext context,
    String vendorId,
    StockLevelItem item,
  ) async {
    final cubit = context.read<ErpInventoryCubit>();
    bool isCycleCount = false;
    final qtyCtrl = TextEditingController(text: '1');
    final noteCtrl = TextEditingController();
    String reason = 'correction';

    try {
      await showAppBottomSheet<void>(
        context: context,
        title: 'Adjust Stock · ${item.sku}',
        subtitle:
            '${item.warehouseName} · On hand ${item.onHand} · Reserved ${item.reserved} · Available ${item.available}',
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setSheet) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SegmentedButton<bool>(
                segments: const [
                  ButtonSegment(value: false, label: Text('Delta (+/-)')),
                  ButtonSegment(value: true, label: Text('Cycle Count')),
                ],
                selected: {isCycleCount},
                onSelectionChanged: (s) => setSheet(() {
                  isCycleCount = s.first;
                  reason = isCycleCount ? 'cycle_count' : 'correction';
                  qtyCtrl.text = isCycleCount ? '${item.onHand}' : '1';
                }),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: qtyCtrl,
                keyboardType:
                    const TextInputType.numberWithOptions(signed: true),
                decoration: InputDecoration(
                  labelText:
                      isCycleCount ? 'New On-Hand Quantity' : 'Quantity Delta',
                ),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: reason,
                decoration: const InputDecoration(labelText: 'Reason'),
                items: _validReasons
                    .map(
                      (r) => DropdownMenuItem(
                        value: r,
                        child: Text(r.replaceAll('_', ' ')),
                      ),
                    )
                    .toList(growable: false),
                onChanged: (v) {
                  if (v != null) setSheet(() => reason = v);
                },
              ),
              const SizedBox(height: 10),
              TextField(
                controller: noteCtrl,
                decoration: const InputDecoration(labelText: 'Note (optional)'),
              ),
              const SizedBox(height: 18),
              FilledButton(
                onPressed: () async {
                  final parsed = int.tryParse(qtyCtrl.text.trim());
                  if (parsed == null) return;
                  final res = await cubit.adjustStock(
                    vendorId: vendorId,
                    variantId: item.variantId,
                    warehouseId: item.warehouseId,
                    delta: isCycleCount ? null : parsed,
                    cycleCountTarget: isCycleCount ? parsed : null,
                    reason: reason,
                    note: noteCtrl.text,
                  );
                  if (!ctx.mounted) return;
                  res.fold(
                    (f) => ScaffoldMessenger.of(ctx).showSnackBar(
                      SnackBar(content: Text(presentFailure(ctx, f))),
                    ),
                    (_) => Navigator.of(ctx).pop(),
                  );
                },
                child: const Text('Submit Adjustment'),
              ),
            ],
          ),
        ),
      );
    } finally {
      qtyCtrl.dispose();
      noteCtrl.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    final active = context.watch<AuthBloc>().state.activeMembership;
    final canRead =
        active?.role.hasPermission(VendorPermissions.inventoryRead) ?? false;
    final canWrite =
        active?.role.hasPermission(VendorPermissions.inventoryWrite) ?? false;
    final vendorId = active?.vendorId;
    final semantic = context.semanticColors;
    final theme = Theme.of(context);

    return BlocBuilder<ErpInventoryCubit, ErpInventoryState>(
      builder: (context, state) {
        if (canRead &&
            vendorId != null &&
            state.loadedVendorId != vendorId &&
            !state.isLoading) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (context.mounted) {
              context.read<ErpInventoryCubit>().loadInitial(vendorId);
            }
          });
        }

        final l10n = AppLocalizations.of(context);
        return Scaffold(
          appBar: MerchantAppBar(title: l10n.erpInventoryTitle),
          body: !canRead
              ? const EmptyState(
                  icon: Icons.lock_outline_rounded,
                  title: 'Inventory restricted',
                  subtitle:
                      'Your role does not include inventory:read permission.',
                )
              : Column(
                  children: [
                    // Supply chain quick nav
                    SizedBox(
                      height: 48,
                      child: ListView(
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 6,
                        ),
                        children: [
                          ActionChip(
                            avatar: const Icon(Icons.history_rounded, size: 16),
                            label: const Text('Ledger'),
                            onPressed: () =>
                                context.push(RouteNames.merchantMovements),
                          ),
                          const SizedBox(width: 8),
                          ActionChip(
                            avatar:
                                const Icon(Icons.warehouse_outlined, size: 16),
                            label: const Text('Warehouses'),
                            onPressed: () =>
                                context.push(RouteNames.merchantWarehouses),
                          ),
                          const SizedBox(width: 8),
                          ActionChip(
                            avatar: const Icon(
                              Icons.local_shipping_outlined,
                              size: 16,
                            ),
                            label: const Text('Suppliers'),
                            onPressed: () =>
                                context.push(RouteNames.merchantSuppliers),
                          ),
                          const SizedBox(width: 8),
                          ActionChip(
                            avatar: const Icon(
                              Icons.shopping_bag_outlined,
                              size: 16,
                            ),
                            label: const Text('Purchase Orders'),
                            onPressed: () => context
                                .push(RouteNames.merchantPurchaseOrders),
                          ),
                          const SizedBox(width: 8),
                          ActionChip(
                            avatar:
                                const Icon(Icons.swap_horiz_rounded, size: 16),
                            label: const Text('Transfers'),
                            onPressed: () =>
                                context.push(RouteNames.merchantTransfers),
                          ),
                        ],
                      ),
                    ),
                    // Filters
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
                      child: Row(
                        children: [
                          Expanded(
                            child: Builder(
                              builder: (context) {
                                final validWarehouseId = state.warehouses.any(
                                  (w) => w.id == state.selectedWarehouseId,
                                )
                                    ? state.selectedWarehouseId
                                    : null;
                                return DropdownButtonFormField<String?>(
                                  key: ValueKey(
                                    'warehouse-${state.loadedVendorId ?? 'none'}',
                                  ),
                                  initialValue: validWarehouseId,
                                  isExpanded: true,
                                  decoration: const InputDecoration(
                                    labelText: 'Warehouse',
                                    isDense: true,
                                  ),
                                  items: [
                                    const DropdownMenuItem<String?>(
                                      value: null,
                                      child: Text('All Warehouses'),
                                    ),
                                    ...state.warehouses.map(
                                      (w) => DropdownMenuItem<String?>(
                                        value: w.id,
                                        child: Text(w.name),
                                      ),
                                    ),
                                  ],
                                  onChanged: (v) {
                                    if (vendorId != null) {
                                      context.read<ErpInventoryCubit>().reload(
                                            vendorId,
                                            warehouseId: v,
                                            updateWarehouse: true,
                                          );
                                    }
                                  },
                                );
                              },
                            ),
                          ),
                          const SizedBox(width: 10),
                          FilterChip(
                            label: const Text('Low Stock'),
                            selected: state.lowStockOnly,
                            onSelected: (val) {
                              if (vendorId != null) {
                                context.read<ErpInventoryCubit>().reload(
                                      vendorId,
                                      lowStockOnly: val,
                                    );
                              }
                            },
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: state.isLoading
                          ? const SkeletonListView()
                          : state.failure != null
                              ? ErrorView(
                                  message:
                                      presentFailure(context, state.failure!),
                                  onRetry: vendorId == null
                                      ? null
                                      : () => context
                                          .read<ErpInventoryCubit>()
                                          .reload(vendorId),
                                )
                              : state.levels.isEmpty
                                  ? const EmptyState(
                                      icon: Icons.inventory_outlined,
                                      title: 'No stock levels found',
                                    )
                                  : RefreshIndicator(
                                      onRefresh: () async {
                                        if (vendorId != null) {
                                          await context
                                              .read<ErpInventoryCubit>()
                                              .reload(vendorId);
                                        }
                                      },
                                      child: ListView.separated(
                                        padding: const EdgeInsets.all(16),
                                        itemCount: state.levels.length,
                                        separatorBuilder: (_, _) =>
                                            const SizedBox(height: 10),
                                        itemBuilder: (_, i) {
                                          final item = state.levels[i];
                                          return Card(
                                            child: Padding(
                                              padding: const EdgeInsets.all(14),
                                              child: Row(
                                                children: [
                                                  Expanded(
                                                    child: Column(
                                                      crossAxisAlignment:
                                                          CrossAxisAlignment
                                                              .start,
                                                      children: [
                                                        Row(
                                                          children: [
                                                            Expanded(
                                                              child: Text(
                                                                item.productTitle,
                                                                maxLines: 1,
                                                                overflow:
                                                                    TextOverflow
                                                                        .ellipsis,
                                                                style: const TextStyle(
                                                                  fontWeight:
                                                                      FontWeight
                                                                          .w700,
                                                                ),
                                                              ),
                                                            ),
                                                            if (item.isLowStock)
                                                              const StatusBadge(
                                                                status:
                                                                    'low_stock',
                                                                showDot: true,
                                                              ),
                                                          ],
                                                        ),
                                                        const SizedBox(
                                                          height: 4,
                                                        ),
                                                        Text(
                                                          '${item.sku} · ${item.warehouseName}',
                                                          style: theme
                                                              .textTheme
                                                              .bodySmall
                                                              ?.copyWith(
                                                            color: semantic
                                                                .mutedForeground,
                                                          ),
                                                        ),
                                                        const SizedBox(
                                                          height: 6,
                                                        ),
                                                        Text(
                                                          'Avail ${item.available}  ·  On hand ${item.onHand}  ·  Res ${item.reserved}',
                                                          style:
                                                              AppTheme.monoStyle(
                                                            theme.textTheme
                                                                .labelMedium,
                                                            fontWeight:
                                                                FontWeight.w600,
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                  ),
                                                  if (canWrite &&
                                                      vendorId != null)
                                                    OutlinedButton(
                                                      onPressed: state.isMutating
                                                          ? null
                                                          : () =>
                                                              _openAdjustSheet(
                                                                context,
                                                                vendorId,
                                                                item,
                                                              ),
                                                      child:
                                                          const Text('Adjust'),
                                                    ),
                                                ],
                                              ),
                                            ),
                                          );
                                        },
                                      ),
                                    ),
                    ),
                  ],
                ),
        );
      },
    );
  }
}
