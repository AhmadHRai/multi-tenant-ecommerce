import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import '../../../../core/error/failures.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';
import '../../data/repositories/storefront_repository.dart';
import '../../domain/entities/storefront_entities.dart';

class StorefrontState extends Equatable {
  final bool isLoading;
  final Failure? failure;
  final VendorStorefrontProfile? vendor;
  final List<StoreSectionItem> sections;
  final List<ProductItem> fallbackProducts;

  const StorefrontState({
    this.isLoading = true,
    this.failure,
    this.vendor,
    this.sections = const [],
    this.fallbackProducts = const [],
  });

  @override
  List<Object?> get props => [
        isLoading,
        failure,
        vendor,
        sections,
        fallbackProducts,
      ];
}

class StorefrontCubit extends Cubit<StorefrontState> {
  final StorefrontRepository _repository;

  StorefrontCubit(this._repository) : super(const StorefrontState());

  Future<void> loadBySlug(String slug) async {
    emit(const StorefrontState(isLoading: true));
    final vendorRes = await _repository.fetchVendorBySlug(slug);
    if (isClosed) return;
    await vendorRes.fold(
      (failure) async =>
          emit(StorefrontState(isLoading: false, failure: failure)),
      (vendor) async {
        if (!vendor.isActive) {
          emit(StorefrontState(isLoading: false, vendor: vendor));
          return;
        }
        final sectionsRes = await _repository.fetchStoreSections(vendor.id);
        if (isClosed) return;
        final sections = sectionsRes.fold(
          (_) => const <StoreSectionItem>[],
          (list) => list,
        );
        List<ProductItem> fallback = const [];
        if (sections.isEmpty) {
          final prodRes = await _repository.fetchVendorProducts(vendor.slug);
          if (isClosed) return;
          fallback = prodRes.fold((_) => const [], (p) => p.data);
        }
        emit(
          StorefrontState(
            isLoading: false,
            vendor: vendor,
            sections: sections,
            fallbackProducts: fallback,
          ),
        );
      },
    );
  }
}
