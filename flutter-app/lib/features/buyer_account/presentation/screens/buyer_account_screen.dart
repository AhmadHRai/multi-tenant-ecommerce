import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/l10n/locale_cubit.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/marketplace_channel.dart';
import '../../../../core/theme/theme_cubit.dart';
import '../../../../core/widgets/confirm_dialog.dart';
import '../../../../core/widgets/section_header.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../auth/presentation/bloc/auth_event.dart';
import '../../../auth/presentation/bloc/auth_state.dart';

class BuyerAccountScreen extends StatelessWidget {
  const BuyerAccountScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.navBuyerAccount)),
      body: BlocBuilder<AuthBloc, AuthState>(
        builder: (context, auth) {
          if (!auth.isAuthenticated) {
            return ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'Sign in to MTEcom',
                          style: theme.textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Track orders, manage addresses, save favorites, or switch to Merchant ERP.',
                          style: theme.textTheme.bodyMedium?.copyWith(
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                        const SizedBox(height: 16),
                        FilledButton(
                          onPressed: () => context.push(RouteNames.login),
                          child: Text(l10n.commonSignIn),
                        ),
                        const SizedBox(height: 8),
                        OutlinedButton(
                          onPressed: () => context.push(RouteNames.register),
                          child: Text(l10n.commonCreateAccount),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.compare_arrows_rounded),
                    title: const Text('Compare Products'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.push(RouteNames.compare),
                  ),
                ),
                const _PreferencesSection(),
              ],
            );
          }

          final user = auth.user!;
          return ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
            children: [
              if (user.isPlatformStaff) ...[
                Card(
                  color: scheme.secondaryContainer,
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Row(
                      children: [
                        Icon(
                          Icons.admin_panel_settings_outlined,
                          color: scheme.onSecondaryContainer,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            l10n.platformStaffWebOnlyNotice,
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: scheme.onSecondaryContainer,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
              ],

              // User header card
              Card(
                child: ListTile(
                  leading: CircleAvatar(
                    child: Text(
                      user.name.isNotEmpty ? user.name[0].toUpperCase() : 'U',
                    ),
                  ),
                  title: Text(
                    user.name,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(user.email),
                  trailing: IconButton(
                    icon: const Icon(Icons.edit_outlined),
                    onPressed: () => context.push(RouteNames.buyerEditProfile),
                  ),
                ),
              ),
              const SizedBox(height: 12),

              // Merchant Mode Switcher
              if (auth.hasAnyVendorMembership)
                Card(
                  color: scheme.primaryContainer,
                  child: ListTile(
                    leading: Icon(
                      Icons.store_rounded,
                      color: scheme.onPrimaryContainer,
                    ),
                    title: Text(
                      l10n.modeSwitchToMerchant,
                      style: TextStyle(
                        fontWeight: FontWeight.w700,
                        color: scheme.onPrimaryContainer,
                      ),
                    ),
                    subtitle: Text(
                      auth.activeMembership?.vendor.name ?? 'Manage your store',
                      style: TextStyle(color: scheme.onPrimaryContainer),
                    ),
                    trailing: Icon(
                      Icons.arrow_forward_rounded,
                      color: scheme.onPrimaryContainer,
                    ),
                    onTap: () {
                      context.read<AuthBloc>().add(
                            const AuthAppModeSwitched(toMerchant: true),
                          );
                      context.go(RouteNames.merchantOverview);
                    },
                  ),
                )
              else
                Card(
                  child: ListTile(
                    leading: const Icon(Icons.storefront_outlined),
                    title: Text(l10n.merchantApplyNow),
                    subtitle: const Text('Open your own storefront on MTEcom'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => context.push(RouteNames.becomeVendor),
                  ),
                ),

              const SizedBox(height: 12),
              Card(
                child: Column(
                  children: [
                    ListTile(
                      leading: const Icon(Icons.location_on_outlined),
                      title: const Text('Shipping Addresses'),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => context.push(RouteNames.addresses),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.favorite_border_rounded),
                      title: const Text('Wishlist'),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => context.push(RouteNames.wishlist),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.compare_arrows_rounded),
                      title: const Text('Compare Products'),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => context.push(RouteNames.compare),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.notifications_none_rounded),
                      title: const Text('Notifications'),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => context.push(RouteNames.notifications),
                    ),
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(Icons.devices_outlined),
                      title: const Text('Security & Active Sessions'),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => context.push(RouteNames.buyerSessions),
                    ),
                  ],
                ),
              ),

              // Preferences (Appearance, Accent Color, Language)
              const _PreferencesSection(),

              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: () async {
                  final ok = await showConfirmDialog(
                    context,
                    title: l10n.commonSignOut,
                    message: 'Sign out of this device?',
                    confirmLabel: l10n.commonSignOut,
                  );
                  if (ok && context.mounted) {
                    context.read<AuthBloc>().add(const AuthLogoutRequested());
                  }
                },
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

class _PreferencesSection extends StatelessWidget {
  const _PreferencesSection();

  @override
  Widget build(BuildContext context) {
    final themeMode = context.watch<ThemeCubit>().state;
    final localeCubit = context.watch<LocaleCubit>();
    final isArabic = localeCubit.isArabic;
    final activeChannel = context.watch<MarketplaceChannelCubit>().state;
    final semantic = context.semanticColors;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionHeader(
          title: isArabic ? 'التفضيلات والإعدادات' : 'Preferences',
          padding: const EdgeInsets.fromLTRB(2, 20, 2, 10),
        ),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Theme Mode (System / Light / Dark)
                Row(
                  children: [
                    Icon(
                      Icons.brightness_6_outlined,
                      size: 18,
                      color: semantic.mutedForeground,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      isArabic ? 'المظهر' : 'Appearance',
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: SegmentedButton<ThemeMode>(
                    segments: [
                      ButtonSegment(
                        value: ThemeMode.system,
                        label: Text(isArabic ? 'تلقائي' : 'System'),
                      ),
                      ButtonSegment(
                        value: ThemeMode.light,
                        label: Text(isArabic ? 'فاتح' : 'Light'),
                      ),
                      ButtonSegment(
                        value: ThemeMode.dark,
                        label: Text(isArabic ? 'داكن' : 'Dark'),
                      ),
                    ],
                    selected: {themeMode},
                    onSelectionChanged: (s) =>
                        context.read<ThemeCubit>().setThemeMode(s.first),
                  ),
                ),

                const Divider(height: 24),

                // Accent Color Swatches
                Row(
                  children: [
                    Icon(
                      Icons.palette_outlined,
                      size: 18,
                      color: semantic.mutedForeground,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      isArabic ? 'لون التطبيق' : 'Accent Color',
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    for (final ch in MarketplaceChannel.all) ...[
                      GestureDetector(
                        onTap: () =>
                            context.read<MarketplaceChannelCubit>().select(ch),
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 200),
                          width: 34,
                          height: 34,
                          margin: const EdgeInsetsDirectional.only(end: 10),
                          decoration: BoxDecoration(
                            color: ch.primary,
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: ch.id == activeChannel.id
                                  ? Theme.of(context).colorScheme.onSurface
                                  : Colors.transparent,
                              width: 2.5,
                            ),
                          ),
                          child: ch.id == activeChannel.id
                              ? const Icon(
                                  Icons.check_rounded,
                                  size: 18,
                                  color: Colors.white,
                                )
                              : null,
                        ),
                      ),
                    ],
                  ],
                ),

                const Divider(height: 24),

                // Language (EN / AR)
                Row(
                  children: [
                    Icon(
                      Icons.language_rounded,
                      size: 18,
                      color: semantic.mutedForeground,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      isArabic ? 'اللغة' : 'Language',
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: SegmentedButton<String>(
                    segments: const [
                      ButtonSegment(value: 'en', label: Text('English')),
                      ButtonSegment(value: 'ar', label: Text('العربية')),
                    ],
                    selected: {isArabic ? 'ar' : 'en'},
                    onSelectionChanged: (s) => context
                        .read<LocaleCubit>()
                        .setLocale(Locale(s.first)),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
