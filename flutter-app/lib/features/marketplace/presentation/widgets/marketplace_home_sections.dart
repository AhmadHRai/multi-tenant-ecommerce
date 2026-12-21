import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/marketplace_channel.dart';
import '../../../../core/theme/oklch.dart';
import '../../../../core/theme/vendor_themes.dart';
import '../../../../core/widgets/app_network_image.dart';
import '../../data/repositories/marketplace_repository.dart';
import '../../domain/entities/catalog_entities.dart';
import 'product_card.dart';

/// Promo hero banner card displayed at the top of the marketplace feed.
class PromoHeroBanner extends StatelessWidget {
  final MarketplaceChannel channel;
  final bool isArabic;
  final VoidCallback onTap;

  const PromoHeroBanner({
    super.key,
    required this.channel,
    required this.isArabic,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return InkWell(
      borderRadius: BorderRadius.circular(18),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: AlignmentDirectional.centerStart,
            end: AlignmentDirectional.centerEnd,
            colors: channel.bannerGradient,
          ),
          borderRadius: BorderRadius.circular(18),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    channel.promoHeadline(isArabic),
                    style: theme.textTheme.titleMedium?.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w800,
                      height: 1.2,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    channel.promoSub(isArabic),
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: Colors.white.withValues(alpha: 0.92),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 14),
            Container(
              width: 58,
              height: 58,
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.22),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Icon(
                channel.icon,
                size: 32,
                color: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Horizontal category tile rail for `MarketplaceHomeScreen`.
class CategoryTilesRail extends StatelessWidget {
  final List<CategoryItem> categories;
  final MarketplaceChannel channel;
  final bool isDark;

  const CategoryTilesRail({
    super.key,
    required this.categories,
    required this.channel,
    required this.isDark,
  });

  static const List<IconData> _categoryIcons = <IconData>[
    Icons.checkroom_rounded,
    Icons.devices_rounded,
    Icons.chair_outlined,
    Icons.spa_outlined,
    Icons.watch_outlined,
    Icons.sports_basketball_outlined,
    Icons.local_cafe_outlined,
    Icons.auto_awesome_outlined,
  ];

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 104,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemExtent: 102,
        cacheExtent: 400,
        itemCount: categories.length,
        itemBuilder: (_, i) {
          final cat = categories[i];
          final icon = _categoryIcons[i % _categoryIcons.length];
          return Padding(
            padding: EdgeInsetsDirectional.only(
              end: i == categories.length - 1 ? 0 : 10,
            ),
            child: _VisualCategoryTile(
              name: cat.name,
              icon: icon,
              channel: channel,
              isDark: isDark,
              onTap: () => context.go(
                '${RouteNames.buyerBrowse}?category=${Uri.encodeComponent(cat.slug)}',
              ),
            ),
          );
        },
      ),
    );
  }
}

class _VisualCategoryTile extends StatelessWidget {
  final String name;
  final IconData icon;
  final MarketplaceChannel channel;
  final bool isDark;
  final VoidCallback onTap;

  const _VisualCategoryTile({
    required this.name,
    required this.icon,
    required this.channel,
    required this.isDark,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Container(
        width: 92,
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: isDark
              ? channel.primary.withValues(alpha: 0.14)
              : channel.pastelSurface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: channel.primary.withValues(alpha: isDark ? 0.25 : 0.14),
          ),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF18181B) : Colors.white,
                borderRadius: BorderRadius.circular(13),
                border: Border.all(
                  color: channel.primary.withValues(alpha: isDark ? 0.2 : 0.12),
                ),
              ),
              child: Icon(icon, size: 22, color: channel.primary),
            ),
            const SizedBox(height: 8),
            Text(
              name,
              maxLines: 2,
              textAlign: TextAlign.center,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                    height: 1.15,
                  ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Section header with a "See all" action button.
class MarketplaceShelfHeader extends StatelessWidget {
  final String title;
  final String actionLabel;
  final Color accentColor;
  final VoidCallback onAction;

  const MarketplaceShelfHeader({
    super.key,
    required this.title,
    required this.actionLabel,
    required this.accentColor,
    required this.onAction,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 12),
      child: Row(
        children: [
          Expanded(
            child: Text(
              title,
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.2,
                  ),
            ),
          ),
          InkWell(
            borderRadius: BorderRadius.circular(8),
            onTap: onAction,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
              child: Text(
                actionLabel,
                style: TextStyle(
                  color: accentColor,
                  fontWeight: FontWeight.w700,
                  fontSize: 13,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Horizontal scrolling product rail.
class ProductHorizontalRail extends StatelessWidget {
  final List<ProductItem> products;

  const ProductHorizontalRail({super.key, required this.products});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 282,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemExtent: 188,
        cacheExtent: 400,
        itemCount: products.length,
        itemBuilder: (_, i) => Padding(
          padding: EdgeInsetsDirectional.only(
            end: i == products.length - 1 ? 0 : 12,
          ),
          child: ProductCard(product: products[i]),
        ),
      ),
    );
  }
}

/// Horizontal rail of vendor store cards styled with each store's own theme.
class FeaturedStoresRail extends StatelessWidget {
  final List<PublicVendorCard> vendors;
  final bool isDark;
  final AppSemanticColors semantic;

  const FeaturedStoresRail({
    super.key,
    required this.vendors,
    required this.isDark,
    required this.semantic,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 138,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemExtent: 208,
        cacheExtent: 400,
        itemCount: vendors.length,
        itemBuilder: (_, i) {
          final v = vendors[i];
          return Padding(
            padding: EdgeInsetsDirectional.only(
              end: i == vendors.length - 1 ? 0 : 12,
            ),
            child: _ThemedVendorStoreCard(
              vendor: v,
              isDark: isDark,
              semantic: semantic,
            ),
          );
        },
      ),
    );
  }
}

class _ThemedVendorStoreCard extends StatelessWidget {
  final PublicVendorCard vendor;
  final bool isDark;
  final AppSemanticColors semantic;

  const _ThemedVendorStoreCard({
    required this.vendor,
    required this.isDark,
    required this.semantic,
  });

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final preset = VendorThemes.resolvePreset(vendor.themeName);
    final palette = isDark ? preset.dark : preset.light;
    final storeAccent = palette.primary;
    final cardBg = isDark ? const Color(0xFF141417) : Colors.white;
    final headerBg = Color.alphaBlend(
      storeAccent.withValues(alpha: isDark ? 0.22 : 0.10),
      cardBg,
    );
    final pillBg = isDark ? Colors.white.withValues(alpha: 0.10) : Colors.white;
    final rawLightFg = OklchColor.ensureContrast(
      preferred: storeAccent,
      background: Colors.white,
      minRatio: 4.5,
    );
    final pillFg = isDark
        ? Colors.white
        : (rawLightFg == const Color(0xFF000000)
            ? const Color(0xFF18181B)
            : rawLightFg);

    return Material(
      color: cardBg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: semantic.border.withValues(alpha: isDark ? 0.9 : 0.85),
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push(RouteNames.vendorStorefrontPath(vendor.slug)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(
              height: 46,
              padding: const EdgeInsets.symmetric(horizontal: 12),
              decoration: BoxDecoration(
                color: headerBg,
                border: Border(
                  bottom: BorderSide(
                    color: storeAccent.withValues(alpha: isDark ? 0.24 : 0.14),
                  ),
                ),
              ),
              child: Row(
                children: [
                  Container(
                    width: 28,
                    height: 28,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: storeAccent.withValues(alpha: 0.22),
                      ),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: (vendor.logoUrl ?? '').isNotEmpty
                        ? AppNetworkImage(
                            url: vendor.logoUrl!,
                            fit: BoxFit.cover,
                            memCacheWidth: 80,
                          )
                        : Icon(
                            Icons.storefront_rounded,
                            size: 16,
                            color: rawLightFg == const Color(0xFF000000)
                                ? const Color(0xFF18181B)
                                : rawLightFg,
                          ),
                  ),
                  const Spacer(),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 9,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: pillBg,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(
                        color: storeAccent.withValues(
                          alpha: isDark ? 0.36 : 0.24,
                        ),
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          l10n.marketplaceVisitStore,
                          style: TextStyle(
                            color: pillFg,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            height: 1.1,
                          ),
                        ),
                        const SizedBox(width: 3),
                        Icon(
                          Icons.arrow_forward_rounded,
                          size: 11,
                          color: pillFg,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      vendor.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      (vendor.description ?? '').isNotEmpty
                          ? vendor.description!
                          : l10n.marketplaceVerifiedStoreFallback,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 11.5,
                        color: semantic.mutedForeground,
                        height: 1.25,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
