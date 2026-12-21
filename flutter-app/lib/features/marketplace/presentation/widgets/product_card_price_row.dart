part of 'product_card.dart';

class _ProductCardPriceRow extends StatelessWidget {
  final ProductItem product;
  final Color accent;
  final Color onAccent;
  final bool hasDiscount;
  final bool canQuickAdd;
  final bool isAdding;
  final VoidCallback onQuickAdd;

  const _ProductCardPriceRow({
    required this.product,
    required this.accent,
    required this.onAccent,
    required this.hasDiscount,
    required this.canQuickAdd,
    required this.isAdding,
    required this.onQuickAdd,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final semantic = context.semanticColors;
    final compareAt = product.displayCompareAtPrice;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                product.displayPrice.format(),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: AppTheme.monoStyle(
                  theme.textTheme.titleSmall,
                  fontWeight: FontWeight.w800,
                ).copyWith(color: accent, fontSize: 14),
              ),
              if (hasDiscount && compareAt != null)
                Text(
                  compareAt.format(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTheme.monoStyle(
                    theme.textTheme.labelSmall,
                  ).copyWith(
                    color: semantic.mutedForeground,
                    decoration: TextDecoration.lineThrough,
                    fontSize: 10.5,
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(width: 6),
        SizedBox(
          width: 36,
          height: 36,
          child: Material(
            color: canQuickAdd ? accent : semantic.subtleSurface,
            borderRadius: BorderRadius.circular(11),
            child: InkWell(
              borderRadius: BorderRadius.circular(11),
              onTap: canQuickAdd ? onQuickAdd : null,
              child: Center(
                child: isAdding
                    ? SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: onAccent,
                        ),
                      )
                    : Icon(
                        Icons.add_shopping_cart_rounded,
                        size: 18,
                        color: canQuickAdd ? onAccent : semantic.mutedForeground,
                      ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
