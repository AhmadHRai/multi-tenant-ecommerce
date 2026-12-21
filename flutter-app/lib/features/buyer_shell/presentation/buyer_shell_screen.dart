import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../core/l10n/generated/app_localizations.dart';
import '../../../core/theme/app_semantic_colors.dart';
import '../../../core/theme/marketplace_channel.dart';

/// Modern floating pill-dock bottom navigation bar with guaranteed SafeArea
/// clearance for both iOS home indicator and Android gesture/3-button bars.
class BuyerShellScreen extends StatelessWidget {
  final StatefulNavigationShell navigationShell;
  final int cartBadgeCount;

  const BuyerShellScreen({
    super.key,
    required this.navigationShell,
    this.cartBadgeCount = 0,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final channel = context.watch<MarketplaceChannelCubit>().state;
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final semantic = context.semanticColors;
    final currentIndex = navigationShell.currentIndex;
    final accent = channel.primary;

    final items = <_NavTabItem>[
      _NavTabItem(
        icon: Icons.home_outlined,
        activeIcon: Icons.home_rounded,
        label: l10n.navBuyerHome,
      ),
      _NavTabItem(
        icon: Icons.grid_view_outlined,
        activeIcon: Icons.grid_view_rounded,
        label: l10n.navBuyerBrowse,
      ),
      _NavTabItem(
        icon: Icons.shopping_bag_outlined,
        activeIcon: Icons.shopping_bag_rounded,
        label: l10n.navBuyerCart,
        badgeCount: cartBadgeCount,
      ),
      _NavTabItem(
        icon: Icons.receipt_long_outlined,
        activeIcon: Icons.receipt_long_rounded,
        label: l10n.navBuyerOrders,
      ),
      _NavTabItem(
        icon: Icons.person_outline_rounded,
        activeIcon: Icons.person_rounded,
        label: l10n.navBuyerAccount,
      ),
    ];

    final dockBg = isDark ? const Color(0xFF16161A) : Colors.white;

    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: RepaintBoundary(
        child: SafeArea(
          top: false,
          minimum: const EdgeInsets.fromLTRB(14, 6, 14, 12),
          child: Container(
          height: 66,
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
          decoration: BoxDecoration(
            color: dockBg,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: semantic.border.withValues(alpha: isDark ? 0.9 : 0.75),
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: isDark ? 0.42 : 0.08),
                blurRadius: 22,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          child: Row(
            children: List.generate(items.length, (i) {
              final item = items[i];
              final selected = i == currentIndex;
              final inactiveColor = semantic.mutedForeground;

              return Expanded(
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => navigationShell.goBranch(
                    i,
                    initialLocation: selected,
                  ),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 240),
                    curve: Curves.easeOutCubic,
                    margin: const EdgeInsets.symmetric(horizontal: 2),
                    decoration: BoxDecoration(
                      color: selected
                          ? accent.withValues(alpha: isDark ? 0.22 : 0.12)
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Stack(
                          clipBehavior: Clip.none,
                          children: [
                            AnimatedScale(
                              scale: selected ? 1.08 : 1.0,
                              duration: const Duration(milliseconds: 180),
                              child: Icon(
                                selected ? item.activeIcon : item.icon,
                                size: 22,
                                color: selected ? accent : inactiveColor,
                              ),
                            ),
                            if (item.badgeCount > 0)
                              Positioned(
                                top: -6,
                                right: -10,
                                child: AnimatedContainer(
                                  duration: const Duration(milliseconds: 240),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 5,
                                    vertical: 1.5,
                                  ),
                                  decoration: BoxDecoration(
                                    color: accent,
                                    borderRadius: BorderRadius.circular(999),
                                    border: Border.all(
                                      color: dockBg,
                                      width: 1.5,
                                    ),
                                  ),
                                  child: Text(
                                    item.badgeCount > 99
                                        ? '99+'
                                        : '${item.badgeCount}',
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 9.5,
                                      fontWeight: FontWeight.w800,
                                      height: 1.1,
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 3),
                        Text(
                          item.label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight:
                                selected ? FontWeight.w700 : FontWeight.w500,
                            color: selected ? accent : inactiveColor,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
      ),
      ),
    );
  }
}

class _NavTabItem {
  final IconData icon;
  final IconData activeIcon;
  final String label;
  final int badgeCount;

  const _NavTabItem({
    required this.icon,
    required this.activeIcon,
    required this.label,
    this.badgeCount = 0,
  });
}
