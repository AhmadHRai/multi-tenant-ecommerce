import 'package:flutter/material.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../domain/entities/catalog_entities.dart';

class ProductDetailPurchaseBar extends StatelessWidget {
  final ProductItem product;
  final ProductVariantItem? variant;
  final int quantity;
  final int maxQty;
  final bool isAddingToCart;
  final VoidCallback onDecrement;
  final VoidCallback onIncrement;
  final VoidCallback onAddToCart;

  const ProductDetailPurchaseBar({
    super.key,
    required this.product,
    required this.variant,
    required this.quantity,
    required this.maxQty,
    required this.isAddingToCart,
    required this.onDecrement,
    required this.onIncrement,
    required this.onAddToCart,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final semantic = context.semanticColors;
    final l10n = AppLocalizations.of(context);
    final canAdd = product.isPubliclyAvailable &&
        variant != null &&
        variant!.isInStock &&
        !isAddingToCart;

    return SafeArea(
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
        decoration: BoxDecoration(
          color: scheme.surface,
          border: Border(top: BorderSide(color: semantic.border)),
        ),
        child: Row(
          children: [
            Container(
              decoration: BoxDecoration(
                border: Border.all(color: semantic.border),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  IconButton(
                    icon: const Icon(Icons.remove_rounded, size: 18),
                    onPressed: quantity > 1 ? onDecrement : null,
                  ),
                  Text(
                    '$quantity',
                    style: AppTheme.monoStyle(
                      theme.textTheme.titleSmall,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.add_rounded, size: 18),
                    onPressed: quantity < maxQty ? onIncrement : null,
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: FilledButton.icon(
                onPressed: canAdd ? onAddToCart : null,
                icon: const Icon(Icons.add_shopping_cart_rounded),
                label: Text(
                  !product.isPubliclyAvailable
                      ? l10n.productUnavailable
                      : (variant == null || !variant!.isInStock)
                          ? l10n.productDetailOutOfStock
                          : l10n.productDetailAddToCart,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
