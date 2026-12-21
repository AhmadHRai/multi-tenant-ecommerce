import 'package:equatable/equatable.dart';
import '../parsing/json_reader.dart';

class PaginationMeta extends Equatable {
  final int total;
  final int page;
  final int limit;
  final int totalPages;

  const PaginationMeta({
    required this.total,
    required this.page,
    required this.limit,
    required this.totalPages,
  });

  factory PaginationMeta.empty({int limit = 20}) {
    return PaginationMeta(total: 0, page: 1, limit: limit, totalPages: 0);
  }

  factory PaginationMeta.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'PaginationMeta');
    final total = r.reqInt('total');
    final page = r.reqInt('page');
    final limit = r.reqInt('limit');
    final totalPages =
        r.optInt('totalPages') ?? (limit > 0 ? (total / limit).ceil() : 0);
    return PaginationMeta(
      total: total,
      page: page,
      limit: limit,
      totalPages: totalPages,
    );
  }

  bool get hasNextPage => page < totalPages;
  bool get hasPreviousPage => page > 1;

  @override
  List<Object?> get props => [total, page, limit, totalPages];
}
