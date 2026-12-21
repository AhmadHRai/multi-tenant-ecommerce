import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/vendor_themes.dart';
import '../../../../core/widgets/app_network_image.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../marketplace/presentation/widgets/product_card.dart';
import '../../domain/entities/storefront_entities.dart';
import '../cubit/storefront_cubit.dart';
import '../widgets/store_section_renderer.dart';

class VendorStorefrontScreen extends StatelessWidget {
  final String slug;

  const VendorStorefrontScreen({super.key, required this.slug});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<StorefrontCubit>(
      create: (_) => sl<StorefrontCubit>()..loadBySlug(slug),
      child: BlocBuilder<StorefrontCubit, StorefrontState>(
        builder: (context, state) {
          if (state.isLoading) {
            return const Scaffold(body: SkeletonProductGrid());
          }
          if (state.failure != null || state.vendor == null) {
            return Scaffold(
              appBar: AppBar(),
              body: ErrorView(
                message: state.failure != null
                    ? presentFailure(context, state.failure!)
                    : 'Store not found',
                onRetry: () =>
                    context.read<StorefrontCubit>().loadBySlug(slug),
              ),
            );
          }

          final vendor = state.vendor!;
          final scopedTheme = VendorThemes.buildThemeData(
            themeName: vendor.themeName,
            mode: vendor.themeMode,
            platformBrightness: Theme.of(context).brightness,
          );

          return Theme(
            data: scopedTheme,
            child: _VendorStorefrontScaffold(
              vendor: vendor,
              state: state,
            ),
          );
        },
      ),
    );
  }
}

class _VendorStorefrontScaffold extends StatelessWidget {
  final VendorStorefrontProfile vendor;
  final StorefrontState state;

  const _VendorStorefrontScaffold({
    required this.vendor,
    required this.state,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    if (!vendor.isActive) {
      return Scaffold(
        appBar: AppBar(title: Text(vendor.name)),
        body: EmptyState(
          icon: Icons.storefront_outlined,
          title: '${vendor.name} is currently unavailable',
          subtitle: 'This store is not active right now. Check back soon.',
          actionLabel: 'Back to Marketplace',
          onAction: () => context.go(RouteNames.buyerHome),
        ),
      );
    }

    final appBarBg = Color.alphaBlend(
      scheme.primary.withValues(alpha: 0.08),
      theme.scaffoldBackgroundColor,
    );
    final overlayStyle = AppTheme.overlayStyleFor(appBarBg);

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: overlayStyle,
      child: Scaffold(
        appBar: AppBar(
          backgroundColor: appBarBg,
          systemOverlayStyle: overlayStyle,
          title: Row(
          children: [
            if (vendor.logoUrl != null && vendor.logoUrl!.isNotEmpty) ...[
              AppNetworkImage(
                url: vendor.logoUrl,
                width: 28,
                height: 28,
                borderRadius: BorderRadius.circular(6),
                memCacheWidth: 120,
              ),
              const SizedBox(width: 8),
            ],
            Expanded(
              child: Text(
                vendor.name,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
        actions: [
          if ((vendor.aboutText ?? '').trim().isNotEmpty ||
              (vendor.returnPolicy ?? '').isNotEmpty ||
              (vendor.shippingPolicy ?? '').isNotEmpty)
            IconButton(
              icon: const Icon(Icons.policy_outlined),
              tooltip: 'Store Policies',
              onPressed: () => _showPoliciesSheet(context, vendor),
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () =>
            context.read<StorefrontCubit>().loadBySlug(vendor.slug),
        child: ListView(
          children: [
            if (vendor.announcementBar.enabled &&
                vendor.announcementBar.text.isNotEmpty)
              Container(
                width: double.infinity,
                color: scheme.primary,
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                child: Text(
                  vendor.announcementBar.text,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.labelMedium?.copyWith(
                    color: scheme.onPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            if (state.sections.isNotEmpty)
              ...state.sections.map(
                (section) => StoreSectionRenderer(
                  section: section,
                  onBrowseAll: () => context.go(
                    '${RouteNames.buyerBrowse}?vendorId=${Uri.encodeComponent(vendor.id)}',
                  ),
                ),
              )
            else if (state.fallbackProducts.isNotEmpty) ...[
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
                child: Text(
                  'All Products',
                  style: theme.textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                padding: const EdgeInsets.symmetric(horizontal: 16),
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  childAspectRatio: 0.62,
                ),
                itemCount: state.fallbackProducts.length,
                itemBuilder: (_, i) => ProductCard(
                  product: state.fallbackProducts[i],
                  accentColor: scheme.primary,
                  onAccentColor: scheme.onPrimary,
                  pastelTint: scheme.surfaceContainerHighest,
                ),
              ),
            ] else
              const Padding(
                padding: EdgeInsets.all(32),
                child: EmptyState(
                  icon: Icons.inventory_2_outlined,
                  title: 'No products yet',
                  subtitle: 'This store has not published any products yet.',
                ),
              ),
            if ((vendor.aboutText ?? '').trim().isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'About ${vendor.name}',
                          style: theme.textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          vendor.aboutText!.trim(),
                          style: theme.textTheme.bodyMedium,
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            const SizedBox(height: 24),
          ],
        ),
      ),
      ),
    );
  }

  void _showPoliciesSheet(
    BuildContext context,
    VendorStorefrontProfile vendor,
  ) {
    final scopedTheme = Theme.of(context);
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      backgroundColor: scopedTheme.colorScheme.surface,
      builder: (_) => Theme(
        data: scopedTheme,
        child: Builder(
          builder: (ctx) => Padding(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 28),
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '${vendor.name} Info & Policies',
                    style: Theme.of(ctx).textTheme.titleLarge?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                  ),
                  if ((vendor.aboutText ?? '').trim().isNotEmpty) ...[
                    const SizedBox(height: 16),
                    Text(
                      'About',
                      style: Theme.of(ctx).textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                    const SizedBox(height: 6),
                    Text(vendor.aboutText!.trim()),
                  ],
                  if ((vendor.shippingPolicy ?? '').isNotEmpty) ...[
                    const SizedBox(height: 16),
                    Text(
                      'Shipping Policy',
                      style: Theme.of(ctx).textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                    const SizedBox(height: 6),
                    Text(vendor.shippingPolicy!),
                  ],
                  if ((vendor.returnPolicy ?? '').isNotEmpty) ...[
                    const SizedBox(height: 16),
                    Text(
                      'Return Policy',
                      style: Theme.of(ctx).textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                    const SizedBox(height: 6),
                    Text(vendor.returnPolicy!),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
