import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../core/l10n/generated/app_localizations.dart';
import '../../../core/router/route_names.dart';
import '../../../core/widgets/empty_state.dart';
import '../../auth/domain/entities/auth_user.dart';
import '../../auth/presentation/bloc/auth_bloc.dart';
import '../../auth/presentation/bloc/auth_event.dart';
import '../../auth/presentation/bloc/auth_state.dart';

class MerchantShellScreen extends StatelessWidget {
  final StatefulNavigationShell navigationShell;

  const MerchantShellScreen({
    super.key,
    required this.navigationShell,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);

    return BlocBuilder<AuthBloc, AuthState>(
      builder: (context, authState) {
        final active = authState.activeMembership;
        if (active == null) {
          return _MerchantUnavailableScaffold(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    EmptyState(
                      icon: Icons.store_mall_directory_outlined,
                      title: l10n.merchantNoStoreTitle,
                      subtitle: l10n.merchantNoStoreSubtitle,
                      actionLabel: l10n.merchantApplyNow,
                      onAction: () => context.push(RouteNames.becomeVendor),
                    ),
                    OutlinedButton(
                      onPressed: () {
                        context.read<AuthBloc>().add(
                              const AuthAppModeSwitched(toMerchant: false),
                            );
                        context.go(RouteNames.buyerHome);
                      },
                      child: Text(l10n.modeSwitchToBuyer),
                    ),
                  ],
                ),
              ),
            ),
          );
        }

        if (!active.canOperateStore) {
          return _MerchantUnavailableScaffold(
            membership: active,
            memberships: authState.memberships,
            child: _buildStatusBody(context, active),
          );
        }

        return Scaffold(
          body: navigationShell,
          bottomNavigationBar: NavigationBar(
            selectedIndex: navigationShell.currentIndex,
            onDestinationSelected: (index) => navigationShell.goBranch(
              index,
              initialLocation: index == navigationShell.currentIndex,
            ),
            destinations: [
              NavigationDestination(
                icon: const Icon(Icons.dashboard_outlined),
                selectedIcon: const Icon(Icons.dashboard_rounded),
                label: l10n.navMerchantOverview,
              ),
              NavigationDestination(
                icon: const Icon(Icons.local_shipping_outlined),
                selectedIcon: const Icon(Icons.local_shipping_rounded),
                label: l10n.navMerchantOrders,
              ),
              NavigationDestination(
                icon: const Icon(Icons.inventory_2_outlined),
                selectedIcon: const Icon(Icons.inventory_2_rounded),
                label: l10n.navMerchantProducts,
              ),
              NavigationDestination(
                icon: const Icon(Icons.warehouse_outlined),
                selectedIcon: const Icon(Icons.warehouse_rounded),
                label: l10n.navMerchantInventory,
              ),
              NavigationDestination(
                icon: const Icon(Icons.apps_outlined),
                selectedIcon: const Icon(Icons.apps_rounded),
                label: l10n.navMerchantMore,
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildStatusBody(BuildContext context, VendorMembership active) {
    final l10n = AppLocalizations.of(context);
    if (active.vendor.isPending) {
      return EmptyState(
        icon: Icons.hourglass_top_rounded,
        title: l10n.merchantPendingTitle,
        subtitle: l10n.merchantPendingSubtitle(active.vendor.name),
        actionLabel: l10n.modeSwitchToBuyer,
        onAction: () {
          context.read<AuthBloc>().add(
                const AuthAppModeSwitched(toMerchant: false),
              );
          context.go(RouteNames.buyerHome);
        },
      );
    }

    final reason = active.vendor.suspensionReason?.trim();
    final baseSubtitle = l10n.merchantSuspendedSubtitle(active.vendor.name);
    final subtitle = (reason != null && reason.isNotEmpty)
        ? '$baseSubtitle\nReason: $reason'
        : baseSubtitle;

    return EmptyState(
      icon: Icons.block_rounded,
      title: l10n.merchantSuspendedTitle,
      subtitle: subtitle,
      actionLabel: l10n.modeSwitchToBuyer,
      onAction: () {
        context.read<AuthBloc>().add(
              const AuthAppModeSwitched(toMerchant: false),
            );
        context.go(RouteNames.buyerHome);
      },
    );
  }
}

class _MerchantUnavailableScaffold extends StatelessWidget {
  final Widget child;
  final VendorMembership? membership;
  final List<VendorMembership> memberships;

  const _MerchantUnavailableScaffold({
    required this.child,
    this.membership,
    this.memberships = const [],
  });

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(
        title: Text(membership?.vendor.name ?? l10n.appName),
        actions: [
          if (memberships.length > 1)
            PopupMenuButton<String>(
              icon: const Icon(Icons.swap_horiz_rounded),
              tooltip: l10n.merchantSelectStore,
              onSelected: (vendorId) => context
                  .read<AuthBloc>()
                  .add(AuthActiveVendorChanged(vendorId)),
              itemBuilder: (_) => memberships
                  .map(
                    (m) => PopupMenuItem<String>(
                      value: m.vendorId,
                      child: Text('${m.vendor.name} (${m.vendor.status})'),
                    ),
                  )
                  .toList(growable: false),
            ),
          IconButton(
            icon: const Icon(Icons.refresh_rounded),
            onPressed: () => context
                .read<AuthBloc>()
                .add(const AuthMembershipsRefreshed()),
          ),
        ],
      ),
      body: child,
    );
  }
}
