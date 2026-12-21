import 'package:flutter/material.dart';
import '../../../../core/error/failure_presentation.dart';
import '../../../../core/widgets/empty_state.dart';
import '../../../../core/widgets/error_view.dart';
import '../bloc/catalog_search_bloc.dart';
import 'product_card.dart';

class BrowseResultsGrid extends StatelessWidget {
  final CatalogSearchState state;
  final ScrollController scrollController;
  final VoidCallback onRetry;
  final VoidCallback onResetFilters;
  final Future<void> Function() onRefresh;

  const BrowseResultsGrid({
    super.key,
    required this.state,
    required this.scrollController,
    required this.onRetry,
    required this.onResetFilters,
    required this.onRefresh,
  });

  @override
  Widget build(BuildContext context) {
    if (state.isLoading && state.items.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (state.failure != null && state.items.isEmpty) {
      return ErrorView(
        message: presentFailure(context, state.failure!),
        onRetry: onRetry,
      );
    }
    if (state.items.isEmpty) {
      return EmptyState(
        icon: Icons.search_off_rounded,
        title: 'No matching products',
        subtitle: 'Try adjusting your search query or clearing active filters.',
        actionLabel: 'Reset filters',
        onAction: onResetFilters,
      );
    }

    return RefreshIndicator(
      onRefresh: onRefresh,
      child: GridView.builder(
        controller: scrollController,
        cacheExtent: 600,
        padding: const EdgeInsets.all(16),
        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: 2,
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: 0.66,
        ),
        itemCount: state.items.length + (state.isLoadingMore ? 2 : 0),
        itemBuilder: (_, index) {
          if (index >= state.items.length) {
            return const Center(child: CircularProgressIndicator());
          }
          return ProductCard(product: state.items[index]);
        },
      ),
    );
  }
}

class BrowseSortChip extends StatelessWidget {
  final String currentSort;
  final ValueChanged<String> onSelected;

  const BrowseSortChip({
    super.key,
    required this.currentSort,
    required this.onSelected,
  });

  static const _labels = <String, String>{
    'relevance': 'Relevance',
    'newest': 'Newest',
    'price_asc': 'Price: Low → High',
    'price_desc': 'Price: High → Low',
    'rating': 'Top Rated',
  };

  @override
  Widget build(BuildContext context) {
    return PopupMenuButton<String>(
      onSelected: onSelected,
      itemBuilder: (_) => _labels.entries
          .map(
            (e) => PopupMenuItem<String>(value: e.key, child: Text(e.value)),
          )
          .toList(growable: false),
      child: Chip(
        avatar: const Icon(Icons.sort_rounded, size: 16),
        label: Text(_labels[currentSort] ?? 'Sort'),
      ),
    );
  }
}
