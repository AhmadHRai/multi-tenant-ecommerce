import 'package:equatable/equatable.dart';
import '../../../../core/models/pagination_meta.dart';
import '../../../../core/parsing/json_reader.dart';
import 'product_entities.dart';

class SearchFacets extends Equatable {
  final Map<String, int> categories;
  final Map<String, int> vendors;
  final Map<String, Map<String, int>> attributes;

  const SearchFacets({
    this.categories = const {},
    this.vendors = const {},
    this.attributes = const {},
  });

  factory SearchFacets.fromJson(Map<String, dynamic>? json) {
    if (json == null) return const SearchFacets();
    final r = JsonReader(json, 'SearchFacets');
    Map<String, int> parseCounts(Map<String, dynamic>? map, String ctx) {
      if (map == null) return const {};
      final mr = JsonReader(map, ctx);
      return {for (final key in map.keys) key: mr.reqInt(key)};
    }

    final rawAttrs = r.optMap('attributes');
    final attrs = <String, Map<String, int>>{};
    if (rawAttrs != null) {
      final ar = JsonReader(rawAttrs, 'SearchFacets.attributes');
      for (final key in rawAttrs.keys) {
        attrs[key] = parseCounts(ar.optMap(key), 'SearchFacets.attributes.$key');
      }
    }

    return SearchFacets(
      categories: parseCounts(r.optMap('categories'), 'SearchFacets.categories'),
      vendors: parseCounts(r.optMap('vendors'), 'SearchFacets.vendors'),
      attributes: attrs,
    );
  }

  @override
  List<Object?> get props => [categories, vendors, attributes];
}

class SearchResult extends Equatable {
  final List<ProductItem> data;
  final PaginationMeta meta;
  final SearchFacets facets;

  const SearchResult({
    required this.data,
    required this.meta,
    required this.facets,
  });

  factory SearchResult.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'SearchResult');
    final items = r.reqList<ProductItem>('data', ProductItem.fromJson);
    final rawMeta = r.optMap('meta');
    final meta = rawMeta != null
        ? PaginationMeta.fromJson(rawMeta)
        : PaginationMeta.empty();
    final facets = SearchFacets.fromJson(r.optMap('facets'));
    return SearchResult(data: items, meta: meta, facets: facets);
  }

  @override
  List<Object?> get props => [data, meta, facets];
}
