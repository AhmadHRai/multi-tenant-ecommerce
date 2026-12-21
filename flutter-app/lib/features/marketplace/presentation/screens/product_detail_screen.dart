import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/error/failures.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../app_config/presentation/cubit/app_config_cubit.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../../../cart_checkout/presentation/bloc/cart_bloc.dart';
import '../../domain/entities/catalog_entities.dart';
import '../cubit/compare_cubit.dart';
import '../cubit/product_detail_cubit.dart';
import '../cubit/wishlist_cubit.dart';
import '../widgets/product_detail_gallery.dart';
import '../widgets/product_detail_info_section.dart';
import '../widgets/product_detail_purchase_bar.dart';
import '../widgets/product_detail_reviews_section.dart';

class ProductDetailScreen extends StatelessWidget {
  final String productId;
  final Future<bool> Function(String variantId, int quantity)? onAddToCart;

  const ProductDetailScreen({
    super.key,
    required this.productId,
    this.onAddToCart,
  });

  @override
  Widget build(BuildContext context) {
    final authed = context.read<AuthBloc>().state.isAuthenticated;
    return BlocProvider<ProductDetailCubit>(
      create: (_) => sl<ProductDetailCubit>()
        ..load(productId, isAuthenticated: authed),
      child: _ProductDetailView(productId: productId),
    );
  }
}

class _ProductDetailView extends StatefulWidget {
  final String productId;

  const _ProductDetailView({required this.productId});

  @override
  State<_ProductDetailView> createState() => _ProductDetailViewState();
}

class _ProductDetailViewState extends State<_ProductDetailView> {
  late final PageController _pageController;

  @override
  void initState() {
    super.initState();
    _pageController = PageController();
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  Future<void> _handleAddToCart(ProductDetailState state) async {
    final variant = state.selectedVariant;
    if (variant == null || !variant.isInStock) return;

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

    final cubit = context.read<ProductDetailCubit>()..setAddingToCart(true);
    final completer = Completer<Failure?>();
    context.read<CartBloc>().add(
          CartItemAdded(
            variantId: variant.id,
            quantity: state.quantity,
            completer: completer,
          ),
        );
    final failure = await completer.future;
    if (!mounted) return;
    cubit.setAddingToCart(false);

    if (failure != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(presentFailure(context, failure))),
      );
      return;
    }

    final l10n = AppLocalizations.of(context);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(l10n.productDetailAddedToCart),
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

  Future<void> _handleCompareToggle(
    BuildContext ctx,
    ProductItem product,
  ) async {
    final cubit = ctx.read<CompareCubit>();
    final l10n = AppLocalizations.of(ctx);
    final wasIn = cubit.state.contains(product.id);
    if (!wasIn && cubit.state.productIds.length >= 4) {
      ScaffoldMessenger.of(ctx)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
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
    await cubit.toggle(product.id);
    if (!ctx.mounted) return;
    final count = cubit.state.productIds.length;
    ScaffoldMessenger.of(ctx)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          duration: const Duration(seconds: 2),
          content: Text(
            wasIn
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
    final l10n = AppLocalizations.of(context);
    return BlocBuilder<ProductDetailCubit, ProductDetailState>(
      builder: (context, state) {
        if (state.isLoading) {
          return Scaffold(
            appBar: AppBar(),
            body: ListView(
              padding: const EdgeInsets.all(16),
              children: const [
                ShimmerBox(height: 300, borderRadius: 16),
                SizedBox(height: 16),
                ShimmerBox(width: 120, height: 14),
                SizedBox(height: 10),
                ShimmerBox(height: 24),
                SizedBox(height: 12),
                ShimmerBox(width: 140, height: 22),
              ],
            ),
          );
        }
        if (state.failure != null || state.product == null) {
          final authed = context.read<AuthBloc>().state.isAuthenticated;
          return Scaffold(
            appBar: AppBar(),
            body: ErrorView(
              message: state.failure != null
                  ? presentFailure(context, state.failure!)
                  : l10n.productDetailNotFound,
              onRetry: () => context
                  .read<ProductDetailCubit>()
                  .load(widget.productId, isAuthenticated: authed),
            ),
          );
        }

        final product = state.product!;
        final variant = state.selectedVariant;
        final scheme = Theme.of(context).colorScheme;
        final maxQty = (variant != null && variant.trackInventory)
            ? (variant.stock > 0 ? variant.stock : 1)
            : 99;

        return Scaffold(
          appBar: AppBar(
            actions: [
              BlocBuilder<WishlistCubit, WishlistState>(
                builder: (ctx, wish) {
                  final saved = wish.contains(product.id);
                  return IconButton(
                    icon: Icon(
                      saved
                          ? Icons.favorite_rounded
                          : Icons.favorite_border_rounded,
                      color: saved ? scheme.error : null,
                    ),
                    onPressed: () {
                      if (!ctx.read<AuthBloc>().state.isAuthenticated) {
                        ctx.push(RouteNames.login);
                        return;
                      }
                      ctx.read<WishlistCubit>().toggle(product);
                    },
                  );
                },
              ),
              BlocBuilder<CompareCubit, CompareState>(
                builder: (ctx, cmp) {
                  final compared = cmp.contains(product.id);
                  return IconButton(
                    tooltip: compared
                        ? l10n.productDetailInCompareTooltip
                        : l10n.productDetailAddCompareTooltip,
                    icon: Container(
                      padding: const EdgeInsets.all(6),
                      decoration: compared
                          ? BoxDecoration(
                              color: scheme.secondary.withValues(alpha: 0.16),
                              borderRadius: BorderRadius.circular(10),
                            )
                          : null,
                      child: Icon(
                        compared
                            ? Icons.check_circle_rounded
                            : Icons.compare_arrows_rounded,
                        color: compared ? scheme.secondary : null,
                      ),
                    ),
                    onPressed: () => _handleCompareToggle(ctx, product),
                  );
                },
              ),
            ],
          ),
          bottomNavigationBar: ProductDetailPurchaseBar(
            product: product,
            variant: variant,
            quantity: state.quantity,
            maxQty: maxQty,
            isAddingToCart: state.isAddingToCart,
            onDecrement: () => context
                .read<ProductDetailCubit>()
                .setQuantity(state.quantity - 1),
            onIncrement: () => context
                .read<ProductDetailCubit>()
                .setQuantity(state.quantity + 1),
            onAddToCart: () => _handleAddToCart(state),
          ),
          body: ListView(
            padding: const EdgeInsets.only(bottom: 32),
            children: [
              ProductDetailGallery(
                images: state.activeImages,
                imageIndex: state.imageIndex,
                pageController: _pageController,
                onPageChanged: (idx) =>
                    context.read<ProductDetailCubit>().setImageIndex(idx),
              ),
              Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ProductDetailInfoSection(
                      product: product,
                      variant: variant,
                      attributeOptions: state.attributeOptions,
                      onSelectAttribute: (key, val) {
                        context
                            .read<ProductDetailCubit>()
                            .selectAttribute(key, val);
                        if (_pageController.hasClients) {
                          _pageController.jumpToPage(0);
                        }
                      },
                    ),
                    const SizedBox(height: 16),
                    ProductDetailReviewsSection(
                      product: product,
                      reviews: state.reviews,
                      eligibility: state.eligibility,
                      onWriteOrEdit: () => showProductReviewSheet(
                        context,
                        product: product,
                        eligibility: state.eligibility,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
