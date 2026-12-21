import 'package:flutter/material.dart';
import '../models/money.dart';
import '../theme/app_theme.dart';

/// Displays exact [Money] price and real `compareAtPrice` discount badge ONLY
/// when `compareAtPrice > price`. Never fabricates discounts.
class PriceDisplay extends StatelessWidget {
  final Money price;
  final Money? compareAtPrice;
  final TextStyle? priceStyle;
  final bool showDiscountBadge;

  const PriceDisplay({
    super.key,
    required this.price,
    this.compareAtPrice,
    this.priceStyle,
    this.showDiscountBadge = true,
  });

  bool get hasGenuineDiscount =>
      compareAtPrice != null && compareAtPrice! > price && compareAtPrice!.cents > 0;

  int get discountPercent {
    if (!hasGenuineDiscount) return 0;
    final diff = compareAtPrice!.cents - price.cents;
    return ((diff * 100) / compareAtPrice!.cents).round();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final effectiveStyle = (priceStyle ??
            theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700))
        ?.copyWith(fontFamily: AppTheme.monoFontFamily);

    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 6,
      runSpacing: 4,
      children: [
        Text(price.format(), style: effectiveStyle),
        if (hasGenuineDiscount) ...[
          Text(
            compareAtPrice!.format(),
            style: theme.textTheme.bodySmall?.copyWith(
              fontFamily: AppTheme.monoFontFamily,
              color: scheme.onSurfaceVariant,
              decoration: TextDecoration.lineThrough,
            ),
          ),
          if (showDiscountBadge && discountPercent > 0)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: scheme.errorContainer,
                borderRadius: BorderRadius.circular(6),
              ),
              child: Text(
                '-$discountPercent%',
                style: theme.textTheme.labelSmall?.copyWith(
                  color: scheme.onErrorContainer,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
        ],
      ],
    );
  }
}
