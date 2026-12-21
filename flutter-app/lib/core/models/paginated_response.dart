import 'package:equatable/equatable.dart';
import '../parsing/json_reader.dart';
import 'pagination_meta.dart';

/// Standard `{ data, meta }` paginated collection envelope from `nestjs-api`.
class PaginatedResponse<T> extends Equatable {
  final List<T> data;
  final PaginationMeta meta;

  const PaginatedResponse({
    required this.data,
    required this.meta,
  });

  factory PaginatedResponse.empty({int limit = 20}) {
    return PaginatedResponse<T>(
      data: const [],
      meta: PaginationMeta.empty(limit: limit),
    );
  }

  factory PaginatedResponse.fromJson(
    Map<String, dynamic> json,
    T Function(Map<String, dynamic>) itemFromJson,
  ) {
    final r = JsonReader(json, 'PaginatedResponse');
    final items = r.reqList<T>('data', itemFromJson);
    final rawMeta = r.optMap('meta');
    final meta = rawMeta != null
        ? PaginationMeta.fromJson(rawMeta)
        : PaginationMeta(
            total: items.length,
            page: 1,
            limit: items.isEmpty ? 20 : items.length,
            totalPages: items.isEmpty ? 0 : 1,
          );
    return PaginatedResponse<T>(data: items, meta: meta);
  }

  @override
  List<Object?> get props => [data, meta];
}
