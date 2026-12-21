import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/widgets/detail_card.dart';
import '../../../../core/widgets/price_display.dart';
import '../../domain/entities/catalog_entities.dart';

class ProductDetailInfoSection extends StatelessWidget {
  final ProductItem product;
  final ProductVariantItem? variant;
  final Map<String, List<String>> attributeOptions;
  final void Function(String key, String value) onSelectAttribute;

  const ProductDetailInfoSection({
    super.key,
    required this.product,
    required this.variant,
    required this.attributeOptions,
    required this.onSelectAttribute,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final semantic = context.semanticColors;
    final l10n = AppLocalizations.of(context);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (product.vendor != null)
          InkWell(
            borderRadius: BorderRadius.circular(8),
            onTap: () => context.push(
              RouteNames.vendorStorefrontPath(product.vendor!.slug),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.storefront_outlined,
                  size: 16,
                  color: scheme.secondary,
                ),
                const SizedBox(width: 6),
                Text(
                  product.vendor!.name,
                  style: theme.textTheme.labelLarge?.copyWith(
                    color: scheme.secondary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                Icon(
                  Icons.chevron_right_rounded,
                  size: 16,
                  color: scheme.secondary,
                ),
              ],
            ),
          ),
        const SizedBox(height: 8),
        Text(
          product.title,
          style: theme.textTheme.headlineSmall?.copyWith(
            fontWeight: FontWeight.w800,
            letterSpacing: -0.3,
          ),
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            if (variant != null)
              PriceDisplay(
                price: variant!.price,
                compareAtPrice: variant!.compareAtPrice,
                priceStyle: theme.textTheme.headlineSmall
                    ?.copyWith(fontWeight: FontWeight.w800),
              ),
            const Spacer(),
            if (product.reviewCount > 0)
              Row(
                children: [
                  const Icon(
                    Icons.star_rounded,
                    size: 18,
                    color: Colors.amber,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    '${product.avgRating.toStringAsFixed(1)} (${product.reviewCount})',
                    style: theme.textTheme.labelLarge?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
          ],
        ),
        if (variant != null) ...[
          const SizedBox(height: 8),
          Text(
            variant!.isInStock
                ? (variant!.trackInventory
                    ? l10n.productDetailStockCountSku(
                        variant!.stock,
                        variant!.sku,
                      )
                    : l10n.productDetailInStockSku(variant!.sku))
                : l10n.productDetailOutOfStockSku(variant!.sku),
            style: theme.textTheme.labelMedium?.copyWith(
              color: variant!.isInStock ? semantic.success : scheme.error,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
        if ((variant?.isInStock ?? product.isInStock) &&
            (product.fastDelivery || product.freeShipping)) ...[
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              if (product.fastDelivery)
                Chip(
                  avatar: Icon(
                    Icons.local_shipping_outlined,
                    size: 16,
                    color: scheme.primary,
                  ),
                  label: Text(l10n.productFastDelivery),
                  visualDensity: VisualDensity.compact,
                ),
              if (product.freeShipping)
                Chip(
                  avatar: Icon(
                    Icons.verified_outlined,
                    size: 16,
                    color: semantic.success,
                  ),
                  label: Text(l10n.productFreeShipping),
                  visualDensity: VisualDensity.compact,
                ),
            ],
          ),
        ],
        if (attributeOptions.isNotEmpty) ...[
          const SizedBox(height: 16),
          for (final entry in attributeOptions.entries) ...[
            Text(
              entry.key,
              style: theme.textTheme.labelLarge?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: entry.value.map((val) {
                final selected = variant?.attributes[entry.key] == val;
                return ChoiceChip(
                  label: Text(val),
                  selected: selected,
                  onSelected: (_) => onSelectAttribute(entry.key, val),
                );
              }).toList(growable: false),
            ),
            const SizedBox(height: 12),
          ],
        ],
        if (product.description.isNotEmpty) ...[
          const SizedBox(height: 12),
          DetailCard(
            title: l10n.productDetailDescription,
            child: Text(
              product.description,
              style: theme.textTheme.bodyMedium?.copyWith(height: 1.5),
            ),
          ),
        ],
      ],
    );
  }
}
