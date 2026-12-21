import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/error/exceptions.dart';
import 'package:mtecom_app/core/error/failures.dart';
import 'package:mtecom_app/core/error/repository_guard.dart';
import 'package:mtecom_app/core/models/money.dart';
import 'package:mtecom_app/core/parsing/json_reader.dart';

void main() {
  group('JsonReader static container guards', () {
    test('requireMap accepts Map<String, dynamic> and string-keyed Map', () {
      final typed = JsonReader.requireMap(
        <String, dynamic>{'id': '1'},
        context: 'Test',
      );
      expect(typed['id'], '1');

      final raw = <Object?, Object?>{'id': '2', 'count': 3};
      final converted = JsonReader.requireMap(raw, context: 'Test');
      expect(converted, {'id': '2', 'count': 3});
    });

    test('requireMap throws JsonParseException on non-map or non-string keys', () {
      expect(
        () => JsonReader.requireMap('not-a-map', context: 'Test'),
        throwsA(isA<JsonParseException>()),
      );
      expect(
        () => JsonReader.requireMap(null, context: 'Test'),
        throwsA(isA<JsonParseException>()),
      );
      expect(
        () => JsonReader.requireMap(<Object?, Object?>{1: 'bad'}, context: 'Test'),
        throwsA(isA<JsonParseException>()),
      );
    });

    test('requireList accepts List and rejects non-List', () {
      final list = JsonReader.requireList(<Object?>[1, 'a'], context: 'Items');
      expect(list, [1, 'a']);

      expect(
        () => JsonReader.requireList({'a': 1}, context: 'Items'),
        throwsA(isA<JsonParseException>()),
      );
      expect(
        () => JsonReader.requireList(null, context: 'Items'),
        throwsA(isA<JsonParseException>()),
      );
    });

    test('requireObjectList parses maps and fails with element index on invalid item', () {
      final parsed = JsonReader.requireObjectList<String>(
        <Object?>[
          <String, dynamic>{'id': 'a'},
          <String, dynamic>{'id': 'b'},
        ],
        context: 'Users',
        parser: (m) => JsonReader(m, 'User').reqString('id'),
      );
      expect(parsed, ['a', 'b']);

      expect(
        () => JsonReader.requireObjectList<String>(
          <Object?>[
            <String, dynamic>{'id': 'a'},
            'corrupt',
          ],
          context: 'Users',
          parser: (m) => JsonReader(m, 'User').reqString('id'),
        ),
        throwsA(
          isA<JsonParseException>().having(
            (e) => e.entity,
            'entity',
            'Users[1]',
          ),
        ),
      );
    });
  });

  group('JsonReader primitives, aliases, and enums', () {
    test('reqString & optString enforce types and allowEmpty', () {
      const r = JsonReader(
        <String, dynamic>{'name': 'Acme', 'empty': '', 'bad': 123, 'nil': null},
        'Store',
      );
      expect(r.reqString('name'), 'Acme');
      expect(r.reqString('empty', allowEmpty: true), '');
      expect(r.optString('nil'), isNull);
      expect(r.optString('missing'), isNull);

      expect(() => r.reqString('empty'), throwsA(isA<JsonParseException>()));
      expect(() => r.reqString('missing'), throwsA(isA<JsonParseException>()));
      expect(() => r.reqString('bad'), throwsA(isA<JsonParseException>()));
      expect(() => r.optString('bad'), throwsA(isA<JsonParseException>()));
    });

    test('aliases prefer primary non-null key and fall back to alias', () {
      const primaryWins = JsonReader(
        <String, dynamic>{'line1': 'Main St', 'street': 'Old St'},
        'Address',
      );
      expect(primaryWins.reqString('line1', aliases: const ['street']), 'Main St');

      const aliasFallback = JsonReader(
        <String, dynamic>{'line1': null, 'street': 'Old St'},
        'Address',
      );
      expect(aliasFallback.reqString('line1', aliases: const ['street']), 'Old St');

      const missingBoth = JsonReader(<String, dynamic>{}, 'Address');
      expect(
        () => missingBoth.reqString('line1', aliases: const ['street']),
        throwsA(isA<JsonParseException>()),
      );
    });

    test('reqEnum validates against allowed values', () {
      const r = JsonReader(
        <String, dynamic>{'status': 'active', 'bad': 'unknown'},
        'Vendor',
      );
      expect(r.reqEnum('status', const {'active', 'pending'}), 'active');
      expect(
        () => r.reqEnum('bad', const {'active', 'pending'}),
        throwsA(isA<JsonParseException>()),
      );
    });

    test('reqInt & optInt parse int, integral double, and numeric strings', () {
      const r = JsonReader(
        <String, dynamic>{
          'i': 5,
          'wholeDouble': 8.0,
          'str': ' 42 ',
          'frac': 4.5,
          'nan': double.nan,
          'badStr': 'abc',
          'boolVal': true,
          'nil': null,
        },
        'Counts',
      );
      expect(r.reqInt('i'), 5);
      expect(r.reqInt('wholeDouble'), 8);
      expect(r.reqInt('str'), 42);
      expect(r.optInt('nil'), isNull);
      expect(r.optInt('missing'), isNull);

      expect(() => r.reqInt('frac'), throwsA(isA<JsonParseException>()));
      expect(() => r.reqInt('nan'), throwsA(isA<JsonParseException>()));
      expect(() => r.reqInt('badStr'), throwsA(isA<JsonParseException>()));
      expect(() => r.reqInt('boolVal'), throwsA(isA<JsonParseException>()));
      expect(() => r.optInt('frac'), throwsA(isA<JsonParseException>()));
    });

    test('reqDouble & optDouble parse finite numbers and strings', () {
      const r = JsonReader(
        <String, dynamic>{
          'd': 3.14,
          'i': 2,
          'str': '19.75',
          'inf': double.infinity,
          'bad': 'nope',
          'nil': null,
        },
        'Metrics',
      );
      expect(r.reqDouble('d'), 3.14);
      expect(r.reqDouble('i'), 2.0);
      expect(r.reqDouble('str'), 19.75);
      expect(r.optDouble('nil'), isNull);

      expect(() => r.reqDouble('inf'), throwsA(isA<JsonParseException>()));
      expect(() => r.reqDouble('bad'), throwsA(isA<JsonParseException>()));
      expect(() => r.optDouble('bad'), throwsA(isA<JsonParseException>()));
    });

    test('reqBool & optBool reject non-boolean values', () {
      const r = JsonReader(
        <String, dynamic>{'ok': true, 'str': 'true', 'num': 1, 'nil': null},
        'Flags',
      );
      expect(r.reqBool('ok'), isTrue);
      expect(r.optBool('nil'), isNull);
      expect(() => r.reqBool('str'), throwsA(isA<JsonParseException>()));
      expect(() => r.reqBool('num'), throwsA(isA<JsonParseException>()));
      expect(() => r.optBool('str'), throwsA(isA<JsonParseException>()));
    });

    test('reqDateTime & optDateTime parse ISO-8601 strings and DateTime', () {
      final dt = DateTime.utc(2026, 1, 15, 10, 30);
      final r = JsonReader(
        <String, dynamic>{
          'iso': '2026-01-15T10:30:00.000Z',
          'dt': dt,
          'bad': 'not-a-date',
          'num': 12345,
          'nil': null,
        },
        'Event',
      );
      expect(r.reqDateTime('iso'), dt);
      expect(r.reqDateTime('dt'), dt);
      expect(r.optDateTime('nil'), isNull);

      expect(() => r.reqDateTime('bad'), throwsA(isA<JsonParseException>()));
      expect(() => r.reqDateTime('num'), throwsA(isA<JsonParseException>()));
      expect(() => r.optDateTime('bad'), throwsA(isA<JsonParseException>()));
    });

    test('reqMoney & optMoney delegate to Money.parseStrict', () {
      const r = JsonReader(
        <String, dynamic>{
          'price': '19.99',
          'intPrice': 25,
          'doublePrice': 1.005,
          'bad': 'free',
          'nil': null,
        },
        'Price',
      );
      expect(r.reqMoney('price'), const Money.fromCents(1999));
      expect(r.reqMoney('intPrice'), const Money.fromCents(2500));
      expect(r.reqMoney('doublePrice'), const Money.fromCents(101));
      expect(r.optMoney('nil'), isNull);

      expect(() => r.reqMoney('bad'), throwsA(isA<JsonParseException>()));
      expect(() => r.reqMoney('nil'), throwsA(isA<JsonParseException>()));
      expect(() => r.optMoney('bad'), throwsA(isA<JsonParseException>()));
    });

    test('reqMap/optMap, reqList/optList, reqStringList/optStringList enforce types', () {
      const r = JsonReader(
        <String, dynamic>{
          'nested': <String, dynamic>{'k': 'v'},
          'objs': <Object?>[
            <String, dynamic>{'id': '1'},
          ],
          'tags': <Object?>['a', 'b'],
          'badTags': <Object?>['a', 2],
          'notList': 'oops',
          'nil': null,
        },
        'Container',
      );
      expect(r.reqMap('nested')['k'], 'v');
      expect(r.optMap('nil'), isNull);
      expect(r.reqList<String>('objs', (m) => m['id'] as String), ['1']);
      expect(r.optList<String>('nil', (m) => m['id'] as String), isNull);
      expect(r.reqStringList('tags'), ['a', 'b']);
      expect(r.optStringList('nil'), isNull);

      expect(() => r.reqMap('notList'), throwsA(isA<JsonParseException>()));
      expect(
        () => r.reqList<String>('notList', (m) => ''),
        throwsA(isA<JsonParseException>()),
      );
      expect(() => r.reqStringList('badTags'), throwsA(isA<JsonParseException>()));
      expect(() => r.optStringList('badTags'), throwsA(isA<JsonParseException>()));
    });
  });

  group('Money.parseStrict', () {
    test('parses valid Money, int, double, decimal, grouped, negative, and sci strings', () {
      expect(Money.parseStrict(const Money.fromCents(550)), const Money.fromCents(550));
      expect(Money.parseStrict(10), const Money.fromCents(1000));
      expect(Money.parseStrict(19.99), const Money.fromCents(1999));
      expect(Money.parseStrict('1,234.56'), const Money.fromCents(123456));
      expect(Money.parseStrict('-12.50'), const Money.fromCents(-1250));
      expect(Money.parseStrict('1.5e2'), const Money.fromCents(15000));
    });

    test('throws FormatException on null, malformed, non-finite, or unsupported types', () {
      expect(() => Money.parseStrict(null), throwsFormatException);
      expect(() => Money.parseStrict(''), throwsFormatException);
      expect(() => Money.parseStrict('abc'), throwsFormatException);
      expect(() => Money.parseStrict(double.nan), throwsFormatException);
      expect(() => Money.parseStrict(double.infinity), throwsFormatException);
      expect(() => Money.parseStrict(true), throwsFormatException);
      expect(() => Money.parseStrict(<String, dynamic>{}), throwsFormatException);
      expect(() => Money.parseStrict(1 << 62), throwsFormatException);
    });
  });

  group('guardRepositoryCall error mapping', () {
    test('returns Right on success', () async {
      final result = await guardRepositoryCall(() async => 42);
      expect(result.isRight(), isTrue);
      expect(result.getOrElse((_) => -1), 42);
    });

    test('maps JsonParseException to ParsingFailure', () async {
      final result = await guardRepositoryCall<void>(() async {
        throw const JsonParseException(
          entity: 'Order',
          field: 'total',
          expected: 'Money',
          message: 'Order.total: expected Money, got null',
        );
      });
      result.fold(
        (failure) {
          expect(failure, isA<ParsingFailure>());
          expect(failure.code, 'PARSING_ERROR');
          expect(failure.message, contains('Order.total'));
        },
        (_) => fail('Expected Left(ParsingFailure)'),
      );
    });

    test('maps FormatException to ParsingFailure', () async {
      final result = await guardRepositoryCall<void>(() async {
        throw const FormatException('Invalid Money string value: "oops"');
      });
      result.fold(
        (failure) {
          expect(failure, isA<ParsingFailure>());
          expect(failure.message, 'Invalid Money string value: "oops"');
        },
        (_) => fail('Expected Left(ParsingFailure)'),
      );
    });

    test('maps DioException 401 to UnauthorizedFailure', () async {
      final result = await guardRepositoryCall<void>(() async {
        final req = RequestOptions(path: '/users/me');
        throw DioException(
          requestOptions: req,
          type: DioExceptionType.badResponse,
          response: Response<Map<String, dynamic>>(
            requestOptions: req,
            statusCode: 401,
            data: <String, dynamic>{'message': 'Token expired'},
          ),
        );
      });
      result.fold(
        (failure) => expect(failure, isA<UnauthorizedFailure>()),
        (_) => fail('Expected Left(UnauthorizedFailure)'),
      );
    });

    test('maps unknown errors to ServerFailure', () async {
      final result = await guardRepositoryCall<void>(() async {
        throw StateError('boom');
      });
      result.fold(
        (failure) => expect(failure, isA<ServerFailure>()),
        (_) => fail('Expected Left(ServerFailure)'),
      );
    });
  });
}
