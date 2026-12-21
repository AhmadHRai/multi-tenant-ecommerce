import 'package:equatable/equatable.dart';
import '../../../../core/models/money.dart';
import '../../../../core/parsing/json_reader.dart';
import '../../../auth/domain/entities/auth_user.dart';

class CustomerCrmItem extends Equatable {
  final String userId;
  final String name;
  final String email;
  final int orderCount;
  final Money totalSpent;

  const CustomerCrmItem({
    required this.userId,
    required this.name,
    required this.email,
    required this.orderCount,
    required this.totalSpent,
  });

  factory CustomerCrmItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'CustomerCrmItem');
    return CustomerCrmItem(
      userId: r.reqString('userId', aliases: const ['id']),
      name: r.optString('name') ?? 'Customer',
      email: r.reqString('email'),
      orderCount: r.reqInt('orderCount'),
      totalSpent: r.reqMoney('totalSpent'),
    );
  }

  @override
  List<Object?> get props => [userId, name, email, orderCount, totalSpent];
}

class CouponItem extends Equatable {
  final String id;
  final String code;
  final String discountType;
  final Money value;
  final int usedCount;
  final int? maxUses;
  final bool isActive;

  const CouponItem({
    required this.id,
    required this.code,
    required this.discountType,
    required this.value,
    required this.usedCount,
    this.maxUses,
    required this.isActive,
  });

  factory CouponItem.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'CouponItem');
    return CouponItem(
      id: r.reqString('id'),
      code: r.reqString('code'),
      discountType: r.reqString('type', aliases: const ['discountType']),
      value: r.reqMoney('value'),
      usedCount: r.optInt('usesCount', aliases: const ['usedCount']) ?? 0,
      maxUses: r.optInt('maxUses'),
      isActive: r.optBool('isActive') ?? true,
    );
  }

  @override
  List<Object?> get props => [
        id,
        code,
        discountType,
        value,
        usedCount,
        maxUses,
        isActive,
      ];
}

class VendorTeamMember extends Equatable {
  final String id;
  final String status;
  final String userName;
  final String userEmail;
  final VendorRoleSummary role;

  const VendorTeamMember({
    required this.id,
    required this.status,
    required this.userName,
    required this.userEmail,
    required this.role,
  });

  factory VendorTeamMember.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'VendorTeamMember');
    final userMap = r.reqMap('user');
    final ur = JsonReader(userMap, 'VendorTeamMember.user');
    final roleMap = r.reqMap('role');
    return VendorTeamMember(
      id: r.reqString('id'),
      status: r.reqString('status'),
      userName: ur.optString('name') ?? 'Member',
      userEmail: ur.reqString('email'),
      role: VendorRoleSummary.fromJson(roleMap),
    );
  }

  @override
  List<Object?> get props => [id, status, userName, userEmail, role];
}

class AuditLogEntry extends Equatable {
  final String id;
  final String action;
  final String entityType;
  final String? entityId;
  final String actorName;
  final Map<String, dynamic>? before;
  final Map<String, dynamic>? after;
  final DateTime createdAt;

  const AuditLogEntry({
    required this.id,
    required this.action,
    required this.entityType,
    this.entityId,
    required this.actorName,
    this.before,
    this.after,
    required this.createdAt,
  });

  factory AuditLogEntry.fromJson(Map<String, dynamic> json) {
    final r = JsonReader(json, 'AuditLogEntry');
    final actorMap = r.optMap('actor');
    final ar = actorMap != null
        ? JsonReader(actorMap, 'AuditLogEntry.actor')
        : null;
    return AuditLogEntry(
      id: r.reqString('id'),
      action: r.reqString('action'),
      entityType: r.reqString('entityType'),
      entityId: r.optString('entityId'),
      actorName: ar?.optString('name') ?? ar?.optString('email') ?? 'System',
      before: r.optMap('before'),
      after: r.optMap('after'),
      createdAt: r.reqDateTime('createdAt'),
    );
  }

  @override
  List<Object?> get props => [
        id,
        action,
        entityType,
        entityId,
        actorName,
        before,
        after,
        createdAt,
      ];
}
