import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../core/l10n/generated/app_localizations.dart';
import '../../auth/presentation/bloc/auth_bloc.dart';
import '../../auth/presentation/bloc/auth_event.dart';
import '../../auth/presentation/bloc/auth_state.dart';

/// Shared Merchant ERP AppBar displaying the active store name + multi-store switcher.
class MerchantAppBar extends StatelessWidget implements PreferredSizeWidget {
  final String title;
  final List<Widget>? actions;

  const MerchantAppBar({
    super.key,
    required this.title,
    this.actions,
  });

  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight);

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, auth) {
        final active = auth.activeMembership;
        return AppBar(
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title),
              if (active != null)
                Text(
                  '${active.vendor.name} · ${active.role.name}',
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                ),
            ],
          ),
          actions: [
            if (auth.memberships.length > 1)
              PopupMenuButton<String>(
                icon: const Icon(Icons.swap_horiz_rounded),
                tooltip: l10n.merchantSelectStore,
                onSelected: (vendorId) => context
                    .read<AuthBloc>()
                    .add(AuthActiveVendorChanged(vendorId)),
                itemBuilder: (_) => auth.memberships
                    .map(
                      (m) => PopupMenuItem<String>(
                        value: m.vendorId,
                        child: Row(
                          children: [
                            Expanded(
                              child: Text(
                                m.vendor.isActive
                                    ? m.vendor.name
                                    : '${m.vendor.name} (${m.vendor.status})',
                              ),
                            ),
                            if (m.vendorId == active?.vendorId)
                              const Icon(Icons.check_rounded, size: 18),
                          ],
                        ),
                      ),
                    )
                    .toList(growable: false),
              ),
            ...?actions,
          ],
        );
      },
    );
  }
}
