import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/utils/validators.dart';
import '../../../../core/widgets/detail_card.dart';
import '../../../../core/widgets/status_badge.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../cubit/account_security_cubit.dart';

class BecomeVendorScreen extends StatelessWidget {
  const BecomeVendorScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<AccountSecurityCubit>(
      create: (_) => sl<AccountSecurityCubit>(),
      child: const _BecomeVendorView(),
    );
  }
}

class _BecomeVendorView extends StatefulWidget {
  const _BecomeVendorView();

  @override
  State<_BecomeVendorView> createState() => _BecomeVendorViewState();
}

class _BecomeVendorViewState extends State<_BecomeVendorView> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _slugCtrl = TextEditingController();
  final _descCtrl = TextEditingController();

  static const _reservedSlugs = {
    'admin',
    'dashboard',
    'account',
    'api',
    'auth',
    'static',
    'www',
    'mail',
    'cart',
    'checkout',
    'login',
    'register',
    'products',
    'category',
    'store',
    'buyer',
    'merchant',
  };

  @override
  void dispose() {
    _nameCtrl.dispose();
    _slugCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final res = await context.read<AccountSecurityCubit>().applyAsVendor(
          name: _nameCtrl.text,
          slug: _slugCtrl.text,
          description: _descCtrl.text,
        );
    if (!mounted) return;
    res.fold(
      (f) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, f))),
      ),
      (_) {
        context.read<AuthBloc>().add(const AuthMembershipsRefreshed());
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Application submitted! Pending admin approval.'),
          ),
        );
        context.pop();
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final authState = context.watch<AuthBloc>().state;
    final submitting =
        context.watch<AccountSecurityCubit>().state.isSubmitting;

    if (authState.hasAnyVendorMembership) {
      final membership = authState.activeMembership;
      final theme = Theme.of(context);
      return Scaffold(
        appBar: AppBar(title: Text(l10n.merchantApplyNow)),
        body: Padding(
          padding: const EdgeInsets.all(20),
          child: DetailCard(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Icon(
                  Icons.storefront_rounded,
                  size: 48,
                  color: theme.colorScheme.primary,
                ),
                const SizedBox(height: 12),
                Text(
                  membership?.vendor.name ?? 'Your Store',
                  textAlign: TextAlign.center,
                  style: theme.textTheme.titleLarge?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
                Center(
                  child: StatusBadge(
                    status: membership?.vendor.status ?? 'pending',
                  ),
                ),
                const SizedBox(height: 16),
                const Text(
                  'You already have a store membership associated with this account.',
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 18),
                FilledButton(
                  onPressed: () => context.pop(),
                  child: const Text('Back to Account'),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(title: Text(l10n.merchantApplyNow)),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          DetailCard(
            title: 'Store Application',
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  TextFormField(
                    controller: _nameCtrl,
                    decoration: const InputDecoration(labelText: 'Store Name'),
                    validator: (v) {
                      final req = Validators.requiredField(v, 'Store name');
                      if (req != null) return req;
                      final trimmed = v!.trim();
                      if (trimmed.length < 3 || trimmed.length > 100) {
                        return 'Store name must be 3–100 characters';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _slugCtrl,
                    decoration: const InputDecoration(
                      labelText: 'Store Slug',
                      hintText: 'e.g. nordic-atelier',
                    ),
                    validator: (v) {
                      final raw = v?.trim().toLowerCase() ?? '';
                      if (!RegExp(r'^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$')
                          .hasMatch(raw)) {
                        return 'Use 3–50 lowercase letters, numbers, and hyphens';
                      }
                      if (_reservedSlugs.contains(raw)) {
                        return 'This store slug is reserved';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _descCtrl,
                    maxLines: 3,
                    decoration: const InputDecoration(
                      labelText: 'Store Description',
                    ),
                  ),
                  const SizedBox(height: 22),
                  FilledButton(
                    onPressed: submitting ? null : _submit,
                    child: submitting
                        ? const SizedBox(
                            height: 18,
                            width: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Text('Submit Application'),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
