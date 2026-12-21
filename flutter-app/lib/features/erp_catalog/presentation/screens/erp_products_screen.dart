import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/app_network_image.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/filter_chip_bar.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/price_display.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';
import '../../../merchant_shell/presentation/merchant_app_bar.dart';
import '../cubit/erp_products_cubit.dart';

class ErpProductsScreen extends StatelessWidget {
  const ErpProductsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ErpProductsCubit>(
      create: (_) => sl<ErpProductsCubit>(),
      child: const _ErpProductsView(),
    );
  }
}

class _ErpProductsView extends StatefulWidget {
  const _ErpProductsView();

  @override
  State<_ErpProductsView> createState() => _ErpProductsViewState();
}

class _ErpProductsViewState extends State<_ErpProductsView> {
  final _searchCtrl = TextEditingController();
  String _searchQuery = '';

  static const _filterOptions = <FilterOption<String?>>[
    FilterOption(value: null, label: 'All'),
    FilterOption(value: 'published', label: 'Published'),
    FilterOption(value: 'suspended', label: 'Suspended'),
    FilterOption(value: 'draft', label: 'Draft'),
    FilterOption(value: 'archived', label: 'Archived'),
  ];

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _deleteProduct(String vendorId, ProductItem product) async {
    final confirmed = await showConfirmDialog(
      context,
      title: 'Archive / Delete Product',
      message: 'Remove "${product.title}" from your active catalog?',
      confirmLabel: 'Delete',
      destructive: true,
    );
    if (!confirmed || !mounted) return;
    final res = await context
        .read<ErpProductsCubit>()
        .deleteProduct(vendorId, product.id);
    if (!mounted) return;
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
    final canRead =
        active?.role.hasPermission(VendorPermissions.catalogRead) ?? false;
    final canWrite =
        active?.role.hasPermission(VendorPermissions.catalogWrite) ?? false;
    final vendorId = active?.vendorId;
    final semantic = context.semanticColors;

    return BlocBuilder<ErpProductsCubit, ErpProductsState>(
      builder: (context, state) {
        if (canRead &&
            vendorId != null &&
            state.loadedVendorId != vendorId &&
            !state.isLoading) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) context.read<ErpProductsCubit>().load(vendorId);
          });
        }

        final q = _searchQuery.trim().toLowerCase();
        final visible = state.visibleProducts.where((p) {
          if (q.isEmpty) return true;
          return p.title.toLowerCase().contains(q) ||
              p.variants.any((v) => v.sku.toLowerCase().contains(q));
        }).toList(growable: false);

        final l10n = AppLocalizations.of(context);
        return Scaffold(
          appBar: MerchantAppBar(title: l10n.erpProductsTitle),
          floatingActionButton: canWrite && vendorId != null
              ? FloatingActionButton.extended(
                  onPressed: () async {
                    final saved = await context
                        .push<bool>(RouteNames.merchantProductCreate);
                    if (saved == true && context.mounted) {
                      await context.read<ErpProductsCubit>().load(vendorId);
                    }
                  },
                  icon: const Icon(Icons.add_rounded),
                  label: const Text('New Product'),
                )
              : null,
          body: !canRead
              ? const EmptyState(
                  icon: Icons.lock_outline_rounded,
                  title: 'Catalog restricted',
                  subtitle:
                      'Your role does not include catalog:read permission.',
                )
              : Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
                      child: TextField(
                        controller: _searchCtrl,
                        onChanged: (v) => setState(() => _searchQuery = v),
                        decoration: InputDecoration(
                          hintText: 'Search products or SKU...',
                          prefixIcon: const Icon(Icons.search_rounded),
                          suffixIcon: _searchQuery.isNotEmpty
                              ? IconButton(
                                  icon: const Icon(Icons.clear_rounded),
                                  onPressed: () {
                                    _searchCtrl.clear();
                                    setState(() => _searchQuery = '');
                                  },
                                )
                              : null,
                        ),
                      ),
                    ),
                    FilterChipBar<String?>(
                      options: _filterOptions,
                      selected: state.statusFilter,
                      onSelected: (s) =>
                          context.read<ErpProductsCubit>().setStatusFilter(s),
                    ),
                    if (state.selectedIds.isNotEmpty &&
                        canWrite &&
                        vendorId != null)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 8,
                        ),
                        color: Theme.of(context).colorScheme.primaryContainer,
                        child: Row(
                          children: [
                            Text(
                              '${state.selectedIds.length} selected',
                              style:
                                  const TextStyle(fontWeight: FontWeight.w700),
                            ),
                            const Spacer(),
                            TextButton(
                              onPressed: state.isMutating
                                  ? null
                                  : () => context
                                      .read<ErpProductsCubit>()
                                      .bulkUpdateStatus(vendorId, 'published'),
                              child: const Text('Publish'),
                            ),
                            TextButton(
                              onPressed: state.isMutating
                                  ? null
                                  : () => context
                                      .read<ErpProductsCubit>()
                                      .bulkUpdateStatus(vendorId, 'archived'),
                              child: const Text('Archive'),
                            ),
                            IconButton(
                              icon: const Icon(Icons.close_rounded, size: 18),
                              onPressed: () => context
                                  .read<ErpProductsCubit>()
                                  .clearSelection(),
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
                                          .read<ErpProductsCubit>()
                                          .load(vendorId),
                                )
                              : visible.isEmpty
                                  ? const EmptyState(
                                      icon: Icons.inventory_2_outlined,
                                      title: 'No products found',
                                    )
                                  : RefreshIndicator(
                                      onRefresh: () async {
                                        if (vendorId != null) {
                                          await context
                                              .read<ErpProductsCubit>()
                                              .load(vendorId);
                                        }
                                      },
                                      child: ListView.separated(
                                        padding: const EdgeInsets.fromLTRB(
                                          16,
                                          8,
                                          16,
                                          88,
                                        ),
                                        itemCount: visible.length,
                                        separatorBuilder: (_, _) =>
                                            const SizedBox(height: 10),
                                        itemBuilder: (_, i) {
                                          final p = visible[i];
                                          final selected =
                                              state.selectedIds.contains(p.id);
                                          return Card(
                                            clipBehavior: Clip.antiAlias,
                                            child: InkWell(
                                              onLongPress: (canWrite && !p.isSuspended)
                                                  ? () => context
                                                      .read<ErpProductsCubit>()
                                                      .toggleSelection(p.id)
                                                  : null,
                                              onTap: () async {
                                                if (state
                                                    .selectedIds.isNotEmpty) {
                                                  if (!p.isSuspended) {
                                                    context
                                                        .read<
                                                            ErpProductsCubit>()
                                                        .toggleSelection(p.id);
                                                  }
                                                  return;
                                                }
                                                if (!canWrite &&
                                                    p.isSuspended &&
                                                    (p.moderationReason ?? '')
                                                        .isNotEmpty) {
                                                  await showDialog<void>(
                                                    context: context,
                                                    builder: (dCtx) =>
                                                        AlertDialog(
                                                      title: Text(p.title),
                                                      content: Text(
                                                        p.moderationReason!,
                                                      ),
                                                      actions: [
                                                        TextButton(
                                                          onPressed: () =>
                                                              Navigator.pop(
                                                            dCtx,
                                                          ),
                                                          child: const Text(
                                                            'Close',
                                                          ),
                                                        ),
                                                      ],
                                                    ),
                                                  );
                                                  return;
                                                }
                                                if (!canWrite ||
                                                    vendorId == null) {
                                                  return;
                                                }
                                                final saved =
                                                    await context.push<bool>(
                                                  RouteNames
                                                      .merchantProductEditPath(
                                                    p.id,
                                                  ),
                                                  extra: p,
                                                );
                                                if (saved == true &&
                                                    context.mounted) {
                                                  await context
                                                      .read<ErpProductsCubit>()
                                                      .load(vendorId);
                                                }
                                              },
                                              child: Padding(
                                                padding:
                                                    const EdgeInsets.all(12),
                                                child: Row(
                                                  children: [
                                                    if (state.selectedIds
                                                        .isNotEmpty)
                                                      Checkbox(
                                                        value: selected,
                                                        onChanged: p.isSuspended
                                                            ? null
                                                            : (_) => context
                                                                .read<
                                                                    ErpProductsCubit>()
                                                                .toggleSelection(
                                                                  p.id,
                                                                ),
                                                      ),
                                                    ClipRRect(
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                        10,
                                                      ),
                                                      child: SizedBox(
                                                        width: 56,
                                                        height: 56,
                                                        child: p.primaryImageUrl !=
                                                                null
                                                            ? AppNetworkImage(
                                                                url: p
                                                                    .primaryImageUrl!,
                                                                fit: BoxFit
                                                                    .cover,
                                                                memCacheWidth:
                                                                    160,
                                                              )
                                                            : Container(
                                                                color: semantic
                                                                    .subtleSurface,
                                                                child: const Icon(
                                                                  Icons
                                                                      .image_outlined,
                                                                ),
                                                              ),
                                                      ),
                                                    ),
                                                    const SizedBox(width: 12),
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
                                                                  p.title,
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
                                                              const SizedBox(
                                                                width: 6,
                                                              ),
                                                              StatusBadge(
                                                                status:
                                                                    p.status,
                                                              ),
                                                            ],
                                                          ),
                                                          const SizedBox(
                                                            height: 4,
                                                          ),
                                                          Row(
                                                            children: [
                                                              PriceDisplay(
                                                                price:
                                                                    p.displayPrice,
                                                                compareAtPrice:
                                                                    p.displayCompareAtPrice,
                                                                showDiscountBadge:
                                                                    false,
                                                              ),
                                                              const SizedBox(
                                                                width: 8,
                                                              ),
                                                              Text(
                                                                '${p.variants.length} variants',
                                                                style: TextStyle(
                                                                  fontSize: 12,
                                                                  color: semantic
                                                                      .mutedForeground,
                                                                ),
                                                              ),
                                                            ],
                                                          ),
                                                          if (p.isSuspended &&
                                                              (p.moderationReason ??
                                                                      '')
                                                                  .isNotEmpty) ...[
                                                            const SizedBox(
                                                              height: 4,
                                                            ),
                                                            Text(
                                                              p.moderationReason!,
                                                              maxLines: 1,
                                                              overflow:
                                                                  TextOverflow
                                                                      .ellipsis,
                                                              style: TextStyle(
                                                                fontSize: 11.5,
                                                                color: Theme.of(
                                                                  context,
                                                                )
                                                                    .colorScheme
                                                                    .error,
                                                              ),
                                                            ),
                                                          ],
                                                        ],
                                                      ),
                                                    ),
                                                    if (canWrite &&
                                                        !p.isSuspended &&
                                                        vendorId != null &&
                                                        state.selectedIds
                                                            .isEmpty)
                                                      IconButton(
                                                        icon: Icon(
                                                          Icons
                                                              .delete_outline_rounded,
                                                          color:
                                                              Theme.of(context)
                                                                  .colorScheme
                                                                  .error,
                                                        ),
                                                        onPressed: () =>
                                                            _deleteProduct(
                                                          vendorId,
                                                          p,
                                                        ),
                                                      ),
                                                  ],
                                                ),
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
