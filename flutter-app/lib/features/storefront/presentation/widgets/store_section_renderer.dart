import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/widgets/app_network_image.dart';
import '../../../marketplace/presentation/widgets/product_card.dart';
import '../../domain/entities/storefront_entities.dart';

/// Native Flutter renderer for all 8 `StoreSectionType` values from `nestjs-api`.
class StoreSectionRenderer extends StatelessWidget {
  final StoreSectionItem section;
  final VoidCallback? onBrowseAll;

  const StoreSectionRenderer({
    super.key,
    required this.section,
    this.onBrowseAll,
  });

  @override
  Widget build(BuildContext context) {
    switch (section.type) {
      case 'hero':
        return _HeroSection(section: section, onAction: onBrowseAll);
      case 'banner':
        return _BannerSection(section: section, onAction: onBrowseAll);
      case 'rich_text':
        return _RichTextSection(section: section);
      case 'category_showcase':
        return _CategoryShowcaseSection(section: section);
      case 'testimonials':
        return _TestimonialsSection(section: section);
      case 'hot_deals':
      case 'new_arrivals':
      case 'product_shelf':
      default:
        return _ProductShelfSection(section: section);
    }
  }
}

class _HeroSection extends StatelessWidget {
  final StoreSectionItem section;
  final VoidCallback? onAction;

  const _HeroSection({required this.section, this.onAction});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final headline = section.config['title']?.toString() ??
        section.config['headline']?.toString() ??
        section.title ??
        'Welcome to our store';
    final subtitle = section.config['subtitle']?.toString() ?? '';
    final ctaLabel = section.config['ctaText']?.toString() ??
        section.config['ctaLabel']?.toString() ??
        'Shop now';
    final imageUrl = section.config['backgroundImageUrl']?.toString() ??
        section.config['imageUrl']?.toString();

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(18),
        child: Container(
          decoration: BoxDecoration(
            color: scheme.primary,
          ),
          child: Stack(
            children: [
              if (imageUrl != null && imageUrl.isNotEmpty)
                Positioned.fill(
                  child: Opacity(
                    opacity: 0.25,
                    child: AppNetworkImage(url: imageUrl, fit: BoxFit.cover),
                  ),
                ),
              Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      headline,
                      style: theme.textTheme.headlineSmall?.copyWith(
                        color: scheme.onPrimary,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    if (subtitle.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(
                        subtitle,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: scheme.onPrimary.withValues(alpha: 0.9),
                        ),
                      ),
                    ],
                    const SizedBox(height: 16),
                    FilledButton(
                      style: FilledButton.styleFrom(
                        backgroundColor: scheme.surface,
                        foregroundColor: scheme.onSurface,
                      ),
                      onPressed: onAction,
                      child: Text(ctaLabel),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _BannerSection extends StatelessWidget {
  final StoreSectionItem section;
  final VoidCallback? onAction;

  const _BannerSection({required this.section, this.onAction});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final imageUrl = section.config['imageUrl']?.toString();
    if (imageUrl != null && imageUrl.isNotEmpty) {
      final fit = section.config['objectFit']?.toString() == 'contain'
          ? BoxFit.contain
          : BoxFit.cover;
      final altText =
          section.config['altText']?.toString() ?? section.title ?? 'Banner';
      return Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        child: Semantics(
          label: altText,
          image: true,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(14),
            child: InkWell(
              onTap: onAction,
              child: SizedBox(
                height: 160,
                width: double.infinity,
                child: AppNetworkImage(url: imageUrl, fit: fit),
              ),
            ),
          ),
        ),
      );
    }

    final title = section.config['title']?.toString() ??
        section.config['headline']?.toString() ??
        section.title ??
        'Promotion';
    final text = section.config['subtitle']?.toString() ??
        section.config['text']?.toString() ??
        '';

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Card(
        color: scheme.secondary,
        child: InkWell(
          borderRadius: BorderRadius.circular(14),
          onTap: onAction,
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: theme.textTheme.titleMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                          color: scheme.onSecondary,
                        ),
                      ),
                      if (text.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Text(
                          text,
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: scheme.onSecondary,
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                Icon(Icons.arrow_forward_rounded, color: scheme.onSecondary),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _RichTextSection extends StatelessWidget {
  final StoreSectionItem section;

  const _RichTextSection({required this.section});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final body = section.config['content']?.toString() ??
        section.config['body']?.toString() ??
        '';
    if (body.trim().isEmpty && (section.title ?? '').isEmpty) {
      return const SizedBox.shrink();
    }
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (section.title != null && section.title!.isNotEmpty) ...[
                Text(
                  section.title!,
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 8),
              ],
              Text(body, style: theme.textTheme.bodyMedium),
            ],
          ),
        ),
      ),
    );
  }
}

class _CategoryShowcaseSection extends StatelessWidget {
  final StoreSectionItem section;

  const _CategoryShowcaseSection({required this.section});

  @override
  Widget build(BuildContext context) {
    if (section.resolvedCategories.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Text(
              section.title ?? 'Shop by Category',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 44,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemCount: section.resolvedCategories.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (_, index) {
                final cat = section.resolvedCategories[index];
                return ActionChip(
                  label: Text(cat.name),
                  onPressed: () => context.go(
                    '${RouteNames.buyerBrowse}?category=${Uri.encodeComponent(cat.slug)}&vendorId=${Uri.encodeComponent(section.vendorId)}',
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _TestimonialsSection extends StatelessWidget {
  final StoreSectionItem section;

  const _TestimonialsSection({required this.section});

  @override
  Widget build(BuildContext context) {
    if (section.resolvedTestimonials.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Text(
              section.title ?? 'Customer Reviews',
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 150,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemCount: section.resolvedTestimonials.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (_, index) {
                final t = section.resolvedTestimonials[index];
                return SizedBox(
                  width: 260,
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.all(14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: List.generate(
                              5,
                              (i) => Icon(
                                i < t.rating
                                    ? Icons.star_rounded
                                    : Icons.star_border_rounded,
                                size: 16,
                                color: Colors.amber.shade700,
                              ),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Expanded(
                            child: Text(
                              t.body ?? t.title ?? '',
                              maxLines: 3,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.bodySmall,
                            ),
                          ),
                          Text(
                            '${t.userName} · ${t.productTitle}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.labelSmall?.copyWith(
                              color: theme.colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class _ProductShelfSection extends StatelessWidget {
  final StoreSectionItem section;

  const _ProductShelfSection({required this.section});

  @override
  Widget build(BuildContext context) {
    final products = section.type == 'hot_deals'
        ? section.resolvedProducts
            .where((p) => p.variants.isEmpty || p.hasGenuineDiscount)
            .toList(growable: false)
        : section.resolvedProducts;
    if (products.isEmpty) return const SizedBox.shrink();

    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Text(
              section.title ??
                  (section.type == 'hot_deals'
                      ? 'Hot Deals'
                      : section.type == 'new_arrivals'
                          ? 'New Arrivals'
                          : 'Featured Products'),
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 274,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              scrollDirection: Axis.horizontal,
              itemCount: products.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (_, index) => SizedBox(
                width: 175,
                child: ProductCard(
                  product: products[index],
                  accentColor: scheme.primary,
                  onAccentColor: scheme.onPrimary,
                  pastelTint: scheme.surfaceContainerHighest,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
