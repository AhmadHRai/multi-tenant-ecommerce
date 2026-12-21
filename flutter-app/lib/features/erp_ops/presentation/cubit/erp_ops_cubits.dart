import 'package:equatable/equatable.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:fpdart/fpdart.dart';
import '../../../../core/error/failures.dart';
import '../../../auth/domain/entities/auth_user.dart';
import '../../../cart_checkout/domain/entities/cart_entities.dart';
import '../../../erp_inventory/presentation/cubit/erp_supply_chain_cubits.dart';
import '../../../marketplace/domain/entities/catalog_entities.dart';
import '../../../storefront/data/repositories/storefront_repository.dart';
import '../../../storefront/domain/entities/storefront_entities.dart';
import '../../data/repositories/erp_ops_repository.dart';

class ErpCustomersCubit extends Cubit<ErpListState<CustomerCrmItem>> {
  final ErpOpsRepository _repository;

  ErpCustomersCubit(this._repository) : super(const ErpListState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchCustomers(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }

  Future<Either<Failure, List<BuyerOrder>>> fetchCustomerOrders(
    String vendorId,
    String userId,
  ) async {
    final res = await _repository.fetchCustomerOrders(vendorId, userId);
    return res.map((page) => page.data);
  }
}

class ErpCouponsCubit extends Cubit<ErpListState<CouponItem>> {
  final ErpOpsRepository _repository;

  ErpCouponsCubit(this._repository) : super(const ErpListState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchCoupons(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }

  Future<Either<Failure, void>> create(
    String vendorId,
    Map<String, dynamic> payload,
  ) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.createCoupon(vendorId, payload);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }

  Future<Either<Failure, void>> toggle(
    String vendorId,
    String couponId,
    bool isActive,
  ) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.toggleCoupon(vendorId, couponId, isActive);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }

  Future<Either<Failure, void>> delete(
    String vendorId,
    String couponId,
  ) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.deleteCoupon(vendorId, couponId);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }
}

class ErpReviewsCubit extends Cubit<ErpListState<ReviewItem>> {
  final ErpOpsRepository _repository;

  ErpReviewsCubit(this._repository) : super(const ErpListState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchVendorReviews(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }

  Future<Either<Failure, void>> moderate(
    String vendorId,
    String reviewId,
    String status,
  ) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.moderateReview(vendorId, reviewId, status);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }
}

class ErpTeamState extends Equatable {
  final bool isLoading;
  final bool isMutating;
  final Failure? failure;
  final List<VendorTeamMember> members;
  final List<VendorRoleSummary> roles;

  const ErpTeamState({
    this.isLoading = true,
    this.isMutating = false,
    this.failure,
    this.members = const [],
    this.roles = const [],
  });

  ErpTeamState copyWith({
    bool? isLoading,
    bool? isMutating,
    Failure? failure,
    bool clearFailure = false,
    List<VendorTeamMember>? members,
    List<VendorRoleSummary>? roles,
  }) {
    return ErpTeamState(
      isLoading: isLoading ?? this.isLoading,
      isMutating: isMutating ?? this.isMutating,
      failure: clearFailure ? null : (failure ?? this.failure),
      members: members ?? this.members,
      roles: roles ?? this.roles,
    );
  }

  @override
  List<Object?> get props => [isLoading, isMutating, failure, members, roles];
}

class ErpTeamCubit extends Cubit<ErpTeamState> {
  final ErpOpsRepository _repository;

  ErpTeamCubit(this._repository) : super(const ErpTeamState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final (mRes, rRes) = await (
      _repository.fetchTeamMembers(vendorId),
      _repository.fetchRoles(vendorId),
    ).wait;
    if (isClosed) return;
    mRes.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (mPage) => emit(
        state.copyWith(
          isLoading: false,
          members: mPage.data,
          roles: rRes.fold((_) => const [], (rp) => rp.data),
        ),
      ),
    );
  }

  Future<Either<Failure, void>> invite({
    required String vendorId,
    required String email,
    required String roleId,
  }) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.inviteMember(
      vendorId: vendorId,
      email: email,
      roleId: roleId,
    );
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }

  Future<Either<Failure, void>> remove(String vendorId, String memberId) async {
    emit(state.copyWith(isMutating: true));
    final res = await _repository.removeMember(vendorId, memberId);
    if (isClosed) return res;
    emit(state.copyWith(isMutating: false));
    if (res.isRight()) await load(vendorId);
    return res;
  }
}

class ErpAuditLogCubit extends Cubit<ErpListState<AuditLogEntry>> {
  final ErpOpsRepository _repository;

  ErpAuditLogCubit(this._repository) : super(const ErpListState());

  Future<void> load(String vendorId) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _repository.fetchAuditLogs(vendorId);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (page) => emit(state.copyWith(isLoading: false, items: page.data)),
    );
  }
}

class ErpStoreSettingsState extends Equatable {
  final bool isLoading;
  final bool isSaving;
  final Failure? failure;
  final VendorStorefrontProfile? profile;

  const ErpStoreSettingsState({
    this.isLoading = true,
    this.isSaving = false,
    this.failure,
    this.profile,
  });

  ErpStoreSettingsState copyWith({
    bool? isLoading,
    bool? isSaving,
    Failure? failure,
    bool clearFailure = false,
    VendorStorefrontProfile? profile,
  }) {
    return ErpStoreSettingsState(
      isLoading: isLoading ?? this.isLoading,
      isSaving: isSaving ?? this.isSaving,
      failure: clearFailure ? null : (failure ?? this.failure),
      profile: profile ?? this.profile,
    );
  }

  @override
  List<Object?> get props => [isLoading, isSaving, failure, profile];
}

class ErpStoreSettingsCubit extends Cubit<ErpStoreSettingsState> {
  final ErpOpsRepository _opsRepo;
  final StorefrontRepository _storefrontRepo;

  ErpStoreSettingsCubit({
    required ErpOpsRepository opsRepository,
    required StorefrontRepository storefrontRepository,
  })  : _opsRepo = opsRepository,
        _storefrontRepo = storefrontRepository,
        super(const ErpStoreSettingsState());

  Future<void> loadBySlug(String slug) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final res = await _storefrontRepo.fetchVendorBySlug(slug);
    if (isClosed) return;
    res.fold(
      (f) => emit(state.copyWith(isLoading: false, failure: f)),
      (profile) => emit(state.copyWith(isLoading: false, profile: profile)),
    );
  }

  Future<Either<Failure, void>> save(
    String vendorId,
    Map<String, dynamic> payload,
  ) async {
    emit(state.copyWith(isSaving: true));
    final res = await _opsRepo.updateVendorSettings(vendorId, payload);
    if (!isClosed) emit(state.copyWith(isSaving: false));
    return res;
  }
}

class ErpStorefrontCustomizerState extends Equatable {
  final bool isLoading;
  final bool isSaving;
  final Failure? failure;
  final String selectedTheme;
  final String selectedMode;
  final StoreAnnouncementBar? announcementBar;
  final List<StoreSectionItem> sections;

  const ErpStorefrontCustomizerState({
    this.isLoading = true,
    this.isSaving = false,
    this.failure,
    this.selectedTheme = 'default',
    this.selectedMode = 'light',
    this.announcementBar,
    this.sections = const [],
  });

  ErpStorefrontCustomizerState copyWith({
    bool? isLoading,
    bool? isSaving,
    Failure? failure,
    bool clearFailure = false,
    String? selectedTheme,
    String? selectedMode,
    StoreAnnouncementBar? announcementBar,
    List<StoreSectionItem>? sections,
  }) {
    return ErpStorefrontCustomizerState(
      isLoading: isLoading ?? this.isLoading,
      isSaving: isSaving ?? this.isSaving,
      failure: clearFailure ? null : (failure ?? this.failure),
      selectedTheme: selectedTheme ?? this.selectedTheme,
      selectedMode: selectedMode ?? this.selectedMode,
      announcementBar: announcementBar ?? this.announcementBar,
      sections: sections ?? this.sections,
    );
  }

  @override
  List<Object?> get props => [
        isLoading,
        isSaving,
        failure,
        selectedTheme,
        selectedMode,
        announcementBar,
        sections,
      ];
}

class ErpStorefrontCustomizerCubit
    extends Cubit<ErpStorefrontCustomizerState> {
  final ErpOpsRepository _opsRepo;
  final StorefrontRepository _storefrontRepo;

  ErpStorefrontCustomizerCubit({
    required ErpOpsRepository opsRepository,
    required StorefrontRepository storefrontRepository,
  })  : _opsRepo = opsRepository,
        _storefrontRepo = storefrontRepository,
        super(const ErpStorefrontCustomizerState());

  Future<void> load({
    required String vendorId,
    required String slug,
  }) async {
    emit(state.copyWith(isLoading: true, clearFailure: true));
    final (profileRes, sectionsRes) = await (
      _storefrontRepo.fetchVendorBySlug(slug),
      _opsRepo.fetchAllSections(vendorId),
    ).wait;
    if (isClosed) return;
    var theme = state.selectedTheme;
    var mode = state.selectedMode;
    StoreAnnouncementBar? bar = state.announcementBar;
    profileRes.fold((_) {}, (p) {
      theme = p.themeName;
      mode = p.themeMode;
      bar = p.announcementBar;
    });
    sectionsRes.fold(
      (f) => emit(
        state.copyWith(
          isLoading: false,
          failure: f,
          selectedTheme: theme,
          selectedMode: mode,
          announcementBar: bar,
        ),
      ),
      (sections) => emit(
        state.copyWith(
          isLoading: false,
          selectedTheme: theme,
          selectedMode: mode,
          announcementBar: bar,
          sections: sections,
        ),
      ),
    );
  }

  void selectTheme(String themeName) =>
      emit(state.copyWith(selectedTheme: themeName));

  void selectMode(String mode) => emit(state.copyWith(selectedMode: mode));

  Future<Either<Failure, void>> saveTheme(String vendorId) async {
    emit(state.copyWith(isSaving: true));
    final bar = state.announcementBar;
    final res = await _opsRepo.updateVendorTheme(vendorId, {
      'themeName': state.selectedTheme,
      'mode': state.selectedMode,
      if (bar != null && (bar.enabled || bar.text.isNotEmpty))
        'announcementBar': {'enabled': bar.enabled, 'text': bar.text},
    });
    if (!isClosed) emit(state.copyWith(isSaving: false));
    return res;
  }

  Future<Either<Failure, void>> toggleSection(
    String vendorId,
    String sectionId,
    bool isVisible,
  ) async {
    final res = await _opsRepo.toggleSectionVisibility(
      vendorId,
      sectionId,
      isVisible,
    );
    if (res.isRight() && !isClosed) {
      final updated = state.sections
          .map(
            (s) => s.id == sectionId
                ? StoreSectionItem(
                    id: s.id,
                    vendorId: s.vendorId,
                    type: s.type,
                    title: s.title,
                    order: s.order,
                    isVisible: isVisible,
                    config: s.config,
                  )
                : s,
          )
          .toList(growable: false);
      emit(state.copyWith(sections: updated));
    }
    return res;
  }

  Future<Either<Failure, void>> reorderSections(
    String vendorId,
    int oldIndex,
    int newIndex,
  ) async {
    final list = List<StoreSectionItem>.from(state.sections);
    final adjustedNew = newIndex > oldIndex ? newIndex - 1 : newIndex;
    final moved = list.removeAt(oldIndex);
    list.insert(adjustedNew, moved);
    emit(state.copyWith(sections: list));
    return _opsRepo.reorderSections(
      vendorId,
      list.map((s) => s.id).toList(growable: false),
    );
  }

  Future<Either<Failure, void>> deleteSection(
    String vendorId,
    String sectionId,
  ) async {
    final res = await _opsRepo.deleteSection(vendorId, sectionId);
    if (res.isRight() && !isClosed) {
      emit(
        state.copyWith(
          sections: state.sections
              .where((s) => s.id != sectionId)
              .toList(growable: false),
        ),
      );
    }
    return res;
  }
}
