import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../domain/entities/erp_inventory_entities.dart';
import '../cubit/erp_supply_chain_cubits.dart';

class ErpWarehousesScreen extends StatelessWidget {
  const ErpWarehousesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpWarehousesCubit>(
      create: (_) {
        final cubit = sl<ErpWarehousesCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpWarehousesView(vendorId: vendorId),
    );
  }
}

class _ErpWarehousesView extends StatelessWidget {
  final String? vendorId;

  const _ErpWarehousesView({required this.vendorId});

  Future<void> _openCreateSheet(BuildContext context) async {
    final vId = vendorId;
    if (vId == null) return;
    final cubit = context.read<ErpWarehousesCubit>();
    final nameCtrl = TextEditingController();
    final codeCtrl = TextEditingController();
    try {
      await showAppBottomSheet<void>(
        context: context,
        title: 'New Warehouse',
        builder: (ctx) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(labelText: 'Warehouse Name'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: codeCtrl,
              decoration: const InputDecoration(labelText: 'Code (e.g. WH-02)'),
            ),
            const SizedBox(height: 18),
            FilledButton(
              onPressed: () async {
                if (nameCtrl.text.trim().isEmpty ||
                    codeCtrl.text.trim().isEmpty) {
                  return;
                }
                final res = await cubit.create(
                  vId,
                  name: nameCtrl.text,
                  code: codeCtrl.text,
                );
                if (!ctx.mounted) return;
                res.fold(
                  (f) => ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(presentFailure(ctx, f))),
                  ),
                  (_) => Navigator.of(ctx).pop(),
                );
              },
              child: const Text('Create Warehouse'),
            ),
          ],
        ),
      );
    } finally {
      nameCtrl.dispose();
      codeCtrl.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    final canWrite = context
            .watch<AuthBloc>()
            .state
            .activeMembership
            ?.role
            .hasPermission(VendorPermissions.warehousesWrite) ??
        false;

    return Scaffold(
      appBar: AppBar(
        title: Text(AppLocalizations.of(context).erpWarehousesTitle),
      ),
      floatingActionButton: canWrite
          ? FloatingActionButton.extended(
              onPressed: () => _openCreateSheet(context),
              icon: const Icon(Icons.add_rounded),
              label: const Text('Add Warehouse'),
            )
          : null,
      body: BlocBuilder<ErpWarehousesCubit, ErpListState<WarehouseItem>>(
        builder: (context, state) {
          if (state.isLoading) return const SkeletonListView();
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: vendorId == null
                  ? null
                  : () => context.read<ErpWarehousesCubit>().load(vendorId!),
            );
          }
          if (state.items.isEmpty) {
            return const EmptyState(
              icon: Icons.warehouse_outlined,
              title: 'No warehouses yet',
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context.read<ErpWarehousesCubit>().load(vendorId!);
              }
            },
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 88),
              itemCount: state.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final w = state.items[i];
                return Card(
                  child: ListTile(
                    title: Text(
                      w.name,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      w.code,
                      style: AppTheme.monoStyle(
                        Theme.of(context).textTheme.bodySmall,
                      ),
                    ),
                    trailing: w.isDefault
                        ? const StatusBadge(status: 'default', showDot: false)
                        : (canWrite && vendorId != null
                            ? TextButton(
                                onPressed: state.isMutating
                                    ? null
                                    : () => context
                                        .read<ErpWarehousesCubit>()
                                        .setDefault(vendorId!, w.id),
                                child: const Text('Set Default'),
                              )
                            : null),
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
