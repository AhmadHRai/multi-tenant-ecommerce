import 'package:fl_chart/fl_chart.dart';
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
import '../../../../core/widgets/detail_card.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/metric_card.dart';
import '../../../../core/widgets/section_header.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../merchant_shell/presentation/merchant_app_bar.dart';
import '../../domain/entities/erp_analytics_entities.dart';
import '../cubit/erp_overview_cubit.dart';

class ErpOverviewScreen extends StatelessWidget {
  const ErpOverviewScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ErpOverviewCubit>(
      create: (_) => sl<ErpOverviewCubit>(),
      child: const _ErpOverviewView(),
    );
  }
}

class _ErpOverviewView extends StatelessWidget {
  const _ErpOverviewView();

  @override
  Widget build(BuildContext context) {
    final active = context.watch<AuthBloc>().state.activeMembership;
    final canRead =
        active?.role.hasPermission(VendorPermissions.analyticsRead) ?? false;
    final vendorId = active?.vendorId;

    return BlocBuilder<ErpOverviewCubit, ErpOverviewState>(
      builder: (context, state) {
        if (canRead &&
            vendorId != null &&
            state.loadedVendorId != vendorId &&
            !state.isLoading) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (context.mounted) {
              context.read<ErpOverviewCubit>().load(vendorId);
            }
          });
        }

        final l10n = AppLocalizations.of(context);
        return Scaffold(
          appBar: MerchantAppBar(title: l10n.erpOverviewTitle),
          body: !canRead
              ? const EmptyState(
                  icon: Icons.lock_outline_rounded,
                  title: 'Analytics restricted',
                  subtitle:
                      'Your role does not include analytics:read permission.',
                )
              : Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
                      child: SizedBox(
                        width: double.infinity,
                        child: SegmentedButton<String>(
                          segments: const [
                            ButtonSegment(value: '7d', label: Text('7D')),
                            ButtonSegment(value: '30d', label: Text('30D')),
                            ButtonSegment(value: '90d', label: Text('90D')),
                            ButtonSegment(value: '1y', label: Text('1Y')),
                          ],
                          selected: {state.range},
                          onSelectionChanged: (s) {
                            if (vendorId != null) {
                              context
                                  .read<ErpOverviewCubit>()
                                  .load(vendorId, range: s.first);
                            }
                          },
                        ),
                      ),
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
    ErpOverviewState state,
    String? vendorId,
  ) {
    if (state.isLoading && state.overview == null) {
      return const SkeletonKpiDashboard();
    }
    if (state.failure != null && state.overview == null) {
      return ErrorView(
        message: presentFailure(context, state.failure!),
        onRetry: vendorId == null
            ? null
            : () => context.read<ErpOverviewCubit>().load(vendorId),
      );
    }
    final ov = state.overview;
    if (ov == null) {
      return const EmptyState(
        icon: Icons.bar_chart_rounded,
        title: 'No analytics data yet',
      );
    }

    final scheme = Theme.of(context).colorScheme;
    final semantic = context.semanticColors;

    return RefreshIndicator(
      onRefresh: () async {
        if (vendorId != null) {
          await context.read<ErpOverviewCubit>().load(vendorId);
        }
      },
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
        children: [
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.48,
            children: [
              MetricCard(
                label: 'Net Revenue',
                value: ov.netRevenue.format(),
                icon: Icons.payments_outlined,
                accentColor: scheme.secondary,
              ),
              MetricCard(
                label: 'Gross Profit',
                value: ov.grossProfit.format(),
                caption: '${ov.grossMarginPct.toStringAsFixed(1)}% margin',
                icon: Icons.trending_up_rounded,
                accentColor: semantic.success,
              ),
              MetricCard(
                label: 'GMV',
                value: ov.gmv.format(),
                icon: Icons.storefront_outlined,
                accentColor: scheme.primary,
              ),
              MetricCard(
                label: 'Orders',
                value: '${ov.orderCount}',
                caption: 'AOV ${ov.aov.format()}',
                icon: Icons.receipt_long_outlined,
                accentColor: semantic.info,
              ),
              MetricCard(
                label: 'Inventory Value',
                value: ov.inventoryValuation.format(),
                icon: Icons.warehouse_outlined,
                accentColor: scheme.primary,
              ),
              MetricCard(
                label: 'Low Stock SKUs',
                value: '${ov.lowStockCount}',
                icon: Icons.warning_amber_rounded,
                accentColor:
                    ov.lowStockCount > 0 ? semantic.warning : semantic.success,
                onTap: () => context.go(RouteNames.merchantInventory),
              ),
            ],
          ),
          if (state.series.isNotEmpty) ...[
            const SectionHeader(
              title: 'Revenue vs Gross Profit',
              padding: EdgeInsets.fromLTRB(0, 20, 0, 8),
            ),
            DetailCard(
              child: SizedBox(
                height: 190,
                child: _SalesLineChart(series: state.series),
              ),
            ),
          ],
          if (ov.ordersByStatus.isNotEmpty) ...[
            const SectionHeader(
              title: 'Orders by Status',
              padding: EdgeInsets.fromLTRB(0, 20, 0, 8),
            ),
            DetailCard(
              child: Wrap(
                spacing: 8,
                runSpacing: 8,
                children: ov.ordersByStatus.entries
                    .map(
                      (e) => Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          StatusBadge(status: e.key),
                          const SizedBox(width: 4),
                          Text(
                            '${e.value}',
                            style: AppTheme.monoStyle(
                              Theme.of(context).textTheme.labelMedium,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                    )
                    .toList(growable: false),
              ),
            ),
          ],
          if (state.topProducts.isNotEmpty) ...[
            const SectionHeader(
              title: 'Top Products',
              padding: EdgeInsets.fromLTRB(0, 20, 0, 8),
            ),
            Card(
              child: Column(
                children: [
                  for (var i = 0; i < state.topProducts.length; i++) ...[
                    if (i > 0) const Divider(height: 1),
                    ListTile(
                      title: Text(
                        state.topProducts[i].title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      subtitle: Text(
                        '${state.topProducts[i].unitsSold} units · Profit ${state.topProducts[i].grossProfit.format()}',
                      ),
                      trailing: Text(
                        state.topProducts[i].revenue.format(),
                        style: AppTheme.monoStyle(
                          Theme.of(context).textTheme.titleSmall,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
          if (state.reorderQueue.isNotEmpty) ...[
            SectionHeader(
              title: 'Reorder Queue',
              subtitle: 'Variants at or below reorder threshold',
              actionLabel: 'Purchase Orders',
              onAction: () => context.push(RouteNames.merchantPurchaseOrders),
              padding: const EdgeInsets.fromLTRB(0, 20, 0, 8),
            ),
            Card(
              child: Column(
                children: [
                  for (var i = 0; i < state.reorderQueue.length; i++) ...[
                    if (i > 0) const Divider(height: 1),
                    ListTile(
                      title: Text(
                        state.reorderQueue[i].productTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      subtitle: Text(
                        '${state.reorderQueue[i].sku} · ${state.reorderQueue[i].warehouseName}',
                      ),
                      trailing: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: semantic.warningContainer,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          '${state.reorderQueue[i].available} / ${state.reorderQueue[i].lowStockThreshold}',
                          style: AppTheme.monoStyle(
                            Theme.of(context).textTheme.labelSmall,
                            fontWeight: FontWeight.w700,
                          ).copyWith(color: semantic.onWarningContainer),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _SalesLineChart extends StatelessWidget {
  final List<SalesSeriesPoint> series;

  const _SalesLineChart({required this.series});

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final semantic = context.semanticColors;
    final revSpots = <FlSpot>[];
    final profitSpots = <FlSpot>[];
    for (var i = 0; i < series.length; i++) {
      revSpots.add(FlSpot(i.toDouble(), series[i].netRevenue.asDouble));
      profitSpots.add(FlSpot(i.toDouble(), series[i].grossProfit.asDouble));
    }

    return LineChart(
      LineChartData(
        gridData: FlGridData(
          show: true,
          drawVerticalLine: false,
          getDrawingHorizontalLine: (_) => FlLine(
            color: semantic.border,
            strokeWidth: 1,
          ),
        ),
        titlesData: const FlTitlesData(
          topTitles: AxisTitles(sideTitles: SideTitles(showTitles: false)),
          rightTitles: AxisTitles(sideTitles: SideTitles(showTitles: false)),
          bottomTitles: AxisTitles(sideTitles: SideTitles(showTitles: false)),
          leftTitles: AxisTitles(
            sideTitles: SideTitles(showTitles: true, reservedSize: 44),
          ),
        ),
        borderData: FlBorderData(show: false),
        lineBarsData: [
          LineChartBarData(
            spots: revSpots,
            isCurved: true,
            color: scheme.secondary,
            barWidth: 2.5,
            dotData: const FlDotData(show: false),
            belowBarData: BarAreaData(
              show: true,
              color: scheme.secondary.withValues(alpha: 0.1),
            ),
          ),
          LineChartBarData(
            spots: profitSpots,
            isCurved: true,
            color: semantic.success,
            barWidth: 2.5,
            dotData: const FlDotData(show: false),
          ),
        ],
      ),
    );
  }
}
