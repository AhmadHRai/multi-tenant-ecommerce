import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/filter_chip_bar.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../merchant_shell/presentation/merchant_app_bar.dart';
import '../cubit/erp_orders_cubit.dart';

class ErpOrdersScreen extends StatelessWidget {
  const ErpOrdersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ErpOrdersCubit>(
      create: (_) => sl<ErpOrdersCubit>(),
      child: const _ErpOrdersView(),
    );
  }
}

class _ErpOrdersView extends StatelessWidget {
  const _ErpOrdersView();

  static const _filterOptions = <FilterOption<String?>>[
    FilterOption(value: null, label: 'All'),
    FilterOption(value: 'confirmed', label: 'Confirmed'),
    FilterOption(value: 'processing', label: 'Processing'),
    FilterOption(value: 'packed', label: 'Packed'),
    FilterOption(value: 'shipped', label: 'Shipped'),
    FilterOption(value: 'delivered', label: 'Delivered'),
    FilterOption(value: 'return_requested', label: 'Return Req'),
    FilterOption(value: 'cancelled', label: 'Cancelled'),
  ];

  @override
  Widget build(BuildContext context) {
    final active = context.watch<AuthBloc>().state.activeMembership;
    final canRead =
        active?.role.hasPermission(VendorPermissions.ordersRead) ?? false;
    final vendorId = active?.vendorId;

    return BlocBuilder<ErpOrdersCubit, ErpOrdersState>(
      builder: (context, state) {
        if (canRead &&
            vendorId != null &&
            state.loadedVendorId != vendorId &&
            !state.isLoading) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (context.mounted) {
              context.read<ErpOrdersCubit>().load(vendorId);
            }
          });
        }

        final l10n = AppLocalizations.of(context);
        return Scaffold(
          appBar: MerchantAppBar(title: l10n.erpOrdersTitle),
          body: !canRead
              ? const EmptyState(
                  icon: Icons.lock_outline_rounded,
                  title: 'Orders restricted',
                  subtitle:
                      'Your role does not include orders:read permission.',
                )
              : Column(
                  children: [
                    FilterChipBar<String?>(
                      options: _filterOptions,
                      selected: state.statusFilter,
                      onSelected: (status) {
                        if (vendorId != null) {
                          context.read<ErpOrdersCubit>().load(
                                vendorId,
                                status: status,
                                updateStatus: true,
                              );
                        }
                      },
                    ),
                    Expanded(
                      child: _buildBody(context, state, vendorId),
                    ),
                  ],
                ),
        );
      },
    );
  }

  Widget _buildBody(
    BuildContext context,
    ErpOrdersState state,
    String? vendorId,
  ) {
    if (state.isLoading) return const SkeletonListView();
    if (state.failure != null) {
      return ErrorView(
        message: presentFailure(context, state.failure!),
        onRetry: vendorId == null
            ? null
            : () => context.read<ErpOrdersCubit>().load(vendorId),
      );
    }
    if (state.orders.isEmpty) {
      return const EmptyState(
        icon: Icons.receipt_long_outlined,
        title: 'No orders found',
        subtitle: 'Customer orders matching this filter will appear here.',
      );
    }

    final dtFmt = DateFormat.yMMMd();
    final semantic = context.semanticColors;
    final theme = Theme.of(context);

    return RefreshIndicator(
      onRefresh: () async {
        if (vendorId != null) {
          await context.read<ErpOrdersCubit>().load(vendorId);
        }
      },
      child: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: state.orders.length,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (_, i) {
          final order = state.orders[i];
          final shortId =
              order.id.length > 8 ? order.id.substring(0, 8) : order.id;
          return Card(
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () async {
                await context.push(
                  RouteNames.merchantOrderDetailPath(order.id),
                );
                if (context.mounted && vendorId != null) {
                  await context.read<ErpOrdersCubit>().load(vendorId);
                }
              },
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(
                          '#$shortId',
                          style: AppTheme.monoStyle(
                            theme.textTheme.titleSmall,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const Spacer(),
                        StatusBadge(status: order.status),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Text(
                          '${dtFmt.format(order.createdAt)} · ${order.items.length} items',
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: semantic.mutedForeground,
                          ),
                        ),
                        const Spacer(),
                        Text(
                          order.total.format(),
                          style: AppTheme.monoStyle(
                            theme.textTheme.titleSmall,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
