import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../../core/widgets/section_header.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../cubit/erp_ops_cubits.dart';

class ErpTeamScreen extends StatelessWidget {
  const ErpTeamScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final vendorId = context.read<AuthBloc>().state.activeMembership?.vendorId;
    return BlocProvider<ErpTeamCubit>(
      create: (_) {
        final cubit = sl<ErpTeamCubit>();
        if (vendorId != null) cubit.load(vendorId);
        return cubit;
      },
      child: _ErpTeamView(vendorId: vendorId),
    );
  }
}

class _ErpTeamView extends StatelessWidget {
  final String? vendorId;

  const _ErpTeamView({required this.vendorId});

  Future<void> _openInviteSheet(BuildContext context, ErpTeamState state) async {
    final vId = vendorId;
    if (vId == null || state.roles.isEmpty) return;
    final cubit = context.read<ErpTeamCubit>();
    final emailCtrl = TextEditingController();
    String selectedRoleId = state.roles.first.id;
    try {
      await showAppBottomSheet<void>(
        context: context,
        title: 'Invite Team Member',
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setSheet) => Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: emailCtrl,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Member Email'),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: selectedRoleId,
                decoration: const InputDecoration(labelText: 'Role'),
                items: state.roles
                    .map(
                      (r) => DropdownMenuItem(value: r.id, child: Text(r.name)),
                    )
                    .toList(growable: false),
                onChanged: (v) {
                  if (v != null) setSheet(() => selectedRoleId = v);
                },
              ),
              const SizedBox(height: 18),
              FilledButton(
                onPressed: () async {
                  if (emailCtrl.text.trim().isEmpty) return;
                  final res = await cubit.invite(
                    vendorId: vId,
                    email: emailCtrl.text,
                    roleId: selectedRoleId,
                  );
                  if (!ctx.mounted) return;
                  res.fold(
                    (f) => ScaffoldMessenger.of(ctx).showSnackBar(
                      SnackBar(content: Text(presentFailure(ctx, f))),
                    ),
                    (_) => Navigator.of(ctx).pop(),
                  );
                },
                child: const Text('Send Invite'),
              ),
            ],
          ),
        ),
      );
    } finally {
      emailCtrl.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    final canManage = context
            .watch<AuthBloc>()
            .state
            .activeMembership
            ?.role
            .hasPermission(VendorPermissions.teamManage) ??
        false;

    return BlocBuilder<ErpTeamCubit, ErpTeamState>(
      builder: (context, state) {
        return Scaffold(
          appBar: AppBar(title: Text(AppLocalizations.of(context).erpTeamTitle)),
          floatingActionButton: canManage && state.roles.isNotEmpty
              ? FloatingActionButton.extended(
                  onPressed: () => _openInviteSheet(context, state),
                  icon: const Icon(Icons.person_add_alt_1_rounded),
                  label: const Text('Invite'),
                )
              : null,
          body: state.isLoading
              ? const SkeletonListView()
              : state.failure != null
                  ? ErrorView(
                      message: presentFailure(context, state.failure!),
                      onRetry: vendorId == null
                          ? null
                          : () => context.read<ErpTeamCubit>().load(vendorId!),
                    )
                  : state.members.isEmpty
                      ? const EmptyState(
                          icon: Icons.groups_outlined,
                          title: 'No team members',
                        )
                      : RefreshIndicator(
                          onRefresh: () async {
                            if (vendorId != null) {
                              await context
                                  .read<ErpTeamCubit>()
                                  .load(vendorId!);
                            }
                          },
                          child: ListView(
                            padding: const EdgeInsets.fromLTRB(16, 8, 16, 88),
                            children: [
                              SectionHeader(
                                title: 'Members (${state.members.length})',
                                padding: const EdgeInsets.fromLTRB(0, 8, 0, 8),
                              ),
                              for (final m in state.members) ...[
                                Card(
                                  child: ListTile(
                                    title: Text(
                                      m.userName,
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    subtitle:
                                        Text('${m.userEmail} · ${m.role.name}'),
                                    trailing: canManage &&
                                            vendorId != null &&
                                            !m.role.permissions.contains('*')
                                        ? IconButton(
                                            icon: Icon(
                                              Icons.person_remove_outlined,
                                              color: Theme.of(context)
                                                  .colorScheme
                                                  .error,
                                            ),
                                            onPressed: state.isMutating
                                                ? null
                                                : () async {
                                                    final ok =
                                                        await showConfirmDialog(
                                                      context,
                                                      title: 'Remove Member',
                                                      message:
                                                          'Remove ${m.userName} from this store?',
                                                      destructive: true,
                                                    );
                                                    if (ok && context.mounted) {
                                                      await context
                                                          .read<ErpTeamCubit>()
                                                          .remove(
                                                            vendorId!,
                                                            m.id,
                                                          );
                                                    }
                                                  },
                                          )
                                        : null,
                                  ),
                                ),
                                const SizedBox(height: 8),
                              ],
                              if (state.roles.isNotEmpty) ...[
                                SectionHeader(
                                  title: 'Roles (${state.roles.length})',
                                  padding:
                                      const EdgeInsets.fromLTRB(0, 16, 0, 8),
                                ),
                                for (final r in state.roles) ...[
                                  Card(
                                    child: Padding(
                                      padding: const EdgeInsets.all(14),
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            r.name,
                                            style: const TextStyle(
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                          const SizedBox(height: 8),
                                          Wrap(
                                            spacing: 6,
                                            runSpacing: 6,
                                            children: r.permissions
                                                .map(
                                                  (p) => Chip(
                                                    label: Text(
                                                      p,
                                                      style: const TextStyle(
                                                        fontSize: 11,
                                                      ),
                                                    ),
                                                    visualDensity:
                                                        VisualDensity.compact,
                                                  ),
                                                )
                                                .toList(growable: false),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                ],
                              ],
                            ],
                          ),
                        ),
        );
      },
    );
  }
}
