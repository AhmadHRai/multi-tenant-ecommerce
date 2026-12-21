import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../domain/entities/erp_inventory_entities.dart';
import '../cubit/erp_supply_chain_cubits.dart';

class ErpMovementsScreen extends StatelessWidget {
  const ErpMovementsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpMovementsCubit>(
      create: (_) {
        final cubit = sl<ErpMovementsCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpMovementsView(vendorId: vendorId),
    );
  }
}

class _ErpMovementsView extends StatelessWidget {
  final String? vendorId;

  const _ErpMovementsView({required this.vendorId});

  @override
  Widget build(BuildContext context) {
    final dtFmt = DateFormat.yMMMd().add_jm();
    final semantic = context.semanticColors;
    final theme = Theme.of(context);

    return Scaffold(
      appBar: AppBar(
        title: Text(AppLocalizations.of(context).erpMovementsTitle),
      ),
      body: BlocBuilder<ErpMovementsCubit, ErpListState<StockMovementItem>>(
        builder: (context, state) {
          if (state.isLoading) return const SkeletonListView();
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: vendorId == null
                  ? null
                  : () => context.read<ErpMovementsCubit>().load(vendorId!),
            );
          }
          if (state.items.isEmpty) {
            return const EmptyState(
              icon: Icons.history_rounded,
              title: 'No stock movements yet',
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context.read<ErpMovementsCubit>().load(vendorId!);
              }
            },
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: state.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 8),
              itemBuilder: (_, i) {
                final m = state.items[i];
                final isPositive = m.delta >= 0;
                return Card(
                  child: ListTile(
                    leading: Container(
                      width: 48,
                      height: 36,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: isPositive
                            ? semantic.successContainer
                            : theme.colorScheme.errorContainer,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        isPositive ? '+${m.delta}' : '${m.delta}',
                        style: AppTheme.monoStyle(
                          theme.textTheme.labelLarge,
                          fontWeight: FontWeight.w700,
                        ).copyWith(
                          color: isPositive
                              ? semantic.onSuccessContainer
                              : theme.colorScheme.onErrorContainer,
                        ),
                      ),
                    ),
                    title: Text(
                      '${m.sku} · ${m.reason.replaceAll('_', ' ')}',
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    subtitle: Text(
                      '${m.warehouseName} · ${dtFmt.format(m.createdAt)}'
                      '${(m.note ?? '').isNotEmpty ? '\n${m.note}' : ''}',
                    ),
                    isThreeLine: (m.note ?? '').isNotEmpty,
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
