import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';
import '../cubit/addresses_cubit.dart';
import '../widgets/address_form_sheet.dart';

class AddressesScreen extends StatelessWidget {
  const AddressesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<AddressesCubit>(
      create: (_) => sl<AddressesCubit>()..load(),
      child: const _AddressesView(),
    );
  }
}

class _AddressesView extends StatelessWidget {
  const _AddressesView();

  Future<void> _setDefault(BuildContext context, AddressItem addr) async {
    final res = await context.read<AddressesCubit>().setDefault(addr.id);
    if (!context.mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) {},
    );
  }

  Future<void> _delete(BuildContext context, AddressItem addr) async {
    final l10n = AppLocalizations.of(context);
    final ok = await showConfirmDialog(
      context,
      title: 'Delete Address',
      message: 'Remove "${addr.fullName}"?',
      confirmLabel: l10n.commonDelete,
      destructive: true,
    );
    if (!ok || !context.mounted) return;
    final res = await context.read<AddressesCubit>().deleteAddress(addr.id);
    if (!context.mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) {},
    );
  }

  Future<void> _openCreateSheet(BuildContext context) {
    final cubit = context.read<AddressesCubit>();
    final l10n = AppLocalizations.of(context);
    return showAddressFormSheet(
      context,
      title: 'New Shipping Address',
      submitLabel: l10n.commonSave,
      onSubmit: cubit.createAddress,
    );
  }

  @override
  Widget build(BuildContext context) {
    final semantic = context.semanticColors;

    return Scaffold(
      appBar: AppBar(title: const Text('Saved Addresses')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openCreateSheet(context),
        icon: const Icon(Icons.add_location_alt_outlined),
        label: const Text('Add Address'),
      ),
      body: BlocBuilder<AddressesCubit, AddressesState>(
        builder: (context, state) {
          if (state.isLoading) {
            return const SkeletonListView(itemCount: 4, itemHeight: 112);
          }
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: () => context.read<AddressesCubit>().load(),
            );
          }
          if (state.addresses.isEmpty) {
            return EmptyState(
              icon: Icons.location_on_outlined,
              title: 'No saved addresses',
              subtitle: 'Add a shipping address for faster checkout.',
              actionLabel: 'Add Address',
              onAction: () => _openCreateSheet(context),
            );
          }

          return RefreshIndicator(
            onRefresh: () => context.read<AddressesCubit>().load(),
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 88),
              itemCount: state.addresses.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final addr = state.addresses[i];
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                '${addr.label} · ${addr.fullName}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            if (addr.isDefault)
                              const StatusBadge(
                                status: 'default',
                                showDot: false,
                              ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          addr.oneLine,
                          style: TextStyle(color: semantic.mutedForeground),
                        ),
                        if (addr.phone.isNotEmpty) ...[
                          const SizedBox(height: 2),
                          Text(
                            addr.phone,
                            style: TextStyle(
                              fontSize: 12,
                              color: semantic.mutedForeground,
                            ),
                          ),
                        ],
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            if (!addr.isDefault)
                              TextButton.icon(
                                onPressed: state.isMutating
                                    ? null
                                    : () => _setDefault(context, addr),
                                icon: const Icon(
                                  Icons.check_circle_outline_rounded,
                                  size: 18,
                                ),
                                label: const Text('Set Default'),
                              ),
                            const Spacer(),
                            TextButton.icon(
                              style: TextButton.styleFrom(
                                foregroundColor:
                                    Theme.of(context).colorScheme.error,
                              ),
                              onPressed: state.isMutating
                                  ? null
                                  : () => _delete(context, addr),
                              icon: const Icon(
                                Icons.delete_outline_rounded,
                                size: 18,
                              ),
                              label: const Text('Remove'),
                            ),
                          ],
                        ),
                      ],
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
