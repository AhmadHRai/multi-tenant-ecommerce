import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../../core/widgets/detail_card.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../erp_inventory/presentation/cubit/erp_supply_chain_cubits.dart';
import '../../domain/entities/erp_ops_entities.dart';
import '../cubit/erp_ops_cubits.dart';

class ErpAuditLogScreen extends StatelessWidget {
  const ErpAuditLogScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpAuditLogCubit>(
      create: (_) {
        final cubit = sl<ErpAuditLogCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpAuditLogView(vendorId: vendorId),
    );
  }
}

class _ErpAuditLogView extends StatelessWidget {
  final String? vendorId;

  const _ErpAuditLogView({required this.vendorId});

  Future<void> _showDiff(BuildContext context, AuditLogEntry entry) async {
    final keys = <String>{
      ...?entry.before?.keys,
      ...?entry.after?.keys,
    }.toList(growable: false);
    await showAppBottomSheet<void>(
      context: context,
      title: entry.action,
      subtitle: '${entry.entityType} · by ${entry.actorName}',
      builder: (_) => keys.isEmpty
          ? const Text('No field changes recorded.')
          : Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final k in keys) ...[
                  DetailCard(
                    title: k,
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      children: [
                        KeyValueRow(
                          label: 'Before',
                          value: '${entry.before?[k] ?? '—'}',
                          monoValue: true,
                        ),
                        KeyValueRow(
                          label: 'After',
                          value: '${entry.after?[k] ?? '—'}',
                          monoValue: true,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                ],
              ],
            ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final dtFmt = DateFormat.yMMMd().add_jm();
    final semantic = context.semanticColors;

    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.of(context).erpAuditLogTitle)),
      body: BlocBuilder<ErpAuditLogCubit, ErpListState<AuditLogEntry>>(
        builder: (context, state) {
          if (state.isLoading) return const SkeletonListView();
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: vendorId == null
                  ? null
                  : () => context.read<ErpAuditLogCubit>().load(vendorId!),
            );
          }
          if (state.items.isEmpty) {
            return const EmptyState(
              icon: Icons.fact_check_outlined,
              title: 'No audit log entries yet',
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context.read<ErpAuditLogCubit>().load(vendorId!);
              }
            },
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: state.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 8),
              itemBuilder: (_, i) {
                final e = state.items[i];
                return Card(
                  child: ListTile(
                    title: Text(
                      e.action,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      '${e.entityType} · ${e.actorName} · ${dtFmt.format(e.createdAt)}',
                      style: TextStyle(color: semantic.mutedForeground),
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => _showDiff(context, e),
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
