import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/l10n/locale_cubit.dart';
import '../../../../core/router/route_names.dart';
import '../../../../core/theme/app_semantic_colors.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/theme/marketplace_channel.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../../../auth/presentation/bloc/auth_bloc.dart';
import '../cubit/marketplace_home_cubit.dart';
import '../widgets/marketplace_home_header.dart';
import '../widgets/marketplace_home_sections.dart';
import '../widgets/product_card.dart';

class MarketplaceHomeScreen extends StatelessWidget {
  const MarketplaceHomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<MarketplaceHomeCubit>(
      create: (_) => sl<MarketplaceHomeCubit>()..load(),
      child: const _MarketplaceHomeBody(),
    );
  }
}

class _MarketplaceHomeBody extends StatelessWidget {
  const _MarketplaceHomeBody();

  String _greeting(AppLocalizations l10n) {
    final hour = DateTime.now().hour;
    if (hour < 12) return l10n.greetingMorning;
    if (hour < 17) return l10n.greetingAfternoon;
    return l10n.greetingEvening;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    final semantic = context.semanticColors;
    final channel = context.watch<MarketplaceChannelCubit>().state;
    final isArabic = context.watch<LocaleCubit>().isArabic;
    final authSummary =
        context.select<AuthBloc, ({String? name, bool isAuthed})>(
      (bloc) => (
        name: bloc.state.user?.name.trim(),
        isAuthed: bloc.state.isAuthenticated,
      ),
    );
    final userName = authSummary.name;
    final displayName = (userName != null && userName.isNotEmpty)
        ? userName
        : l10n.marketplaceGuestShopper;
    final topPad = MediaQuery.paddingOf(context).top;
    final greeting = _greeting(l10n);

    final headerTopColor =
        isDark ? theme.scaffoldBackgroundColor : channel.headerWashStart;

    Widget buildHeader() => MarketplaceHomeHeader(
          channel: channel,
          isDark: isDark,
          isArabic: isArabic,
          greeting: greeting,
          displayName: displayName,
          isAuthenticated: authSummary.isAuthed,
          topPad: topPad,
        );

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: AppTheme.overlayStyleFor(headerTopColor),
      child: Scaffold(
        body: BlocBuilder<MarketplaceHomeCubit, MarketplaceHomeState>(
          builder: (context, state) {
            if (state.isLoading) {
              return Column(
                children: [
                  buildHeader(),
                  const Expanded(child: SkeletonProductGrid()),
                ],
              );
            }

            if (state.failure != null) {
              return Column(
                children: [
                  buildHeader(),
                  Expanded(
                    child: ErrorView(
                      message: presentFailure(context, state.failure!),
                      onRetry: () =>
                          context.read<MarketplaceHomeCubit>().load(),
                    ),
                  ),
                ],
              );
            }

            final newArrivalsCount =
                state.newArrivals.length > 6 ? 6 : state.newArrivals.length;

            return RefreshIndicator(
              color: channel.primary,
              edgeOffset: topPad,
              onRefresh: () => context.read<MarketplaceHomeCubit>().load(),
              child: CustomScrollView(
                cacheExtent: 600,
                slivers: [
                  SliverToBoxAdapter(child: buildHeader()),
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                      child: PromoHeroBanner(
                        channel: channel,
                        isArabic: isArabic,
                        onTap: () => context.push(RouteNames.buyerHotDeals),
                      ),
                    ),
                  ),
                  if (state.categories.isNotEmpty)
                    SliverToBoxAdapter(
                      child: CategoryTilesRail(
                        categories: state.categories,
                        channel: channel,
                        isDark: isDark,
                      ),
                    ),
                  if (state.hotDeals.isNotEmpty) ...[
                    SliverToBoxAdapter(
                      child: MarketplaceShelfHeader(
                        title: l10n.marketplaceHotDealsTitle,
                        actionLabel: l10n.commonSeeAll,
                        accentColor: channel.primary,
                        onAction: () => context.push(RouteNames.buyerHotDeals),
                      ),
                    ),
                    SliverToBoxAdapter(
                      child: ProductHorizontalRail(products: state.hotDeals),
                    ),
                  ],
                  if (state.vendors.isNotEmpty) ...[
                    SliverToBoxAdapter(
                      child: MarketplaceShelfHeader(
                        title: l10n.marketplaceStoresTitle,
                        actionLabel: l10n.commonSeeAll,
                        accentColor: channel.primary,
                        onAction: () => context.push(RouteNames.buyerStores),
                      ),
                    ),
                    SliverToBoxAdapter(
                      child: FeaturedStoresRail(
                        vendors: state.vendors,
                        isDark: isDark,
                        semantic: semantic,
                      ),
                    ),
                  ],
                  if (state.featuredProducts.isNotEmpty) ...[
                    SliverToBoxAdapter(
                      child: MarketplaceShelfHeader(
                        title: l10n.marketplaceFeaturedTitle,
                        actionLabel: l10n.commonSeeAll,
                        accentColor: channel.primary,
                        onAction: () => context.push(RouteNames.buyerFeatured),
                      ),
                    ),
                    SliverToBoxAdapter(
                      child: ProductHorizontalRail(
                        products: state.featuredProducts,
                      ),
                    ),
                  ],
                  if (newArrivalsCount > 0) ...[
                    SliverToBoxAdapter(
                      child: MarketplaceShelfHeader(
                        title: l10n.marketplaceNewArrivalsTitle,
                        actionLabel: l10n.commonSeeAll,
                        accentColor: channel.primary,
                        onAction: () =>
                            context.push(RouteNames.buyerNewArrivals),
                      ),
                    ),
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 28),
                      sliver: SliverGrid(
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 2,
                          mainAxisSpacing: 12,
                          crossAxisSpacing: 12,
                          childAspectRatio: 0.61,
                        ),
                        delegate: SliverChildBuilderDelegate(
                          (_, i) => ProductCard(product: state.newArrivals[i]),
                          childCount: newArrivalsCount,
                        ),
                      ),
                    ),
                  ] else
                    const SliverToBoxAdapter(child: SizedBox(height: 28)),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}
