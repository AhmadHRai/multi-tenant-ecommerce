import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/l10n/generated/app_localizations.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../../../../core/widgets/loading_skeleton.dart';
import '../cubit/collection_cubit.dart';
import '../widgets/product_card.dart';

class CollectionScreen extends StatelessWidget {
  final CollectionType type;

  const CollectionScreen({super.key, required this.type});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<CollectionCubit>(
      create: (_) => sl<CollectionCubit>(param1: type)..load(),
      child: _CollectionView(type: type),
    );
  }
}

class _CollectionView extends StatefulWidget {
  final CollectionType type;

  const _CollectionView({required this.type});

  @override
  State<_CollectionView> createState() => _CollectionViewState();
}

class _CollectionViewState extends State<_CollectionView> {
  final _scrollCtrl = ScrollController();

  @override
  void initState() {
    super.initState();
    _scrollCtrl.addListener(_onScroll);
  }

  @override
  void dispose() {
    _scrollCtrl
      ..removeListener(_onScroll)
      ..dispose();
    super.dispose();
  }

  void _onScroll() {
    if (!_scrollCtrl.hasClients) return;
    final state = context.read<CollectionCubit>().state;
    if (state.isLoading || state.isLoadingMore || !state.hasMore) return;
    if (_scrollCtrl.position.pixels >=
        _scrollCtrl.position.maxScrollExtent - 320) {
      context.read<CollectionCubit>().loadMore();
    }
  }

  String _title(AppLocalizations l10n) => switch (widget.type) {
        CollectionType.hotDeals => l10n.marketplaceHotDealsTitle,
        CollectionType.featured => l10n.marketplaceFeaturedTitle,
        CollectionType.newArrivals => l10n.marketplaceNewArrivalsTitle,
      };

  IconData _emptyIcon() => switch (widget.type) {
        CollectionType.hotDeals => Icons.local_offer_outlined,
        CollectionType.featured => Icons.star_outline_rounded,
        CollectionType.newArrivals => Icons.new_releases_outlined,
      };

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);

    return Scaffold(
      appBar: AppBar(title: Text(_title(l10n))),
      body: BlocBuilder<CollectionCubit, CollectionState>(
        builder: (context, state) {
          if (state.isLoading) {
            return const SkeletonProductGrid();
          }
          if (state.failure != null) {
            return ErrorView(
              message: presentFailure(context, state.failure!),
              onRetry: () => context.read<CollectionCubit>().load(),
            );
          }
          if (state.products.isEmpty) {
            return EmptyState(
              icon: _emptyIcon(),
              title: 'No products found',
              subtitle: widget.type == CollectionType.hotDeals
                  ? 'No active discounted items right now. Check back soon.'
                  : 'Check back soon for new catalog items.',
            );
          }

          return RefreshIndicator(
            onRefresh: () => context.read<CollectionCubit>().load(),
            child: CustomScrollView(
              controller: _scrollCtrl,
              cacheExtent: 600,
              slivers: [
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                  sliver: SliverGrid(
                    gridDelegate:
                        const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 2,
                      mainAxisSpacing: 12,
                      crossAxisSpacing: 12,
                      childAspectRatio: 0.61,
                    ),
                    delegate: SliverChildBuilderDelegate(
                      (_, i) => ProductCard(product: state.products[i]),
                      childCount: state.products.length,
                    ),
                  ),
                ),
                if (state.isLoadingMore)
                  const SliverToBoxAdapter(
                    child: Padding(
                      padding: EdgeInsets.only(bottom: 24),
                      child: Center(child: CircularProgressIndicator()),
                    ),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}
