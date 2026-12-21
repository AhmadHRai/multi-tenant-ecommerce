import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/marketplace_channel.dart';
import '../cubit/compare_cubit.dart';

/// Full-bleed ambient header chrome for `MarketplaceHomeScreen`.
class MarketplaceHomeHeader extends StatelessWidget {
  final MarketplaceChannel channel;
  final bool isDark;
  final bool isArabic;
  final String greeting;
  final String displayName;
  final bool isAuthenticated;
  final double topPad;

  const MarketplaceHomeHeader({
    super.key,
    required this.channel,
    required this.isDark,
    required this.isArabic,
    required this.greeting,
    required this.displayName,
    required this.isAuthenticated,
    required this.topPad,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final semantic = context.semanticColors;

    return Container(
      padding: EdgeInsets.fromLTRB(16, topPad + 10, 16, 12),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: isDark
              ? [
                  channel.primary.withValues(alpha: 0.24),
                  theme.scaffoldBackgroundColor,
                ]
              : [
                  channel.headerWashStart,
                  channel.headerWashEnd,
                ],
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Top row: Greeting + Compare & Notifications
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      greeting,
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: isDark
                            ? Colors.white70
                            : const Color(0xFF52525B),
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    Text(
                      displayName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.2,
                      ),
                    ),
                  ],
                ),
              ),
              BlocBuilder<CompareCubit, CompareState>(
                builder: (ctx, cmp) => _HeaderIconButton(
                  isDark: isDark,
                  borderColor: semantic.border,
                  onTap: () => ctx.push(RouteNames.compare),
                  child: Badge(
                    isLabelVisible: cmp.productIds.isNotEmpty,
                    backgroundColor: channel.primary,
                    label: Text('${cmp.productIds.length}'),
                    child: const Icon(Icons.compare_arrows_rounded, size: 20),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              _HeaderIconButton(
                isDark: isDark,
                borderColor: semantic.border,
                onTap: () => context.push(
                  isAuthenticated
                      ? RouteNames.notifications
                      : RouteNames.login,
                ),
                child: const Icon(Icons.notifications_none_rounded, size: 21),
              ),
            ],
          ),

          const SizedBox(height: 10),

          // Location selector pill + Saved pill
          Row(
            children: [
              Expanded(
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: () => context.push(
                    isAuthenticated ? RouteNames.addresses : RouteNames.login,
                  ),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: isDark
                          ? Colors.white.withValues(alpha: 0.06)
                          : Colors.white.withValues(alpha: 0.72),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: channel.primary.withValues(alpha: 0.28),
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          Icons.location_on_rounded,
                          size: 17,
                          color: channel.primary,
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(
                            l10n.marketplaceDeliverToSavedAddress,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.labelMedium?.copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        Icon(
                          Icons.keyboard_arrow_down_rounded,
                          size: 18,
                          color: semantic.mutedForeground,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: () => context.push(RouteNames.wishlist),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    color: isDark
                        ? Colors.white.withValues(alpha: 0.06)
                        : Colors.white.withValues(alpha: 0.72),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: semantic.border.withValues(alpha: 0.9),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.favorite_rounded,
                        size: 16,
                        color: channel.primary,
                      ),
                      const SizedBox(width: 5),
                      Text(
                        l10n.marketplaceSaved,
                        style: theme.textTheme.labelMedium?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),

          const SizedBox(height: 12),

          // Floating Search Bar with themed action badge
          InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: () => context.go(RouteNames.buyerBrowse),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF141417) : Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: semantic.border.withValues(alpha: 0.9),
                ),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.search_rounded,
                    color: semantic.mutedForeground,
                    size: 21,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      channel.searchHint(isArabic),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: semantic.mutedForeground,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Container(
                    width: 34,
                    height: 34,
                    decoration: BoxDecoration(
                      color: isDark
                          ? channel.primary.withValues(alpha: 0.22)
                          : channel.pastelSurface,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Icon(
                      Icons.tune_rounded,
                      size: 18,
                      color: channel.primary,
                    ),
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

class _HeaderIconButton extends StatelessWidget {
  final bool isDark;
  final Color borderColor;
  final VoidCallback onTap;
  final Widget child;

  const _HeaderIconButton({
    required this.isDark,
    required this.borderColor,
    required this.onTap,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: isDark
          ? Colors.white.withValues(alpha: 0.08)
          : Colors.white.withValues(alpha: 0.85),
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Container(
          width: 40,
          height: 40,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: borderColor.withValues(alpha: 0.8)),
          ),
          child: child,
        ),
      ),
    );
  }
}
