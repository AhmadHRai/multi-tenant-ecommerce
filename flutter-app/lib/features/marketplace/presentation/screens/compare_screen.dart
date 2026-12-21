import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/widgets/app_network_image.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../domain/entities/catalog_entities.dart';
import '../cubit/compare_cubit.dart';

class CompareScreen extends StatefulWidget {
  const CompareScreen({super.key});

  @override
  State<CompareScreen> createState() => _CompareScreenState();
}

class _CompareScreenState extends State<CompareScreen> {
  @override
  void initState() {
    super.initState();
    context.read<CompareCubit>().loadProducts();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final semantic = context.semanticColors;

    return BlocBuilder<CompareCubit, CompareState>(
      builder: (context, state) {
        final products = state.products;

        return Scaffold(
          appBar: AppBar(
            title: Text(
              products.isEmpty
                  ? 'Compare Products'
                  : 'Compare (${products.length}/4)',
            ),
            actions: [
              if (products.isNotEmpty)
                TextButton(
                  onPressed: () => context.read<CompareCubit>().clear(),
                  child: const Text('Clear all'),
                ),
            ],
          ),
          body: state.isLoading
              ? const SkeletonProductGrid(itemCount: 2)
              : products.isEmpty
                  ? EmptyState(
                      icon: Icons.compare_arrows_rounded,
                      title: 'Nothing to compare yet',
                      subtitle:
                          'Tap the compare icon on up to 4 products to compare specs, prices, and ratings side by side.',
                      actionLabel: 'Browse products',
                      onAction: () => context.go(RouteNames.buyerBrowse),
                    )
                  : _CompareMatrixView(
                      products: products,
                      scheme: scheme,
                      semantic: semantic,
                    ),
        );
      },
    );
  }
}

class _CompareMatrixView extends StatelessWidget {
  final List<ProductItem> products;
  final ColorScheme scheme;
  final AppSemanticColors semantic;

  const _CompareMatrixView({
    required this.products,
    required this.scheme,
    required this.semantic,
  });

  static const double _labelColWidth = 104;
  static const double _productColWidth = 172;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;

    // Collect union of all variant attribute keys across compared products.
    final attrKeys = <String>{};
    for (final p in products) {
      final attrs = p.defaultVariant?.attributes ?? const <String, String>{};
      attrKeys.addAll(attrs.keys);
    }
    final orderedAttrs = attrKeys.toList(growable: false);

    // Find best (lowest) price and highest rating for winner highlights.
    int? lowestPriceCents;
    double highestRating = 0;
    for (final p in products) {
      final c = p.displayPrice.cents;
      if (lowestPriceCents == null || c < lowestPriceCents) {
        lowestPriceCents = c;
      }
      if (p.avgRating > highestRating) {
        highestRating = p.avgRating;
      }
    }

    // Add 2px to account for the outer Container's 1px left + 1px right border.
    final totalWidth = _labelColWidth + products.length * _productColWidth + 2;

    return SingleChildScrollView(
      padding: const EdgeInsets.only(bottom: 32),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
        child: SizedBox(
          width: totalWidth,
          child: Container(
            decoration: BoxDecoration(
              color: isDark ? const Color(0xFF111113) : Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: semantic.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // ── Top Product Header Cards Row ──
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SizedBox(
                      width: _labelColWidth,
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Text(
                          'Products',
                          style: theme.textTheme.labelMedium?.copyWith(
                            color: semantic.mutedForeground,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),
                    for (final p in products)
                      Container(
                        width: _productColWidth,
                        decoration: BoxDecoration(
                          border: BorderDirectional(
                            start: BorderSide(color: semantic.border),
                          ),
                        ),
                        padding: const EdgeInsets.all(10),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Stack(
                              children: [
                                ClipRRect(
                                  borderRadius: BorderRadius.circular(12),
                                  child: AspectRatio(
                                    aspectRatio: 1.1,
                                    child: AppNetworkImage(
                                      url: p.primaryImageUrl,
                                      fit: BoxFit.cover,
                                      memCacheWidth: 340,
                                    ),
                                  ),
                                ),
                                PositionedDirectional(
                                  end: 6,
                                  top: 6,
                                  child: Material(
                                    color: Colors.black.withValues(alpha: 0.65),
                                    shape: const CircleBorder(),
                                    child: InkWell(
                                      customBorder: const CircleBorder(),
                                      onTap: () => context
                                          .read<CompareCubit>()
                                          .toggle(p.id),
                                      child: const Padding(
                                        padding: EdgeInsets.all(5),
                                        child: Icon(
                                          Icons.close_rounded,
                                          size: 15,
                                          color: Colors.white,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              p.title,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.bodySmall?.copyWith(
                                fontWeight: FontWeight.w700,
                                height: 1.25,
                              ),
                            ),
                            const SizedBox(height: 8),
                            SizedBox(
                              height: 36,
                              child: FilledButton(
                                style: FilledButton.styleFrom(
                                  padding: EdgeInsets.zero,
                                  minimumSize: const Size(0, 36),
                                ),
                                onPressed: () => context.push(
                                  RouteNames.productDetailPath(p.id),
                                ),
                                child: const Text(
                                  'View Product',
                                  style: TextStyle(fontSize: 12),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),

                // ── Aligned Comparison Spec Rows ──
                _MatrixRow(
                  label: 'Price',
                  striped: true,
                  semantic: semantic,
                  cells: products.map((p) {
                    final isBest = products.length > 1 &&
                        lowestPriceCents != null &&
                        p.displayPrice.cents == lowestPriceCents;
                    final compareAt = p.displayCompareAtPrice;
                    final hasDisc =
                        compareAt != null && compareAt > p.displayPrice;
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          p.displayPrice.format(),
                          style: AppTheme.monoStyle(
                            theme.textTheme.titleSmall,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        if (hasDisc)
                          Text(
                            compareAt.format(),
                            style: AppTheme.monoStyle(
                              theme.textTheme.labelSmall,
                            ).copyWith(
                              color: semantic.mutedForeground,
                              decoration: TextDecoration.lineThrough,
                            ),
                          ),
                        if (isBest) ...[
                          const SizedBox(height: 4),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: semantic.successContainer,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              'Best price',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                color: semantic.onSuccessContainer,
                              ),
                            ),
                          ),
                        ],
                      ],
                    );
                  }).toList(growable: false),
                ),

                _MatrixRow(
                  label: 'Rating',
                  striped: false,
                  semantic: semantic,
                  cells: products.map((p) {
                    if (p.reviewCount == 0 && p.avgRating == 0) {
                      return Text(
                        'No ratings yet',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: semantic.mutedForeground,
                        ),
                      );
                    }
                    final isTop = products.length > 1 &&
                        highestRating > 0 &&
                        p.avgRating == highestRating;
                    return Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.star_rounded,
                          size: 16,
                          color: Colors.amber.shade700,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          p.avgRating.toStringAsFixed(1),
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: isTop ? semantic.success : null,
                          ),
                        ),
                        if (p.reviewCount > 0) ...[
                          const SizedBox(width: 3),
                          Text(
                            '(${p.reviewCount})',
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: semantic.mutedForeground,
                            ),
                          ),
                        ],
                      ],
                    );
                  }).toList(growable: false),
                ),

                _MatrixRow(
                  label: 'Stock',
                  striped: true,
                  semantic: semantic,
                  cells: products.map((p) {
                    return Text(
                      p.isInStock ? 'In stock (${p.totalStock})' : 'Out of stock',
                      style: theme.textTheme.bodySmall?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: p.isInStock ? semantic.success : scheme.error,
                      ),
                    );
                  }).toList(growable: false),
                ),

                _MatrixRow(
                  label: 'Store',
                  striped: false,
                  semantic: semantic,
                  cells: products.map((p) {
                    return Text(
                      p.vendor?.name ?? '—',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodySmall?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    );
                  }).toList(growable: false),
                ),

                // Union of all attribute keys aligned row-by-row
                for (var i = 0; i < orderedAttrs.length; i++)
                  _MatrixRow(
                    label: orderedAttrs[i],
                    striped: i.isEven,
                    semantic: semantic,
                    cells: products.map((p) {
                      final val = p.defaultVariant?.attributes[orderedAttrs[i]];
                      return Text(
                        (val != null && val.trim().isNotEmpty) ? val : '—',
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: (val != null && val.trim().isNotEmpty)
                              ? null
                              : semantic.mutedForeground,
                          fontWeight: (val != null && val.trim().isNotEmpty)
                              ? FontWeight.w600
                              : FontWeight.w400,
                        ),
                      );
                    }).toList(growable: false),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _MatrixRow extends StatelessWidget {
  final String label;
  final bool striped;
  final AppSemanticColors semantic;
  final List<Widget> cells;

  const _MatrixRow({
    required this.label,
    required this.striped,
    required this.semantic,
    required this.cells,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      decoration: BoxDecoration(
        color: striped ? semantic.subtleSurface.withValues(alpha: 0.55) : null,
        border: Border(top: BorderSide(color: semantic.border)),
      ),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SizedBox(
              width: _CompareMatrixView._labelColWidth,
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 12,
                ),
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    label,
                    style: theme.textTheme.labelMedium?.copyWith(
                      color: semantic.mutedForeground,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
            ),
            for (final cell in cells)
              Container(
                width: _CompareMatrixView._productColWidth,
                decoration: BoxDecoration(
                  border: BorderDirectional(
                    start: BorderSide(color: semantic.border),
                  ),
                ),
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 12,
                ),
                child: Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: cell,
                ),
              ),
          ],
        ),
      ),
    );
  }
}
