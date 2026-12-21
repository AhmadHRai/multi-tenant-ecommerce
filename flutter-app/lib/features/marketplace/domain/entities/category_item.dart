import 'package:equatable/equatable.dart';
import '../../../../core/parsing/json_reader.dart';

class CategoryItem extends Equatable {
  final String id;
  final String name;
  final String slug;
  final String? parentId;
  final List<CategoryItem> children;

  const CategoryItem({
    required this.id,
    required this.name,
    required this.slug,
    this.parentId,
    this.children = const [],
  });

  factory CategoryItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'CategoryItem');
    return CategoryItem(
      id: r.reqString('id'),
      name: r.reqString('name'),
      slug: r.reqString('slug'),
      parentId: r.optString('parentId'),
      children: r.optList<CategoryItem>('children', CategoryItem.fromJson) ??
          const [],
    );
  }

  @override
  List<Object?> get props => [id, name, slug, parentId, children];
}
