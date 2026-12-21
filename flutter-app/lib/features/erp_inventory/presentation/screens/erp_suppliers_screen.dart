import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../domain/entities/erp_inventory_entities.dart';
import '../cubit/erp_supply_chain_cubits.dart';

class ErpSuppliersScreen extends StatelessWidget {
  const ErpSuppliersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpSuppliersCubit>(
      create: (_) {
        final cubit = sl<ErpSuppliersCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpSuppliersView(vendorId: vendorId),
    );
  }
}

class _ErpSuppliersView extends StatelessWidget {
  final String? vendorId;

  const _ErpSuppliersView({required this.vendorId});

  Future<void> _openCreateSheet(BuildContext context) async {
    final vId = vendorId;
    if (vId == null) return;
    final cubit = context.read<ErpSuppliersCubit>();
    final nameCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    try {
      await showAppBottomSheet<void>(
        context: context,
        title: 'New Supplier',
        builder: (ctx) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(labelText: 'Supplier Name'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: emailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Email (optional)'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: phoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Phone (optional)'),
            ),
            const SizedBox(height: 18),
            FilledButton(
              onPressed: () async {
                if (nameCtrl.text.trim().isEmpty) return;
                final res = await cubit.create(
                  vId,
                  name: nameCtrl.text,
                  email: emailCtrl.text,
                  phone: phoneCtrl.text,
                );
                if (!ctx.mounted) return;
                res.fold(
                  (f) => ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(presentFailure(ctx, f))),
                  ),
                  (_) => Navigator.of(ctx).pop(),
                );
              },
              child: const Text('Create Supplier'),
            ),
          ],
        ),
      );
    } finally {
      nameCtrl.dispose();
      emailCtrl.dispose();
      phoneCtrl.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    final canWrite = context
            .watch<AuthBloc>()
            .state
            .activeMembership
            ?.role
            .hasPermission(VendorPermissions.suppliersWrite) ??
        false;
    final semantic = context.semanticColors;

    return Scaffold(
      appBar: AppBar(
        title: Text(AppLocalizations.of(context).erpSuppliersTitle),
      ),
      floatingActionButton: canWrite
          ? FloatingActionButton.extended(
              onPressed: () => _openCreateSheet(context),
              icon: const Icon(Icons.add_rounded),
              label: const Text('Add Supplier'),
            )
          : null,
      body: BlocBuilder<ErpSuppliersCubit, ErpListState<SupplierItem>>(
        builder: (context, state) {
          if (state.isLoading) return const SkeletonListView();
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: vendorId == null
                  ? null
                  : () => context.read<ErpSuppliersCubit>().load(vendorId!),
            );
          }
          if (state.items.isEmpty) {
            return const EmptyState(
              icon: Icons.local_shipping_outlined,
              title: 'No suppliers yet',
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context.read<ErpSuppliersCubit>().load(vendorId!);
              }
            },
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 88),
              itemCount: state.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final s = state.items[i];
                final meta = [
                  if ((s.email ?? '').isNotEmpty) s.email!,
                  if ((s.phone ?? '').isNotEmpty) s.phone!,
                  if (s.leadTimeDays != null) '${s.leadTimeDays}d lead',
                ].join(' · ');
                return Card(
                  child: ListTile(
                    title: Text(
                      s.name,
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: Text(
                      meta.isEmpty ? 'No contact details' : meta,
                      style: TextStyle(color: semantic.mutedForeground),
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
