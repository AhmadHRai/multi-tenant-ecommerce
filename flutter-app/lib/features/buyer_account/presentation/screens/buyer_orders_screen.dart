import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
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
import '../../../auth/presentation/bloc/auth_state.dart';
import '../cubit/buyer_orders_cubit.dart';

class BuyerOrdersScreen extends StatelessWidget {
  const BuyerOrdersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final authed = context.read<AuthBloc>().state.isAuthenticated;
    return BlocProvider<BuyerOrdersCubit>(
      create: (_) {
        final cubit = sl<BuyerOrdersCubit>();
        if (authed) cubit.load();
        return cubit;
      },
      child: const _BuyerOrdersView(),
    );
  }
}

class _BuyerOrdersView extends StatelessWidget {
  const _BuyerOrdersView();

  static const _filterOptions = <FilterOption<String?>>[
    FilterOption(value: null, label: 'All'),
    FilterOption(value: 'confirmed', label: 'Confirmed'),
    FilterOption(value: 'processing', label: 'Processing'),
    FilterOption(value: 'shipped', label: 'Shipped'),
    FilterOption(value: 'delivered', label: 'Delivered'),
    FilterOption(value: 'cancelled', label: 'Cancelled'),
  ];

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final authed = context.watch<AuthBloc>().state.isAuthenticated;

    return BlocListener<AuthBloc, AuthState>(
      listenWhen: (prev, curr) => prev.isAuthenticated != curr.isAuthenticated,
      listener: (context, authState) {
        final cubit = context.read<BuyerOrdersCubit>();
        if (authState.isAuthenticated) {
          cubit.load();
        } else {
          cubit.clear();
        }
      },
      child: Scaffold(
        appBar: AppBar(title: Text(l10n.navBuyerOrders)),
        body: !authed
            ? EmptyState(
                icon: Icons.receipt_long_outlined,
                title: 'Sign in to view your orders',
                subtitle: 'Track deliveries, invoices, and returns in one place.',
                actionLabel: l10n.commonSignIn,
                onAction: () => context.push(RouteNames.login),
              )
            : BlocBuilder<BuyerOrdersCubit, BuyerOrdersState>(
                builder: (context, state) {
                  return Column(
                    children: [
                      FilterChipBar<String?>(
                        options: _filterOptions,
                        selected: state.statusFilter,
                        onSelected: (status) =>
                            context.read<BuyerOrdersCubit>().load(status: status),
                      ),
                      Expanded(child: _buildBody(context, state)),
                    ],
                  );
                },
              ),
      ),
    );
  }

  Widget _buildBody(BuildContext context, BuyerOrdersState state) {
    if (state.isLoading) return const SkeletonListView();
    if (state.failure != null) {
      return ErrorView(
        message: presentFailure(context, state.failure!),
        onRetry: () => context.read<BuyerOrdersCubit>().refresh(),
      );
    }
    if (state.orders.isEmpty) {
      return EmptyState(
        icon: Icons.receipt_long_outlined,
        title: 'No orders found',
        subtitle: 'Orders you place will appear here with live tracking.',
        actionLabel: 'Browse products',
        onAction: () => context.go(RouteNames.buyerBrowse),
      );
    }

    final dateFmt = DateFormat.yMMMd();
    final semantic = context.semanticColors;
    final theme = Theme.of(context);

    return RefreshIndicator(
      onRefresh: () => context.read<BuyerOrdersCubit>().refresh(),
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
                await context.push(RouteNames.buyerOrderDetailPath(order.id));
                if (context.mounted) {
                  await context.read<BuyerOrdersCubit>().refresh();
                }
              },
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            order.vendorName ?? 'Order #$shortId',
                            style: theme.textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        const SizedBox(width: 8),
                        StatusBadge(status: order.status),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Text(
                          '#$shortId · ${dateFmt.format(order.createdAt)}',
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
