import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/models/money.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../erp_inventory/presentation/cubit/erp_supply_chain_cubits.dart';
import '../../domain/entities/erp_ops_entities.dart';
import '../cubit/erp_ops_cubits.dart';

class ErpCouponsScreen extends StatelessWidget {
  const ErpCouponsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpCouponsCubit>(
      create: (_) {
        final cubit = sl<ErpCouponsCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpCouponsView(vendorId: vendorId),
    );
  }
}

class _ErpCouponsView extends StatelessWidget {
  final String? vendorId;

  const _ErpCouponsView({required this.vendorId});

  Future<void> _openCreateSheet(BuildContext context) async {
    final vId = vendorId;
    if (vId == null) return;
    final cubit = context.read<ErpCouponsCubit>();
    final codeCtrl = TextEditingController();
    final valueCtrl = TextEditingController(text: '10');
    String type = 'percentage';
    try {
      await showAppBottomSheet<void>(
        context: context,
        title: 'New Coupon',
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setSheet) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: codeCtrl,
                textCapitalization: TextCapitalization.characters,
                decoration:
                    const InputDecoration(labelText: 'Code (e.g. SAVE15)'),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: type,
                decoration: const InputDecoration(labelText: 'Discount Type'),
                items: const [
                  DropdownMenuItem(
                    value: 'percentage',
                    child: Text('Percentage (%)'),
                  ),
                  DropdownMenuItem(value: 'fixed', child: Text('Fixed (\$)')),
                ],
                onChanged: (v) {
                  if (v != null) setSheet(() => type = v);
                },
              ),
              const SizedBox(height: 10),
              TextField(
                controller: valueCtrl,
                keyboardType:
                    const TextInputType.numberWithOptions(decimal: true),
                decoration: const InputDecoration(labelText: 'Value'),
              ),
              const SizedBox(height: 18),
              FilledButton(
                onPressed: () async {
                  final val = Money.tryParseNonNegative(valueCtrl.text);
                  if (codeCtrl.text.trim().isEmpty || val == null) return;
                  final res = await cubit.create(vId, {
                    'code': codeCtrl.text.trim().toUpperCase(),
                    'type': type,
                    'value': val.toDecimalString(),
                    'isActive': true,
                  });
                  if (!ctx.mounted) return;
                  res.fold(
                    (f) => ScaffoldMessenger.of(ctx).showSnackBar(
                      SnackBar(content: Text(presentFailure(ctx, f))),
                    ),
                    (_) => Navigator.of(ctx).pop(),
                  );
                },
                child: const Text('Create Coupon'),
              ),
            ],
          ),
        ),
      );
    } finally {
      codeCtrl.dispose();
      valueCtrl.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    final canWrite = context
            .watch<AuthBloc>()
            .state
            .activeMembership
            ?.role
            .hasPermission(VendorPermissions.couponsWrite) ??
        false;

    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.of(context).erpCouponsTitle)),
      floatingActionButton: canWrite
          ? FloatingActionButton.extended(
              onPressed: () => _openCreateSheet(context),
              icon: const Icon(Icons.add_rounded),
              label: const Text('New Coupon'),
            )
          : null,
      body: BlocBuilder<ErpCouponsCubit, ErpListState<CouponItem>>(
        builder: (context, state) {
          if (state.isLoading) return const SkeletonListView();
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: vendorId == null
                  ? null
                  : () => context.read<ErpCouponsCubit>().load(vendorId!),
            );
          }
          if (state.items.isEmpty) {
            return const EmptyState(
              icon: Icons.confirmation_number_outlined,
              title: 'No coupons yet',
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              if (vendorId != null) {
                await context.read<ErpCouponsCubit>().load(vendorId!);
              }
            },
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 88),
              itemCount: state.items.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final c = state.items[i];
                final valueLabel = c.discountType == 'percentage'
                    ? '${c.value.asDouble.toStringAsFixed(0)}% OFF'
                    : '${c.value.format()} OFF';
                return Card(
                  child: ListTile(
                    title: Text(
                      c.code,
                      style: AppTheme.monoStyle(
                        Theme.of(context).textTheme.titleSmall,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    subtitle: Text(
                      '$valueLabel · Used ${c.usedCount}${c.maxUses != null ? '/${c.maxUses}' : ''}',
                    ),
                    trailing: canWrite && vendorId != null
                        ? Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Switch(
                                value: c.isActive,
                                onChanged: state.isMutating
                                    ? null
                                    : (val) => context
                                        .read<ErpCouponsCubit>()
                                        .toggle(vendorId!, c.id, val),
                              ),
                              IconButton(
                                icon: Icon(
                                  Icons.delete_outline_rounded,
                                  color: Theme.of(context).colorScheme.error,
                                ),
                                onPressed: state.isMutating
                                    ? null
                                    : () async {
                                        final ok = await showConfirmDialog(
                                          context,
                                          title: 'Delete Coupon',
                                          message: 'Delete "${c.code}"?',
                                          destructive: true,
                                        );
                                        if (ok && context.mounted) {
                                          await context
                                              .read<ErpCouponsCubit>()
                                              .delete(vendorId!, c.id);
                                        }
                                      },
                              ),
                            ],
                          )
                        : null,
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
