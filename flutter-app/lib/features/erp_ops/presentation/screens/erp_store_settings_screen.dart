import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/models/money.dart';
import '../../../../core/widgets/detail_card.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../cubit/erp_ops_cubits.dart';

class ErpStoreSettingsScreen extends StatelessWidget {
  const ErpStoreSettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final slug = context.read<AuthBloc>().state.activeMembership?.vendor.slug;
    return BlocProvider<ErpStoreSettingsCubit>(
      create: (_) {
        final cubit = sl<ErpStoreSettingsCubit>();
        if (slug != null) cubit.loadBySlug(slug);
        return cubit;
      },
      child: _ErpStoreSettingsView(slug: slug),
    );
  }
}

class _ErpStoreSettingsView extends StatefulWidget {
  final String? slug;

  const _ErpStoreSettingsView({required this.slug});

  @override
  State<_ErpStoreSettingsView> createState() => _ErpStoreSettingsViewState();
}

class _ErpStoreSettingsViewState extends State<_ErpStoreSettingsView> {
  final _nameCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _shippingCtrl = TextEditingController();
  bool _hydrated = false;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _descCtrl.dispose();
    _shippingCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final cubit = context.read<ErpStoreSettingsCubit>();
    if (cubit.state.profile == null) return;
    final vendorId =
        context.read<AuthBloc>().state.activeMembership?.vendorId;
    if (vendorId == null) return;
    final shippingText = _shippingCtrl.text.trim();
    final shipping = shippingText.isEmpty
        ? null
        : Money.tryParseNonNegative(shippingText);
    if (shippingText.isNotEmpty && shipping == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please enter a valid flat shipping fee')),
      );
      return;
    }
    final res = await cubit.save(vendorId, {
      'name': _nameCtrl.text.trim(),
      'description': _descCtrl.text.trim(),
      if (shipping != null) 'flatShippingFee': shipping.toDecimalString(),
    });
    if (!mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) {
        context.read<AuthBloc>().add(const AuthMembershipsRefreshed());
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Store settings saved')),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<ErpStoreSettingsCubit, ErpStoreSettingsState>(
      listener: (context, state) {
        if (!_hydrated && state.profile != null) {
          _hydrated = true;
          final p = state.profile!;
          _nameCtrl.text = p.name;
          _descCtrl.text = p.description ?? '';
          _shippingCtrl.text = p.flatShippingFee.toDecimalString();
        }
      },
      builder: (context, state) {
        return Scaffold(
          appBar: AppBar(
            title: Text(AppLocalizations.of(context).erpStoreSettingsTitle),
          ),
          body: state.isLoading
              ? const SkeletonListView(itemCount: 3, itemHeight: 110)
              : state.failure != null && state.profile == null
                  ? ErrorView(
                      message: presentFailure(context, state.failure!),
                      onRetry: widget.slug == null
                          ? null
                          : () => context
                              .read<ErpStoreSettingsCubit>()
                              .loadBySlug(widget.slug!),
                    )
                  : ListView(
                      padding: const EdgeInsets.all(16),
                      children: [
                        DetailCard(
                          title: 'Storefront Profile & Shipping',
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              TextField(
                                controller: _nameCtrl,
                                decoration: const InputDecoration(
                                  labelText: 'Store Name',
                                ),
                              ),
                              const SizedBox(height: 12),
                              TextField(
                                controller: _descCtrl,
                                maxLines: 3,
                                decoration: const InputDecoration(
                                  labelText: 'Description',
                                ),
                              ),
                              const SizedBox(height: 12),
                              TextField(
                                controller: _shippingCtrl,
                                keyboardType:
                                    const TextInputType.numberWithOptions(
                                  decimal: true,
                                ),
                                decoration: const InputDecoration(
                                  labelText: 'Flat Shipping Fee (\$)',
                                ),
                              ),
                              const SizedBox(height: 20),
                              FilledButton(
                                onPressed:
                                    (state.isSaving || state.profile == null)
                                        ? null
                                        : _save,
                                child: Text(
                                  state.isSaving
                                      ? 'Saving...'
                                      : 'Save Settings',
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
        );
      },
    );
  }
}
