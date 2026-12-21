import 'package:flutter/material.dart';
import '../../../../core/widgets/app_bottom_sheet.dart';
import '../bloc/catalog_search_bloc.dart';

String formatBrowseCategoryFallback(String raw) {
  return raw
      .split('-')
      .where((p) => p.isNotEmpty)
      .map((p) => '${p[0].toUpperCase()}${p.substring(1)}')
      .join(' ');
}

Future<void> showBrowseCategoryPickerSheet({
  required BuildContext context,
  required CatalogSearchState state,
  required ValueChanged<SearchFilterParams> onFiltersChanged,
}) async {
  final flatCats = state.flatCategories;
  final options = flatCats.isNotEmpty
      ? flatCats
          .map(
            (c) => (
              id: c.id,
              slug: c.slug.isNotEmpty ? c.slug : c.id,
              name: c.name,
              isChild: c.parentId != null && c.parentId!.isNotEmpty,
              count: state.facets.categories[c.id],
            ),
          )
          .toList(growable: false)
      : state.facets.categories.entries
          .map(
            (e) => (
              id: e.key,
              slug: e.key,
              name: state.resolveCategoryName(e.key) ??
                  formatBrowseCategoryFallback(e.key),
              isChild: false,
              count: e.value as int?,
            ),
          )
          .toList(growable: false);

  String filterText = '';
  await showAppBottomSheet<void>(
    context: context,
    title: 'Browse by Category',
    subtitle: 'Select a category to filter products',
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, setSheet) {
        final q = filterText.trim().toLowerCase();
        final matches = q.isEmpty
            ? options
            : options
                .where(
                  (c) =>
                      c.name.toLowerCase().contains(q) ||
                      c.slug.toLowerCase().contains(q),
                )
                .toList(growable: false);
        return Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              decoration: const InputDecoration(
                hintText: 'Find a category...',
                prefixIcon: Icon(Icons.search_rounded),
              ),
              onChanged: (v) => setSheet(() => filterText = v),
            ),
            const SizedBox(height: 10),
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text(
                'All Categories',
                style: TextStyle(fontWeight: FontWeight.w600),
              ),
              trailing: state.filters.categorySlug == null
                  ? const Icon(Icons.check_rounded)
                  : null,
              onTap: () {
                onFiltersChanged(
                  state.filters.copyWith(clearCategory: true),
                );
                Navigator.of(ctx).pop();
              },
            ),
            for (final cat in matches)
              ListTile(
                contentPadding: EdgeInsets.only(left: cat.isChild ? 16 : 0),
                title: Text(cat.name),
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (cat.count != null) Text('${cat.count}'),
                    if (state.filters.categorySlug == cat.slug ||
                        state.filters.categorySlug == cat.id) ...[
                      const SizedBox(width: 6),
                      const Icon(Icons.check_rounded),
                    ],
                  ],
                ),
                onTap: () {
                  onFiltersChanged(
                    state.filters.copyWith(categorySlug: cat.slug),
                  );
                  Navigator.of(ctx).pop();
                },
              ),
          ],
        );
      },
    ),
  );
}

Future<void> showBrowseFiltersSheet({
  required BuildContext context,
  required SearchFilterParams currentFilters,
  required ValueChanged<SearchFilterParams> onApply,
  required VoidCallback onClearAll,
}) async {
  final minCtrl =
      TextEditingController(text: currentFilters.minPrice?.toString() ?? '');
  final maxCtrl =
      TextEditingController(text: currentFilters.maxPrice?.toString() ?? '');
  var minRating = currentFilters.minRating ?? 0;

  try {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            4,
            20,
            MediaQuery.of(ctx).viewInsets.bottom + 24,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Filters',
                style: Theme.of(ctx).textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: minCtrl,
                      keyboardType: TextInputType.number,
                      decoration:
                          const InputDecoration(labelText: 'Min price'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: TextField(
                      controller: maxCtrl,
                      keyboardType: TextInputType.number,
                      decoration:
                          const InputDecoration(labelText: 'Max price'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Text(
                'Minimum Rating: ${minRating > 0 ? '${minRating.toStringAsFixed(0)}★' : 'Any'}',
              ),
              Slider(
                value: minRating,
                min: 0,
                max: 5,
                divisions: 5,
                onChanged: (v) => setSheetState(() => minRating = v),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () {
                        Navigator.of(ctx).pop();
                        onClearAll();
                      },
                      child: const Text('Clear all'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: FilledButton(
                      onPressed: () {
                        final minP = double.tryParse(minCtrl.text.trim());
                        final maxP = double.tryParse(maxCtrl.text.trim());
                        Navigator.of(ctx).pop();
                        onApply(
                          currentFilters.copyWith(
                            minPrice: minP,
                            clearMinPrice: minP == null,
                            maxPrice: maxP,
                            clearMaxPrice: maxP == null,
                            minRating: minRating > 0 ? minRating : null,
                            clearMinRating: minRating <= 0,
                          ),
                        );
                      },
                      child: const Text('Apply'),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  } finally {
    minCtrl.dispose();
    maxCtrl.dispose();
  }
}
