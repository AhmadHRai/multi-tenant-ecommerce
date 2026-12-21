import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/section_header.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../cubit/account_security_cubit.dart';

class SecuritySessionsScreen extends StatelessWidget {
  const SecuritySessionsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<AccountSecurityCubit>(
      create: (_) => sl<AccountSecurityCubit>()..loadSessions(),
      child: const _SecuritySessionsView(),
    );
  }
}

class _SecuritySessionsView extends StatelessWidget {
  const _SecuritySessionsView();

  Future<void> _openChangePasswordSheet(BuildContext context) async {
    final cubit = context.read<AccountSecurityCubit>();
    final l10n = AppLocalizations.of(context);
    final curCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    try {
      await showAppBottomSheet<void>(
        context: context,
        title: 'Change Password',
        subtitle: 'Other devices may be asked to sign in again.',
        builder: (ctx) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: curCtrl,
              obscureText: true,
              decoration:
                  const InputDecoration(labelText: 'Current Password'),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: newCtrl,
              obscureText: true,
              decoration:
                  InputDecoration(labelText: l10n.authNewPasswordLabel),
            ),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: () async {
                final res = await cubit.changePassword(
                  currentPassword: curCtrl.text,
                  newPassword: newCtrl.text,
                );
                if (!ctx.mounted) return;
                res.fold(
                  (f) => ScaffoldMessenger.of(ctx).showSnackBar(
                    SnackBar(content: Text(presentFailure(ctx, f))),
                  ),
                  (_) {
                    Navigator.of(ctx).pop();
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('Password changed')),
                      );
                    }
                  },
                );
              },
              child: Text(l10n.authResetPasswordAction),
            ),
          ],
        ),
      );
    } finally {
      curCtrl.dispose();
      newCtrl.dispose();
    }
  }

  Future<void> _openDeleteAccountSheet(BuildContext context) async {
    final cubit = context.read<AccountSecurityCubit>();
    final l10n = AppLocalizations.of(context);
    final pwdCtrl = TextEditingController();
    try {
      final password = await showAppBottomSheet<String>(
        context: context,
        title: 'Delete Account',
        subtitle:
            'This permanently anonymizes your account and signs you out. Enter your password to confirm.',
        builder: (ctx) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: pwdCtrl,
              obscureText: true,
              decoration: InputDecoration(labelText: l10n.authPasswordLabel),
            ),
            const SizedBox(height: 18),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: Theme.of(ctx).colorScheme.error,
                foregroundColor: Theme.of(ctx).colorScheme.onError,
              ),
              onPressed: () => Navigator.of(ctx).pop(pwdCtrl.text),
              child: const Text('Delete Forever'),
            ),
          ],
        ),
      );
      if (password == null || !context.mounted) return;
      final res = await cubit.deleteAccount(password: password);
      if (!context.mounted) return;
      res.fold(
        (f) => ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(presentFailure(context, f))),
        ),
        (_) {
          context.read<AuthBloc>().add(const AuthSessionExpired());
          context.go(RouteNames.buyerHome);
        },
      );
    } finally {
      pwdCtrl.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final semantic = context.semanticColors;
    final dtFmt = DateFormat.yMMMd().add_jm();

    return Scaffold(
      appBar: AppBar(title: const Text('Security & Sessions')),
      body: BlocBuilder<AccountSecurityCubit, AccountSecurityState>(
        builder: (context, state) {
          return RefreshIndicator(
            onRefresh: () =>
                context.read<AccountSecurityCubit>().loadSessions(),
            child: ListView(
              padding: const EdgeInsets.only(bottom: 32),
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  child: Card(
                    child: Column(
                      children: [
                        ListTile(
                          leading: const Icon(Icons.password_rounded),
                          title: const Text('Change Password'),
                          trailing: const Icon(Icons.chevron_right_rounded),
                          onTap: () => _openChangePasswordSheet(context),
                        ),
                        const Divider(height: 1),
                        ListTile(
                          leading: const Icon(Icons.logout_rounded),
                          title: const Text('Sign out all devices'),
                          onTap: () async {
                            final ok = await showConfirmDialog(
                              context,
                              title: 'Sign out everywhere?',
                              message: 'All active sessions will be revoked.',
                              destructive: true,
                            );
                            if (ok && context.mounted) {
                              context.read<AuthBloc>().add(
                                    const AuthLogoutRequested(revokeAll: true),
                                  );
                              context.go(RouteNames.buyerHome);
                            }
                          },
                        ),
                      ],
                    ),
                  ),
                ),
                SectionHeader(
                  title: 'Active Sessions (${state.sessions.length})',
                  subtitle: 'Devices currently signed in to your account',
                ),
                if (state.isLoadingSessions)
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 16),
                    child: ShimmerBox(height: 76),
                  )
                else if (state.sessionsFailure != null)
                  ErrorView(
                    message: presentFailure(context, state.sessionsFailure!),
                    onRetry: () =>
                        context.read<AccountSecurityCubit>().loadSessions(),
                  )
                else if (state.sessions.isEmpty)
                  const EmptyState(
                    icon: Icons.devices_other_rounded,
                    title: 'No active sessions',
                  )
                else
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Column(
                      children: [
                        for (final s in state.sessions) ...[
                          Card(
                            child: ListTile(
                              leading: Container(
                                width: 40,
                                height: 40,
                                decoration: BoxDecoration(
                                  color: semantic.subtleSurface,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Icon(Icons.smartphone_rounded),
                              ),
                              title: Text(
                                s.deviceName ?? s.platform ?? 'Session',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              subtitle: Text(
                                '${s.platform ?? 'unknown'} · v${s.appVersion ?? '-'}'
                                '${(s.ipAddress ?? '').isNotEmpty ? ' · ${s.ipAddress}' : ''}\n'
                                '${dtFmt.format(s.createdAt)}',
                              ),
                              isThreeLine: true,
                            ),
                          ),
                          const SizedBox(height: 8),
                        ],
                      ],
                    ),
                  ),
                const SizedBox(height: 20),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: scheme.error,
                      side: BorderSide(
                        color: scheme.error.withValues(alpha: 0.4),
                      ),
                    ),
                    onPressed: () => _openDeleteAccountSheet(context),
                    icon: const Icon(Icons.delete_forever_outlined),
                    label: const Text('Delete Account'),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
