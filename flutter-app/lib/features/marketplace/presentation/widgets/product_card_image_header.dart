part of 'product_card.dart';

class _ProductCardImageHeader extends StatelessWidget {
  final ProductItem product;
  final Color accent;
  final Color onAccent;
  final bool isDark;
  final bool isAvailable;
  final bool hasDiscount;
  final int discountPct;
  final void Function(BuildContext ctx) onCompareTap;

  const _ProductCardImageHeader({
    required this.product,
    required this.accent,
    required this.onAccent,
    required this.isDark,
    required this.isAvailable,
    required this.hasDiscount,
    required this.discountPct,
    required this.onCompareTap,
  });

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final l10n = AppLocalizations.of(context);

    return Stack(
      fit: StackFit.expand,
      children: [
        ColoredBox(
          color: isDark
              ? scheme.surfaceContainerHighest
              : const Color(0xFFF8F8FA),
          child: AppNetworkImage(
            url: product.primaryImageUrl,
            fit: BoxFit.cover,
            memCacheWidth: 400,
          ),
        ),
        PositionedDirectional(
          start: 8,
          top: 8,
          child: Column(
            children: [
              BlocSelector<WishlistCubit, WishlistState, bool>(
                selector: (wishState) => wishState.contains(product.id),
                builder: (ctx, saved) {
                  return _OverlayActionButton(
                    isDark: isDark,
                    isActive: false,
                    activeColor: accent,
                    icon: saved
                        ? Icons.favorite_rounded
                        : Icons.favorite_border_rounded,
                    iconColor: saved
                        ? const Color(0xFFE11D48)
                        : scheme.onSurface.withValues(
                            alpha: isAvailable ? 1.0 : 0.38,
                          ),
                    onTap: (saved || isAvailable)
                        ? () {
                            if (!ctx
                                .read<AuthBloc>()
                                .state
                                .isAuthenticated) {
                              ctx.push(RouteNames.login);
                              return;
                            }
                            ctx.read<WishlistCubit>().toggle(product);
                          }
                        : () {},
                  );
                },
              ),
              if (isAvailable) ...[
                const SizedBox(height: 6),
                BlocSelector<CompareCubit, CompareState, bool>(
                  selector: (cmpState) => cmpState.contains(product.id),
                  builder: (ctx, compared) {
                    return _OverlayActionButton(
                      isDark: isDark,
                      isActive: compared,
                      activeColor: accent,
                      icon: compared
                          ? Icons.check_rounded
                          : Icons.compare_arrows_rounded,
                      iconColor: compared ? onAccent : scheme.onSurface,
                      onTap: () => onCompareTap(ctx),
                    );
                  },
                ),
              ],
            ],
          ),
        ),
        if (!isAvailable)
          PositionedDirectional(
            end: 8,
            top: 8,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: scheme.error,
                borderRadius: BorderRadius.circular(9),
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 7,
                  vertical: 4,
                ),
                child: Text(
                  l10n.productUnavailable,
                  style: TextStyle(
                    color: scheme.onError,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    height: 1.1,
                  ),
                ),
              ),
            ),
          )
        else if (hasDiscount && discountPct > 0)
          PositionedDirectional(
            end: 8,
            top: 8,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: accent,
                borderRadius: BorderRadius.circular(9),
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 7,
                  vertical: 4,
                ),
                child: Text(
                  '-$discountPct%',
                  style: TextStyle(
                    color: onAccent,
                    fontSize: 11,
                    fontWeight: FontWeight.w800,
                    height: 1.1,
                  ),
                ),
              ),
            ),
          ),
        if (isAvailable && !product.isInStock)
          PositionedDirectional(
            end: 8,
            bottom: 8,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: Colors.black.withValues(alpha: 0.74),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                l10n.productSoldOut,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 10,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
      ],
    );
  }
}

class _OverlayActionButton extends StatelessWidget {
  final bool isDark;
  final bool isActive;
  final Color activeColor;
  final IconData icon;
  final Color iconColor;
  final VoidCallback onTap;

  const _OverlayActionButton({
    required this.isDark,
    required this.isActive,
    required this.activeColor,
    required this.icon,
    required this.iconColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: isActive
          ? activeColor
          : (isDark ? const Color(0xFF18181B) : Colors.white)
              .withValues(alpha: 0.94),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: isActive
            ? BorderSide.none
            : BorderSide(
                color: isDark
                    ? Colors.white.withValues(alpha: 0.12)
                    : Colors.black.withValues(alpha: 0.08),
              ),
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(10),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(6),
          child: Icon(icon, size: 17, color: iconColor),
        ),
      ),
    );
  }
}
