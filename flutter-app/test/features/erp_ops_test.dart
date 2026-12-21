import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/error/exceptions.dart';
import 'package:mtecom_app/features/erp_ops/data/repositories/erp_ops_repository.dart';

void main() {
  group('CouponItem.fromJson', () {
    test('parses canonical API keys type and usesCount', () {
      final item = CouponItem.fromJson({
        'id': 'cpn-1',
        'code': 'SAVE20',
        'type': 'fixed',
        'value': '25.50',
        'usesCount': 14,
        'maxUses': 100,
        'isActive': true,
      });

      expect(item.id, 'cpn-1');
      expect(item.code, 'SAVE20');
      expect(item.discountType, 'fixed');
      expect(item.value.asDouble, 25.5);
      expect(item.usedCount, 14);
      expect(item.maxUses, 100);
      expect(item.isActive, isTrue);
    });

    test('falls back to discountType, usedCount, and defaults', () {
      final legacy = CouponItem.fromJson({
        'id': 'cpn-2',
        'code': 'WELCOME10',
        'discountType': 'percentage',
        'value': 10,
        'usedCount': 3,
        'isActive': false,
      });

      expect(legacy.discountType, 'percentage');
      expect(legacy.usedCount, 3);
      expect(legacy.maxUses, isNull);
      expect(legacy.isActive, isFalse);

      expect(
        () => CouponItem.fromJson(const {}),
        throwsA(isA<JsonParseException>()),
      );
    });
  });

  group('CustomerCrmItem.fromJson', () {
    test('parses full CRM customer payload', () {
      final item = CustomerCrmItem.fromJson({
        'userId': 'usr-42',
        'name': 'Jane Doe',
        'email': 'jane@example.com',
        'orderCount': 7,
        'totalSpent': '349.95',
      });

      expect(item.userId, 'usr-42');
      expect(item.name, 'Jane Doe');
      expect(item.email, 'jane@example.com');
      expect(item.orderCount, 7);
      expect(item.totalSpent.asDouble, 349.95);
    });

    test('falls back to id and safe defaults when optional fields missing', () {
      final item = CustomerCrmItem.fromJson({
        'id': 'usr-99',
        'email': 'guest@example.com',
        'orderCount': 0,
        'totalSpent': 0,
      });

      expect(item.userId, 'usr-99');
      expect(item.name, 'Customer');
      expect(item.email, 'guest@example.com');
      expect(item.orderCount, 0);
      expect(item.totalSpent.asDouble, 0);
    });
  });

  group('AuditLogEntry.fromJson', () {
    test('parses actor, before/after diff maps, and timestamp', () {
      final entry = AuditLogEntry.fromJson({
        'id': 'aud-1',
        'action': 'coupon.update',
        'entityType': 'Coupon',
        'entityId': 'cpn-1',
        'actor': {'name': 'Store Owner', 'email': 'owner@store.com'},
        'before': {'isActive': true},
        'after': {'isActive': false},
        'createdAt': '2026-06-01T12:30:00.000Z',
      });

      expect(entry.id, 'aud-1');
      expect(entry.action, 'coupon.update');
      expect(entry.entityType, 'Coupon');
      expect(entry.entityId, 'cpn-1');
      expect(entry.actorName, 'Store Owner');
      expect(entry.before, {'isActive': true});
      expect(entry.after, {'isActive': false});
      expect(entry.createdAt, DateTime.utc(2026, 6, 1, 12, 30));
    });

    test('falls back to actor email or System and null diffs', () {
      final withEmail = AuditLogEntry.fromJson({
        'id': 'aud-2',
        'action': 'vendor.theme.update',
        'entityType': 'Vendor',
        'actor': {'email': 'ops@store.com'},
        'createdAt': '2026-06-01T12:30:00.000Z',
      });
      expect(withEmail.actorName, 'ops@store.com');
      expect(withEmail.before, isNull);
      expect(withEmail.after, isNull);

      final system = AuditLogEntry.fromJson({
        'id': 'aud-3',
        'action': 'system.sync',
        'entityType': 'Inventory',
        'createdAt': '2026-06-01T12:30:00.000Z',
      });
      expect(system.actorName, 'System');
    });
  });
}
