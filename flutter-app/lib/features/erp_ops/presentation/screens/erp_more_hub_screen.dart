import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/theme_cubit.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../../../auth/presentation/bloc/auth_state.dart';
import '../../../merchant_shell/presentation/merchant_app_bar.dart';

class ErpMoreHubScreen extends StatelessWidget {
  const ErpMoreHubScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Scaffold(
      appBar: MerchantAppBar(
        title: 'Store Operations',
        actions: [
          IconButton(
            icon: const Icon(Icons.brightness_6_outlined),
            onPressed: () => context.read<ThemeCubit>().toggleLightDark(
                  MediaQuery.platformBrightnessOf(context),
                ),
          ),
        ],
      ),
      body: BlocBuilder<AuthBloc, AuthState>(
        builder: (context, auth) {
          final active = auth.activeMembership;
          if (active == null) return const SizedBox.shrink();
          final role = active.role;

          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(Icons.open_in_new_rounded),
                      title: const Text('View Live Storefront'),
                      subtitle: Text('/store/${active.vendor.slug}'),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => context.push(
                        RouteNames.vendorStorefrontPath(active.vendor.slug),
                      ),
                    ),
                    if (role.hasPermission(VendorPermissions.customersRead)) ...[
                      const Divider(height: 1),
                      ListTile(
                        leading: const Icon(Icons.people_outline_rounded),
                        title: const Text('Customers CRM'),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push(RouteNames.merchantCustomers),
                      ),
                    ],
                    if (role.hasAnyPermission(const [
                      VendorPermissions.couponsRead,
                      VendorPermissions.couponsWrite,
                    ])) ...[
                      const Divider(height: 1),
                      ListTile(
                        leading: const Icon(Icons.local_offer_outlined),
                        title: const Text('Coupons & Discounts'),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push(RouteNames.merchantCoupons),
                      ),
                    ],
                    if (role
                        .hasPermission(VendorPermissions.reviewsModerate)) ...[
                      const Divider(height: 1),
                      ListTile(
                        leading: const Icon(Icons.reviews_outlined),
                        title: const Text('Reviews Moderation'),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push(RouteNames.merchantReviews),
                      ),
                    ],
                    if (role.hasPermission(
                      VendorPermissions.storefrontWrite,
                    )) ...[
                      const Divider(height: 1),
                      ListTile(
                        leading: const Icon(Icons.palette_outlined),
                        title: const Text('Storefront Customizer'),
                        subtitle: const Text('43 themes & homepage sections'),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () =>
                            context.push(RouteNames.merchantStorefront),
                      ),
                    ],
                    if (role.hasAnyPermission(const [
                      VendorPermissions.teamRead,
                      VendorPermissions.teamManage,
                    ])) ...[
                      const Divider(height: 1),
                      ListTile(
                        leading: const Icon(Icons.groups_outlined),
                        title: const Text('Team & RBAC Roles'),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push(RouteNames.merchantTeam),
                      ),
                    ],
                    if (role.hasPermission(VendorPermissions.auditRead)) ...[
                      const Divider(height: 1),
                      ListTile(
                        leading: const Icon(Icons.history_edu_outlined),
                        title: const Text('Audit Log'),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push(RouteNames.merchantAuditLog),
                      ),
                    ],
                    if (role
                        .hasPermission(VendorPermissions.settingsWrite)) ...[
                      const Divider(height: 1),
                      ListTile(
                        leading: const Icon(Icons.settings_outlined),
                        title: const Text('Store Settings'),
                        trailing: const Icon(Icons.chevron_right_rounded),
                        onTap: () => context.push(RouteNames.merchantSettings),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: () {
                  context
                      .read<AuthBloc>()
                      .add(const AuthAppModeSwitched(toMerchant: false));
                  context.go(RouteNames.buyerHome);
                },
                icon: const Icon(Icons.shopping_bag_outlined),
                label: Text(l10n.modeSwitchToBuyer),
              ),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () =>
                    context.read<AuthBloc>().add(const AuthLogoutRequested()),
                icon: const Icon(Icons.logout_rounded),
                label: Text(l10n.commonSignOut),
              ),
            ],
          );
        },
      ),
    );
  }
}
