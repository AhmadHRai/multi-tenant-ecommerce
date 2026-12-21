import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/di/injection_container.dart';
import '../../../../core/error/failure_presentation.dart';
import '../bloc/catalog_search_bloc.dart';
import '../widgets/browse_filters_sheet.dart';
import '../widgets/browse_results_grid.dart';

class BrowseSearchScreen extends StatefulWidget {
  final String? initialCategory;
  final String? initialQuery;
  final String? initialVendorId;

  const BrowseSearchScreen({
    super.key,
    this.initialCategory,
    this.initialQuery,
    this.initialVendorId,
  });

  @override
  State<BrowseSearchScreen> createState() => _BrowseSearchScreenState();
}

class _BrowseSearchScreenState extends State<BrowseSearchScreen> {
  late final CatalogSearchBloc _bloc;
  late final TextEditingController _searchController;
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController(text: widget.initialQuery ?? '');
    _bloc = sl<CatalogSearchBloc>()
      ..add(const CatalogSearchCategoriesRequested())
      ..add(
        CatalogSearchFiltersChanged(
          SearchFilterParams(
            query: widget.initialQuery,
            categorySlug: widget.initialCategory,
            vendorId: widget.initialVendorId,
          ),
        ),
      );
    _scrollController.addListener(_onScroll);
  }

  @override
  void didUpdateWidget(covariant BrowseSearchScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialCategory != widget.initialCategory ||
        oldWidget.initialQuery != widget.initialQuery ||
        oldWidget.initialVendorId != widget.initialVendorId) {
      _searchController.text = widget.initialQuery ?? '';
      _bloc.add(
        CatalogSearchFiltersChanged(
          SearchFilterParams(
            query: widget.initialQuery,
            categorySlug: widget.initialCategory,
            vendorId: widget.initialVendorId,
          ),
        ),
      );
    }
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final state = _bloc.state;
    if (state.isLoading || state.isLoadingMore || !state.meta.hasNextPage) {
      return;
    }
    if (_scrollController.position.pixels >=
        _scrollController.position.maxScrollExtent - 320) {
      _bloc.add(const CatalogSearchNextPageRequested());
    }
  }

  @override
  void dispose() {
    _scrollController.dispose();
    _searchController.dispose();
    _bloc.close();
    super.dispose();
  }

  void _resetAllFilters() {
    setState(() => _searchController.clear());
    _bloc.add(const CatalogSearchFiltersChanged(SearchFilterParams()));
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider<CatalogSearchBloc>.value(
      value: _bloc,
      child: Scaffold(
        appBar: AppBar(
          title: ValueListenableBuilder<TextEditingValue>(
            valueListenable: _searchController,
            builder: (context, value, _) {
              return TextField(
                controller: _searchController,
                textInputAction: TextInputAction.search,
                decoration: InputDecoration(
                  hintText: 'Search products...',
                  border: InputBorder.none,
                  filled: false,
                  suffixIcon: value.text.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear_rounded),
                          onPressed: () {
                            _searchController.clear();
                            _bloc.add(
                              CatalogSearchFiltersChanged(
                                _bloc.state.filters.copyWith(clearQuery: true),
                              ),
                            );
                          },
                        )
                      : null,
                ),
                onChanged: (text) {
                  _bloc.add(
                    CatalogSearchFiltersChanged(
                      _bloc.state.filters.copyWith(
                        query: text,
                        clearQuery: text.trim().isEmpty,
                      ),
                      debounce: true,
                    ),
                  );
                },
              );
            },
          ),
          actions: [
            IconButton(
              icon: const Icon(Icons.tune_rounded),
              tooltip: 'Filters',
              onPressed: () => showBrowseFiltersSheet(
                context: context,
                currentFilters: _bloc.state.filters,
                onApply: (filters) =>
                    _bloc.add(CatalogSearchFiltersChanged(filters)),
                onClearAll: _resetAllFilters,
              ),
            ),
          ],
        ),
        body: BlocConsumer<CatalogSearchBloc, CatalogSearchState>(
          listenWhen: (prev, curr) =>
              curr.failure != null &&
              curr.failure != prev.failure &&
              curr.items.isNotEmpty,
          listener: (context, state) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(presentFailure(context, state.failure!))),
            );
          },
          builder: (context, state) {
            final hasCategories =
                state.categories.isNotEmpty || state.facets.categories.isNotEmpty;
            final activeCategoryLabel =
                state.resolveCategoryName(state.filters.categorySlug) ??
                    formatBrowseCategoryFallback(
                      state.filters.categorySlug ?? '',
                    );
            return Column(
              children: [
                // Sort & active filter chips bar
                SizedBox(
                  height: 46,
                  child: ListView(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    scrollDirection: Axis.horizontal,
                    children: [
                      if (hasCategories) ...[
                        ActionChip(
                          avatar: const Icon(Icons.category_outlined, size: 16),
                          label: const Text('Categories'),
                          onPressed: () => showBrowseCategoryPickerSheet(
                            context: context,
                            state: state,
                            onFiltersChanged: (filters) =>
                                _bloc.add(CatalogSearchFiltersChanged(filters)),
                          ),
                        ),
                        const SizedBox(width: 8),
                      ],
                      BrowseSortChip(
                        currentSort: state.filters.sort,
                        onSelected: (sort) => _bloc.add(
                          CatalogSearchFiltersChanged(
                            state.filters.copyWith(sort: sort),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      FilterChip(
                        label: const Text('In stock'),
                        selected: state.filters.inStock == true,
                        onSelected: (selected) => _bloc.add(
                          CatalogSearchFiltersChanged(
                            state.filters.copyWith(inStock: selected),
                          ),
                        ),
                      ),
                      if (state.filters.categorySlug != null) ...[
                        const SizedBox(width: 8),
                        InputChip(
                          label: Text(activeCategoryLabel),
                          onDeleted: () => _bloc.add(
                            CatalogSearchFiltersChanged(
                              state.filters.copyWith(clearCategory: true),
                            ),
                          ),
                        ),
                      ],
                      if (state.filters.vendorId != null) ...[
                        const SizedBox(width: 8),
                        InputChip(
                          label: const Text('Store filter'),
                          onDeleted: () => _bloc.add(
                            CatalogSearchFiltersChanged(
                              state.filters.copyWith(clearVendor: true),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                Expanded(
                  child: BrowseResultsGrid(
                    state: state,
                    scrollController: _scrollController,
                    onRetry: () => _bloc.add(
                      CatalogSearchFiltersChanged(state.filters),
                    ),
                    onResetFilters: _resetAllFilters,
                    onRefresh: () async => _bloc.add(
                      CatalogSearchFiltersChanged(state.filters),
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
