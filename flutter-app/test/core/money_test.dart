import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/models/money.dart';

void main() {
  group('Money', () {
    test('parses string, int, double, and null safely without float drift', () {
      expect(Money.fromJson('19.99').cents, 1999);
      expect(Money.fromJson('0.1').cents + Money.fromJson('0.2').cents, 30);
      expect(
        (Money.fromJson('0.10') + Money.fromJson('0.20')).toDecimalString(),
        '0.30',
      );
      expect(Money.fromJson(25).cents, 2500);
      expect(Money.fromJson(12.5).cents, 1250);
      expect(Money.fromJson('-4.50').cents, -450);
      expect(Money.fromJson(null), Money.zero);
    });

    test('fixes IEEE-754 double rounding drift (e.g. 1.005 -> 101 cents)', () {
      expect(Money.fromJson(1.005).cents, 101);
      expect(Money.fromJson(1.005).toDecimalString(), '1.01');
      expect(Money.fromJson(19.995).cents, 2000);
      expect(Money.fromJson(-1.005).cents, -101);
    });

    test('handles thousands commas, scientific notation, and rejects malformed commas', () {
      expect(Money.fromJson('1,000.50'), const Money.fromCents(100050));
      expect(Money.tryParse('1,000.50'), const Money.fromCents(100050));
      expect(Money.tryParse('1,234,567.89'), const Money.fromCents(123456789));
      // Malformed comma grouping must never turn into $0.50
      expect(Money.tryParse('1,00.50'), isNull);
      expect(Money.fromJson('1,00.50'), Money.zero);
      expect(Money.tryParse('1,,000.50'), isNull);
      // Scientific notation from JSON
      expect(Money.fromJson('1.5e2'), const Money.fromCents(15000));
      expect(Money.fromJson('1e-2'), const Money.fromCents(1));
    });

    test('guards integer overflow, negative values, and non-finite inputs', () {
      expect(Money.tryParse('999999999999999999999.00'), isNull);
      expect(Money.fromJson(double.nan), Money.zero);
      expect(Money.fromJson(double.infinity), Money.zero);
      expect(Money.fromJson(double.negativeInfinity), Money.zero);
      expect(Money.tryParseNonNegative('-1.00'), isNull);
      expect(Money.tryParseNonNegative('0.00'), Money.zero);
      expect(Money.tryParseNonNegative('42.50'), const Money.fromCents(4250));
    });

    test('computes percentage discounts and formatting accurately', () {
      final subtotal = Money.fromJson('99.99');
      expect(subtotal.percentage(15).toDecimalString(), '15.00');
      expect((subtotal * 3).toDecimalString(), '299.97');
      expect(Money.fromJson('1250.50').format(), r'$1,250.50');
      // Exact half-up percentage without float drift
      expect(const Money.fromCents(1005).percentage(10), const Money.fromCents(101));
      // Non-finite percentage guards
      expect(subtotal.percentage(double.nan), Money.zero);
      expect(subtotal.percentage(double.infinity), Money.zero);
      expect(subtotal.percentage(double.negativeInfinity), Money.zero);
    });

    test('tryParse rejects malformed strings', () {
      expect(Money.tryParse('12.345'), isNull);
      expect(Money.tryParse('abc'), isNull);
      expect(Money.tryParse('42.50'), const Money.fromCents(4250));
    });
  });
}
