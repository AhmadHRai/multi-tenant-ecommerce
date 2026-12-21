part of 'product_card.dart';

class _ProductCardFulfillmentStrip extends StatelessWidget {
  final ProductItem product;
  final bool isAvailable;
  final Color stripBg;

  const _ProductCardFulfillmentStrip({
    required this.product,
    required this.isAvailable,
    required this.stripBg,
  });

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final l10n = AppLocalizations.of(context);
    final showUnavailable = isAvailable && !product.isInStock;

    return ColoredBox(
      color: stripBg,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        child: Row(
          children: [
            if (showUnavailable ||
                product.fastDelivery ||
                product.freeShipping) ...[
              Icon(
                showUnavailable
                    ? Icons.remove_shopping_cart_outlined
                    : Icons.local_shipping_outlined,
                size: 13,
                color: scheme.onSurface.withValues(alpha: 0.8),
              ),
              const SizedBox(width: 5),
              Expanded(
                child: Text(
                  showUnavailable
                      ? l10n.productUnavailable
                      : (product.fastDelivery && product.freeShipping)
                          ? l10n.productFastDeliveryFreeShipping
                          : product.fastDelivery
                              ? l10n.productFastDelivery
                              : l10n.productFreeShipping,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w600,
                    color: scheme.onSurface.withValues(alpha: 0.85),
                  ),
                ),
              ),
            ] else
              const Spacer(),
            if (product.avgRating > 0) ...[
              Icon(
                Icons.star_rounded,
                size: 13,
                color: Colors.amber.shade700,
              ),
              const SizedBox(width: 2),
              Text(
                product.avgRating.toStringAsFixed(1),
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w700,
                  color: scheme.onSurface,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
