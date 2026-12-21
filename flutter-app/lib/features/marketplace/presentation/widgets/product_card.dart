import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/marketplace_channel.dart';
import '../../../../core/widgets/app_network_image.dart';
import '../../../app_config/presentation/cubit/app_config_cubit.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../cart_checkout/presentation/bloc/cart_bloc.dart';
import '../../domain/entities/catalog_entities.dart';
import '../cubit/compare_cubit.dart';
import '../cubit/wishlist_cubit.dart';

part 'product_card_image_header.dart';
part 'product_card_fulfillment_strip.dart';
part 'product_card_price_row.dart';

/// Conversion-engineered product card: floating wishlist & compare controls
/// with active indicators, genuine discount badge, tinted fulfillment strip,
/// store attribution, themed price, and one-tap Quick Add.
class ProductCard extends StatefulWidget {
  final ProductItem product;
  final Color? accentColor;
  final Color? onAccentColor;
  final Color? pastelTint;
  final VoidCallback? onQuickAdd;

  const ProductCard({
    super.key,
    required this.product,
    this.accentColor,
    this.onAccentColor,
    this.pastelTint,
    this.onQuickAdd,
  });

  @override
  State<ProductCard> createState() => _ProductCardState();
}

class _ProductCardState extends State<ProductCard> {
  bool _adding = false;

  Future<void> _handleQuickAdd() async {
    if (widget.onQuickAdd != null) {
      widget.onQuickAdd!();
      return;
    }
    final variant = widget.product.defaultVariant;
    if (variant == null || !variant.isInStock || _adding) return;

    final isAuthed = context.read<AuthBloc>().state.isAuthenticated;
    final guestCartAllowed = context
        .read<AppConfigCubit>()
        .state
        .config
        .featureFlags
        .guestCart;
    if (!isAuthed && !guestCartAllowed) {
      unawaited(context.push(RouteNames.login));
      return;
    }

    setState(() => _adding = true);
    final completer = Completer<Failure?>();
    context.read<CartBloc>().add(
          CartItemAdded(
            variantId: variant.id,
            quantity: 1,
            completer: completer,
          ),
        );
    final failure = await completer.future;
    if (!mounted) return;
    setState(() => _adding = false);

    if (failure != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, failure))),
      );
      return;
    }

    final l10n = AppLocalizations.of(context);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          duration: const Duration(seconds: 2),
          content: Text(l10n.productAddedToCart(widget.product.title)),
          action: SnackBarAction(
            label: l10n.productViewCart,
            onPressed: () {
              if (!mounted) return;
              context.go(RouteNames.buyerCart);
            },
          ),
        ),
      );
  }

  Future<void> _handleCompareToggle(BuildContext ctx) async {
    final cubit = ctx.read<CompareCubit>();
    final wasInList = cubit.state.contains(widget.product.id);
    final wasFull = !wasInList && cubit.state.productIds.length >= 4;
    final l10n = AppLocalizations.of(ctx);

    if (wasFull) {
      ScaffoldMessenger.of(ctx)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            duration: const Duration(seconds: 2),
            content: Text(l10n.productCompareListFull),
            action: SnackBarAction(
              label: l10n.marketplaceCompareTooltip,
              onPressed: () {
                if (!ctx.mounted) return;
                ctx.push(RouteNames.compare);
              },
            ),
          ),
        );
      return;
    }

    await cubit.toggle(widget.product.id);
    if (!ctx.mounted) return;
    final count = cubit.state.productIds.length;
    ScaffoldMessenger.of(ctx)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          duration: const Duration(seconds: 2),
          content: Text(
            wasInList
                ? l10n.productRemovedFromCompare
                : l10n.productAddedToCompare(count),
          ),
          action: count > 0
              ? SnackBarAction(
                  label: l10n.marketplaceCompareTooltip,
                  onPressed: () {
                    if (!ctx.mounted) return;
                    ctx.push(RouteNames.compare);
                  },
                )
              : null,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final product = widget.product;
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final semantic = context.semanticColors;
    final channel = widget.accentColor == null || widget.pastelTint == null
        ? context.watch<MarketplaceChannelCubit>().state
        : null;
    final accent = widget.accentColor ?? channel!.primary;
    final onAccent = widget.onAccentColor ?? Colors.white;
    final cardBg = theme.cardTheme.color ??
        (isDark ? const Color(0xFF141417) : Colors.white);
    final stripBg = widget.pastelTint ??
        (isDark ? accent.withValues(alpha: 0.14) : channel!.pastelSurface);

    final compareAt = product.displayCompareAtPrice;
    final hasDiscount = compareAt != null &&
        compareAt > product.displayPrice &&
        compareAt.cents > 0;
    final discountPct = hasDiscount
        ? (((compareAt.cents - product.displayPrice.cents) * 100) /
                compareAt.cents)
            .round()
        : 0;

    final isAvailable = product.isPubliclyAvailable;
    final canQuickAdd = isAvailable && product.isInStock;
    final showStrip = (isAvailable && !product.isInStock) ||
        product.fastDelivery ||
        product.freeShipping ||
        product.avgRating > 0;

    return Material(
      color: cardBg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: semantic.border.withValues(alpha: isDark ? 0.9 : 0.78),
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: isAvailable
            ? () => context.push(RouteNames.productDetailPath(product.id))
            : null,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: _ProductCardImageHeader(
                product: product,
                accent: accent,
                onAccent: onAccent,
                isDark: isDark,
                isAvailable: isAvailable,
                hasDiscount: hasDiscount,
                discountPct: discountPct,
                onCompareTap: _handleCompareToggle,
              ),
            ),
            if (showStrip)
              _ProductCardFulfillmentStrip(
                product: product,
                isAvailable: isAvailable,
                stripBg: stripBg,
              ),
            Padding(
              padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (product.vendor != null) ...[
                    Row(
                      children: [
                        Icon(
                          Icons.storefront_rounded,
                          size: 12,
                          color: accent,
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            product.vendor!.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w600,
                              color: semantic.mutedForeground,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 3),
                  ],
                  Text(
                    product.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                      fontSize: 13,
                      height: 1.25,
                    ),
                  ),
                  const SizedBox(height: 8),
                  _ProductCardPriceRow(
                    product: product,
                    accent: accent,
                    onAccent: onAccent,
                    hasDiscount: hasDiscount,
                    canQuickAdd: canQuickAdd,
                    isAdding: _adding,
                    onQuickAdd: _handleQuickAdd,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
