import 'package:equatable/equatable.dart';
import '../../../../core/constants/vendor_permissions.dart';
import '../../../../core/parsing/json_reader.dart';

class VendorRoleSummary extends Equatable {
  final String id;
  final String slug;
  final String name;
  final List<String> permissions;

  const VendorRoleSummary({
    required this.id,
    required this.slug,
    required this.name,
    required this.permissions,
  });

  factory VendorRoleSummary.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'VendorRoleSummary');
    return VendorRoleSummary(
      id: r.reqString('id'),
      slug: r.reqString('slug'),
      name: r.reqString('name'),
      permissions: r.reqStringList('permissions'),
    );
  }

  bool hasPermission(String permission) =>
      VendorPermissions.hasPermission(permissions, permission);

  bool hasAnyPermission(List<String> requiredAny) =>
      VendorPermissions.hasAnyPermission(permissions, requiredAny);

  @override
  List<Object?> get props => [id, slug, name, permissions];
}

class VendorSummary extends Equatable {
  final String id;
  final String slug;
  final String name;
  final String status;
  final String? logoUrl;
  final String? suspensionReason;

  const VendorSummary({
    required this.id,
    required this.slug,
    required this.name,
    required this.status,
    this.logoUrl,
    this.suspensionReason,
  });

  factory VendorSummary.fromJson(
    Map<String, dynamic> json, {
    String? fallbackId,
  }) {
    final r = JsonReader(json, 'VendorSummary');
    final id = r.optString('id') ??
        (fallbackId != null && fallbackId.isNotEmpty
            ? fallbackId
            : r.reqString('id'));
    return VendorSummary(
      id: id,
      slug: r.reqString('slug'),
      name: r.reqString('name'),
      status: r.reqString('status'),
      logoUrl: r.optString('logoUrl'),
      suspensionReason: r.optString('suspensionReason'),
    );
  }

  bool get isActive => status == 'active';
  bool get isPending => status == 'pending';
  bool get isSuspended => status == 'suspended';

  @override
  List<Object?> get props => [
        id,
        slug,
        name,
        status,
        logoUrl,
        suspensionReason,
      ];
}

class VendorMembership extends Equatable {
  final String id;
  final String vendorId;
  final String status;
  final VendorRoleSummary role;
  final VendorSummary vendor;

  const VendorMembership({
    required this.id,
    required this.vendorId,
    required this.status,
    required this.role,
    required this.vendor,
  });

  factory VendorMembership.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'VendorMembership');
    final vendorId = r.reqString('vendorId');
    final vendorJson = r.reqMap('vendor');
    final roleJson = r.reqMap('role');

    return VendorMembership(
      id: r.reqString('id'),
      vendorId: vendorId,
      status: r.reqString('status'),
      role: VendorRoleSummary.fromJson(roleJson),
      vendor: VendorSummary.fromJson(vendorJson, fallbackId: vendorId),
    );
  }

  bool get isMemberActive => status == 'active';
  bool get canOperateStore => isMemberActive && vendor.isActive;

  @override
  List<Object?> get props => [id, vendorId, status, role, vendor];
}

class AuthUser extends Equatable {
  final String id;
  final String email;
  final String name;
  final String? phone;
  final String platformRole;
  final String status;

  const AuthUser({
    required this.id,
    required this.email,
    required this.name,
    this.phone,
    required this.platformRole,
    required this.status,
  });

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'AuthUser');
    return AuthUser(
      id: r.reqString('id'),
      email: r.reqString('email'),
      name: r.reqString('name'),
      phone: r.optString('phone'),
      platformRole: r.optString('platformRole', aliases: const ['role']) ?? 'buyer',
      status: r.optString('status') ?? 'active',
    );
  }

  bool get isPlatformStaff =>
      platformRole == 'platform_admin' ||
      platformRole == 'platform_ops' ||
      platformRole == 'platform_support';

  @override
  List<Object?> get props => [id, email, name, phone, platformRole, status];
}

class AuthSessionResult extends Equatable {
  final AuthUser user;
  final List<VendorMembership> memberships;
  final List<String> cartMergeWarnings;

  const AuthSessionResult({
    required this.user,
    required this.memberships,
    this.cartMergeWarnings = const [],
  });

  @override
  List<Object?> get props => [user, memberships, cartMergeWarnings];
}
