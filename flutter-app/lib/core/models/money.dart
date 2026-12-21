import 'package:equatable/equatable.dart';
import 'package:intl/intl.dart';

/// Exact integer minor-unit monetary value (cents) matching PostgreSQL `Decimal(10, 2)`.
///
/// Avoids IEEE-754 floating-point drift in cart subtotals, coupon discounts,
/// and merchant margin calculations.
class Money extends Equatable implements Comparable<Money> {
  static final Map<String, NumberFormat> _formatCache = {};
  static final RegExp _groupedIntPattern = RegExp(r'^\d{1,3}(?:,\d{3})+$');
  static final RegExp _plainIntPattern = RegExp(r'^\d+$');
  static final RegExp _userInputPattern = RegExp(
    r'^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$',
  );
  static final RegExp _sciPattern = RegExp(
    r'^[+-]?(?:\d+(?:\.\d+)?|\.\d+)[eE][+-]?\d+$',
  );

  final int cents;

  const Money.fromCents(this.cents);

  static const Money zero = Money.fromCents(0);

  /// Strictly parses a monetary JSON value (`String`, `int`, `double`, or [Money]).
  ///
  /// Throws [FormatException] when `value` is `null`, non-finite, overflows `int`,
  /// or cannot be parsed as a valid decimal amount.
  factory Money.parseStrict(Object? value) {
    if (value == null) {
      throw const FormatException('Money value is null');
    }
    if (value is Money) return value;
    if (value is int) {
      final scaled = BigInt.from(value) * BigInt.from(100);
      if (!scaled.isValidInt) {
        throw FormatException('Money int value overflows int cents: $value');
      }
      return Money.fromCents(scaled.toInt());
    }
    if (value is num) {
      if (!value.isFinite) {
        throw FormatException('Money numeric value is not finite: $value');
      }
      final parsed = _parseDecimalString(value.toStringAsFixed(6));
      if (parsed == null) {
        throw FormatException('Invalid Money numeric value: $value');
      }
      return parsed;
    }
    if (value is String) {
      final parsed = _parseDecimalString(value);
      if (parsed == null) {
        throw FormatException('Invalid Money string value: "$value"');
      }
      return parsed;
    }
    throw FormatException(
      'Unsupported Money value type ${value.runtimeType}: $value',
    );
  }

  /// Parses JSON values returned by `nestjs-api` (`String` like `"19.99"`, `int`, or `double`).
  factory Money.fromJson(Object? value) {
    if (value == null) return Money.zero;
    if (value is Money) return value;
    if (value is int) {
      final scaled = BigInt.from(value) * BigInt.from(100);
      if (!scaled.isValidInt) return Money.zero;
      return Money.fromCents(scaled.toInt());
    }
    if (value is num) {
      if (!value.isFinite) return Money.zero;
      // Route double through fixed-precision decimal string to avoid IEEE-754
      // drift (e.g. `1.005 * 100 == 100.49999999999999`).
      return _parseDecimalString(value.toStringAsFixed(6)) ?? Money.zero;
    }
    return _parseDecimalString(value.toString()) ?? Money.zero;
  }

  /// Parses a canonical or grouped decimal string (including scientific notation)
  /// with exact `BigInt` overflow checking and half-up rounding to cents.
  static Money? _parseDecimalString(String input) {
    final raw = input.trim();
    if (raw.isEmpty) return null;

    if (_sciPattern.hasMatch(raw)) {
      final parsedDouble = double.tryParse(raw);
      if (parsedDouble == null || !parsedDouble.isFinite) return null;
      return _parseDecimalString(parsedDouble.toStringAsFixed(6));
    }

    final negative = raw.startsWith('-');
    final unsigned = negative || raw.startsWith('+') ? raw.substring(1) : raw;
    if (unsigned.isEmpty) return null;

    final parts = unsigned.split('.');
    if (parts.length > 2) return null;

    final wholeRaw = parts[0];
    final fracRaw = parts.length == 2 ? parts[1] : '';

    if (wholeRaw.isEmpty && fracRaw.isEmpty) return null;

    String normalizedWhole;
    if (wholeRaw.isEmpty) {
      normalizedWhole = '0';
    } else if (wholeRaw.contains(',')) {
      if (!_groupedIntPattern.hasMatch(wholeRaw)) return null;
      normalizedWhole = wholeRaw.replaceAll(',', '');
    } else {
      if (!_plainIntPattern.hasMatch(wholeRaw)) return null;
      normalizedWhole = wholeRaw;
    }

    if (fracRaw.isNotEmpty && !_plainIntPattern.hasMatch(fracRaw)) {
      return null;
    }

    final whole = BigInt.tryParse(normalizedWhole);
    if (whole == null) return null;

    var fracCents = 0;
    if (fracRaw.length == 1) {
      fracCents = int.parse(fracRaw) * 10;
    } else if (fracRaw.length >= 2) {
      final twoDigits = int.parse(fracRaw.substring(0, 2));
      final thirdDigit =
          fracRaw.length >= 3 ? int.parse(fracRaw.substring(2, 3)) : 0;
      fracCents = twoDigits + (thirdDigit >= 5 ? 1 : 0);
    }

    final total = whole * BigInt.from(100) + BigInt.from(fracCents);
    final signed = negative ? -total : total;
    if (!signed.isValidInt) return null;
    return Money.fromCents(signed.toInt());
  }

  /// Parses user-entered decimal string (e.g. `"12.50"` or `"1,000.50"`).
  /// Returns `null` if malformed or on integer overflow.
  static Money? tryParse(String input) {
    final trimmed = input.trim();
    if (trimmed.isEmpty) return null;
    if (!_userInputPattern.hasMatch(trimmed)) {
      return null;
    }
    return _parseDecimalString(trimmed);
  }

  /// Parses user-entered non-negative decimal string. Returns `null` if invalid or `< 0`.
  static Money? tryParseNonNegative(String input) {
    final parsed = tryParse(input);
    if (parsed == null || parsed.cents < 0) return null;
    return parsed;
  }

  double get asDouble => cents / 100.0;

  /// Canonical 2-decimal string for API request payloads (e.g. `"19.99"`).
  String toDecimalString() {
    final abs = cents.abs();
    final whole = abs ~/ 100;
    final rem = (abs % 100).toString().padLeft(2, '0');
    return cents < 0 ? '-$whole.$rem' : '$whole.$rem';
  }

  /// Localized currency formatting (defaults to USD `$` for v1).
  String format({String symbol = r'$', String locale = 'en_US'}) {
    final key = '$locale|$symbol';
    final formatter = _formatCache.putIfAbsent(
      key,
      () => NumberFormat.currency(
        locale: locale,
        symbol: symbol,
        decimalDigits: 2,
      ),
    );
    return formatter.format(asDouble);
  }

  Money operator +(Money other) => Money.fromCents(cents + other.cents);
  Money operator -(Money other) => Money.fromCents(cents - other.cents);
  Money operator *(int quantity) => Money.fromCents(cents * quantity);

  /// Computes a percentage of this amount with half-up rounding (e.g. 15% of $10.00 = $1.50).
  /// Guards non-finite values and avoids IEEE-754 floating-point drift.
  Money percentage(num percent) {
    if (!percent.isFinite || cents == 0 || percent == 0) return Money.zero;
    final pctStr = percent.toStringAsFixed(6);
    final pctNeg = pctStr.startsWith('-');
    final pctUnsigned = pctNeg ? pctStr.substring(1) : pctStr;
    final parts = pctUnsigned.split('.');
    final pctMicros = BigInt.parse(parts[0]) * BigInt.from(1000000) +
        BigInt.parse(parts[1]);
    final signedPctMicros = pctNeg ? -pctMicros : pctMicros;

    final numerator = BigInt.from(cents) * signedPctMicros;
    final denom = BigInt.from(100000000); // 100 * 10^6
    final negativeResult = numerator.isNegative;
    final absNum = numerator.abs();
    final quotient = absNum ~/ denom;
    final remainder = absNum % denom;
    final rounded =
        remainder * BigInt.two >= denom ? quotient + BigInt.one : quotient;
    final signedResult = negativeResult ? -rounded : rounded;
    if (!signedResult.isValidInt) return Money.zero;
    return Money.fromCents(signedResult.toInt());
  }

  Money clampMinZero() => cents < 0 ? Money.zero : this;

  bool operator >(Money other) => cents > other.cents;
  bool operator >=(Money other) => cents >= other.cents;
  bool operator <(Money other) => cents < other.cents;
  bool operator <=(Money other) => cents <= other.cents;

  @override
  int compareTo(Money other) => cents.compareTo(other.cents);

  @override
  List<Object?> get props => [cents];

  @override
  String toString() => toDecimalString();
}
