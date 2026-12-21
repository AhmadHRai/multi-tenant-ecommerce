import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/widgets/app_network_image.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/price_display.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../domain/entities/cart_entities.dart';
import '../bloc/cart_bloc.dart';

class CartScreen extends StatefulWidget {
  const CartScreen({super.key});

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  final Map<String, TextEditingController> _couponControllers = {};

  @override
  void initState() {
    super.initState();
    context.read<CartBloc>().add(const CartLoaded());
  }

  @override
  void dispose() {
    for (final c in _couponControllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  TextEditingController _controllerFor(String vendorId) {
    return _couponControllers.putIfAbsent(
      vendorId,
      () => TextEditingController(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final l10n = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.navBuyerCart)),
      body: BlocConsumer<CartBloc, CartState>(
        listenWhen: (prev, next) =>
            prev.failure != next.failure && next.failure != null,
        listener: (context, state) {
          if (state.failure != null) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(presentFailure(context, state.failure!))),
            );
          }
        },
        builder: (context, state) {
          if (state.isLoading && state.items.isEmpty) {
            return const Center(child: CircularProgressIndicator());
          }
          if (state.items.isEmpty) {
            return EmptyState(
              icon: Icons.shopping_bag_outlined,
              title: l10n.cartEmptyTitle,
              subtitle: l10n.cartEmptySubtitle,
              actionLabel: l10n.cartBrowseProducts,
              onAction: () => context.go(RouteNames.buyerBrowse),
            );
          }

          final groups = state.vendorGroups;
          final totals = state.totals;

          return Column(
            children: [
              Expanded(
                child: RefreshIndicator(
                  onRefresh: () async =>
                      context.read<CartBloc>().add(const CartLoaded()),
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      for (final group in groups)
                        _VendorCartCard(
                          group: group,
                          couponController: _controllerFor(group.vendorId),
                        ),
                      if (totals.blockers.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Card(
                          color: scheme.errorContainer,
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  l10n.cartResolveBlockers,
                                  style: theme.textTheme.titleSmall?.copyWith(
                                    color: scheme.onErrorContainer,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                                const SizedBox(height: 6),
                                for (final b in totals.blockers)
                                  Text(
                                    '• $b',
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: scheme.onErrorContainer,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              SafeArea(
                child: Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: scheme.surface,
                    border: Border(
                      top: BorderSide(color: scheme.outlineVariant),
                    ),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      _SummaryRow(
                        l10n.summarySubtotal,
                        totals.subtotal.format(),
                      ),
                      _SummaryRow(
                        l10n.summaryShipping,
                        totals.shipping.format(),
                      ),
                      if (totals.discount.cents > 0)
                        _SummaryRow(
                          l10n.cartDiscounts,
                          '-${totals.discount.format()}',
                          highlightColor: Colors.green.shade700,
                        ),
                      const Divider(height: 16),
                      _SummaryRow(
                        l10n.summaryTotal,
                        totals.total.format(),
                        isBold: true,
                      ),
                      const SizedBox(height: 12),
                      SizedBox(
                        width: double.infinity,
                        height: 48,
                        child: FilledButton(
                          onPressed: totals.canCheckout
                              ? () {
                                  if (!context
                                      .read<AuthBloc>()
                                      .state
                                      .isAuthenticated) {
                                    context.push(
                                      '${RouteNames.login}?redirect=${Uri.encodeComponent(RouteNames.checkout)}',
                                    );
                                    return;
                                  }
                                  context.push(RouteNames.checkout);
                                }
                              : null,
                          child: Text(
                            l10n.cartProceedToCheckout(totals.totalItemCount),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _VendorCartCard extends StatelessWidget {
  final VendorCartGroup group;
  final TextEditingController couponController;

  const _VendorCartCard({
    required this.group,
    required this.couponController,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final l10n = AppLocalizations.of(context);

    return Card(
      margin: const EdgeInsets.only(bottom: 14),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.store_rounded, size: 18),
                const SizedBox(width: 6),
                Expanded(
                  child: InkWell(
                    onTap: () => context.push(
                      RouteNames.vendorStorefrontPath(group.vendorSlug),
                    ),
                    child: Text(
                      group.vendorName,
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
                Text(
                  l10n.cartVendorShipping(group.shippingFee.format()),
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: scheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
            const Divider(height: 18),
            for (final item in group.items) ...[
              Builder(
                builder: (context) {
                  final itemUnavailable =
                      item.isProductUnavailable || item.isVendorUnavailable;
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      AppNetworkImage(
                        url: item.imageUrl,
                        width: 64,
                        height: 64,
                        borderRadius: BorderRadius.circular(10),
                        memCacheWidth: 200,
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  child: Text(
                                    item.productTitle,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style:
                                        theme.textTheme.bodyMedium?.copyWith(
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                                if (itemUnavailable) ...[
                                  const SizedBox(width: 8),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 3,
                                    ),
                                    decoration: BoxDecoration(
                                      color: scheme.errorContainer,
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      l10n.productUnavailable,
                                      style:
                                          theme.textTheme.labelSmall?.copyWith(
                                        color: scheme.onErrorContainer,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                            const SizedBox(height: 2),
                            Text(
                              l10n.cartItemSku(item.sku),
                              style: theme.textTheme.labelSmall?.copyWith(
                                color: scheme.onSurfaceVariant,
                              ),
                            ),
                            const SizedBox(height: 4),
                            PriceDisplay(price: item.currentPrice),
                            if (item.hasPriceChanged)
                              Text(
                                l10n.cartPriceChangedFrom(
                                  item.priceAtAdd.format(),
                                ),
                                style: theme.textTheme.labelSmall?.copyWith(
                                  color: Colors.amber.shade800,
                                ),
                              ),
                            const SizedBox(height: 6),
                            Row(
                              children: [
                                IconButton.outlined(
                                  iconSize: 16,
                                  visualDensity: VisualDensity.compact,
                                  icon: const Icon(Icons.remove_rounded),
                                  onPressed: itemUnavailable
                                      ? null
                                      : () => context.read<CartBloc>().add(
                                            CartItemQuantityUpdated(
                                              itemId: item.id,
                                              quantity: item.quantity - 1,
                                            ),
                                          ),
                                ),
                                Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                  ),
                                  child: Text('${item.quantity}'),
                                ),
                                IconButton.outlined(
                                  iconSize: 16,
                                  visualDensity: VisualDensity.compact,
                                  icon: const Icon(Icons.add_rounded),
                                  onPressed: (!itemUnavailable &&
                                          (!item.trackInventory ||
                                              item.quantity <
                                                  item.availableStock))
                                      ? () => context.read<CartBloc>().add(
                                            CartItemQuantityUpdated(
                                              itemId: item.id,
                                              quantity: item.quantity + 1,
                                            ),
                                          )
                                      : null,
                                ),
                                const Spacer(),
                                IconButton(
                                  icon: Icon(
                                    Icons.delete_outline_rounded,
                                    color: scheme.error,
                                  ),
                                  onPressed: () => context
                                      .read<CartBloc>()
                                      .add(CartItemRemoved(item.id)),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  );
                },
              ),
              const SizedBox(height: 12),
            ],
            if (group.coupon != null)
              InputChip(
                avatar: const Icon(Icons.local_offer_outlined, size: 16),
                label: Text(
                  '${group.coupon!.code} (-${group.discount.format()})',
                ),
                onDeleted: () => context
                    .read<CartBloc>()
                    .add(CartCouponRemoved(group.vendorId)),
              )
            else
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: couponController,
                      enabled: group.vendorStatus == 'active',
                      textCapitalization: TextCapitalization.characters,
                      decoration: InputDecoration(
                        hintText: group.vendorStatus == 'active'
                            ? l10n.cartCouponHint
                            : l10n.cartVendorUnavailableHint,
                        isDense: true,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  OutlinedButton(
                    onPressed: group.vendorStatus == 'active'
                        ? () {
                            final code = couponController.text.trim();
                            if (code.isEmpty) return;
                            context.read<CartBloc>().add(
                                  CartCouponApplied(
                                    vendorId: group.vendorId,
                                    code: code,
                                  ),
                                );
                          }
                        : null,
                    child: Text(l10n.commonApply),
                  ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

class _SummaryRow extends StatelessWidget {
  final String label;
  final String value;
  final bool isBold;
  final Color? highlightColor;

  const _SummaryRow(
    this.label,
    this.value, {
    this.isBold = false,
    this.highlightColor,
  });

  @override
  Widget build(BuildContext context) {
    final style = isBold
        ? Theme.of(context)
            .textTheme
            .titleMedium
            ?.copyWith(fontWeight: FontWeight.w700)
        : Theme.of(context).textTheme.bodyMedium;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          Text(label, style: style),
          const Spacer(),
          Text(
            value,
            style: style?.copyWith(color: highlightColor),
          ),
        ],
      ),
    );
  }
}
