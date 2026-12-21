import '../error/exceptions.dart';
import '../models/money.dart';

/// Strict, fail-fast JSON reader for deserializing `nestjs-api` payloads.
///
/// Replaces permissive `json['field']?.toString() ?? ''` patterns so backend
/// schema drift surfaces immediately as [JsonParseException] -> [ParsingFailure]
/// rather than silently fabricating defaults.
class JsonReader {
  final Map<String, dynamic> json;
  final String entity;

  const JsonReader(this.json, this.entity);

  static Map<String, dynamic> requireMap(
    Object? raw, {
    required String context,
  }) {
    if (raw is Map<String, dynamic>) {
      return raw;
    }
    if (raw is Map) {
      final result = <String, dynamic>{};
      for (final entry in raw.entries) {
        if (entry.key is! String) {
          throw JsonParseException(
            entity: context,
            field: '<root>',
            expected: 'Map<String, dynamic>',
            actual: raw,
            message: '$context: expected string map keys, got ${entry.key.runtimeType}',
          );
        }
        result[entry.key as String] = entry.value;
      }
      return result;
    }
    throw JsonParseException(
      entity: context,
      field: '<root>',
      expected: 'Map<String, dynamic>',
      actual: raw,
      message: '$context: expected JSON object, got ${raw.runtimeType}',
    );
  }

  static List<Object?> requireList(
    Object? raw, {
    required String context,
  }) {
    if (raw is List) {
      return List<Object?>.unmodifiable(raw);
    }
    throw JsonParseException(
      entity: context,
      field: '<root>',
      expected: 'List',
      actual: raw,
      message: '$context: expected JSON array, got ${raw.runtimeType}',
    );
  }

  static List<T> requireObjectList<T>(
    Object? raw, {
    required String context,
    required T Function(Map<String, dynamic>) parser,
  }) {
    final list = requireList(raw, context: context);
    final result = <T>[];
    for (var i = 0; i < list.length; i++) {
      final item = requireMap(list[i], context: '$context[$i]');
      result.add(parser(item));
    }
    return List<T>.unmodifiable(result);
  }

  (String, Object?) _resolve(String key, List<String> aliases) {
    if (json.containsKey(key) && json[key] != null) {
      return (key, json[key]);
    }
    for (final alias in aliases) {
      if (json.containsKey(alias) && json[alias] != null) {
        return (alias, json[alias]);
      }
    }
    if (json.containsKey(key)) {
      return (key, json[key]);
    }
    for (final alias in aliases) {
      if (json.containsKey(alias)) {
        return (alias, json[alias]);
      }
    }
    return (key, null);
  }

  Never _fail(String field, String expected, Object? actual) {
    throw JsonParseException(
      entity: entity,
      field: field,
      expected: expected,
      actual: actual,
      message:
          '$entity.$field: expected $expected, got ${actual == null ? 'null' : '${actual.runtimeType}($actual)'}',
    );
  }

  String reqString(
    String key, {
    List<String> aliases = const [],
    bool allowEmpty = false,
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value is! String) {
      _fail(field, 'String', value);
    }
    if (!allowEmpty && value.isEmpty) {
      _fail(field, 'non-empty String', value);
    }
    return value;
  }

  String? optString(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value == null) return null;
    if (value is! String) {
      _fail(field, 'String?', value);
    }
    return value;
  }

  String reqEnum(
    String key,
    Set<String> allowed, {
    List<String> aliases = const [],
  }) {
    final value = reqString(key, aliases: aliases);
    if (!allowed.contains(value)) {
      _fail(key, 'one of ${allowed.join('|')}', value);
    }
    return value;
  }

  int reqInt(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value is int) return value;
    if (value is num && value.isFinite && value == value.truncateToDouble()) {
      return value.toInt();
    }
    if (value is String) {
      final parsed = int.tryParse(value.trim());
      if (parsed != null) return parsed;
    }
    _fail(field, 'int', value);
  }

  int? optInt(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value == null) return null;
    if (value is int) return value;
    if (value is num && value.isFinite && value == value.truncateToDouble()) {
      return value.toInt();
    }
    if (value is String) {
      final parsed = int.tryParse(value.trim());
      if (parsed != null) return parsed;
    }
    _fail(field, 'int?', value);
  }

  double reqDouble(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value is num && value.isFinite) return value.toDouble();
    if (value is String) {
      final parsed = double.tryParse(value.trim());
      if (parsed != null && parsed.isFinite) return parsed;
    }
    _fail(field, 'double', value);
  }

  double? optDouble(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value == null) return null;
    if (value is num && value.isFinite) return value.toDouble();
    if (value is String) {
      final parsed = double.tryParse(value.trim());
      if (parsed != null && parsed.isFinite) return parsed;
    }
    _fail(field, 'double?', value);
  }

  bool reqBool(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value is bool) return value;
    _fail(field, 'bool', value);
  }

  bool? optBool(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value == null) return null;
    if (value is bool) return value;
    _fail(field, 'bool?', value);
  }

  DateTime reqDateTime(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value is DateTime) return value;
    if (value is String) {
      final parsed = DateTime.tryParse(value);
      if (parsed != null) return parsed;
    }
    _fail(field, 'ISO-8601 DateTime', value);
  }

  DateTime? optDateTime(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value == null) return null;
    if (value is DateTime) return value;
    if (value is String) {
      final parsed = DateTime.tryParse(value);
      if (parsed != null) return parsed;
    }
    _fail(field, 'ISO-8601 DateTime?', value);
  }

  Money reqMoney(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    try {
      return Money.parseStrict(value);
    } on FormatException {
      _fail(field, 'Money', value);
    }
  }

  Money? optMoney(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value == null) return null;
    try {
      return Money.parseStrict(value);
    } on FormatException {
      _fail(field, 'Money?', value);
    }
  }

  Map<String, dynamic> reqMap(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    try {
      return requireMap(value, context: '$entity.$field');
    } on JsonParseException {
      _fail(field, 'Map<String, dynamic>', value);
    }
  }

  Map<String, dynamic>? optMap(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value == null) return null;
    try {
      return requireMap(value, context: '$entity.$field');
    } on JsonParseException {
      _fail(field, 'Map<String, dynamic>?', value);
    }
  }

  List<T> reqList<T>(
    String key,
    T Function(Map<String, dynamic>) parser, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value is! List) {
      _fail(field, 'List<Map<String, dynamic>>', value);
    }
    return requireObjectList<T>(
      value,
      context: '$entity.$field',
      parser: parser,
    );
  }

  List<T>? optList<T>(
    String key,
    T Function(Map<String, dynamic>) parser, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value == null) return null;
    if (value is! List) {
      _fail(field, 'List<Map<String, dynamic>>?', value);
    }
    return requireObjectList<T>(
      value,
      context: '$entity.$field',
      parser: parser,
    );
  }

  List<String> reqStringList(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value is! List) {
      _fail(field, 'List<String>', value);
    }
    final result = <String>[];
    for (var i = 0; i < value.length; i++) {
      final item = value[i];
      if (item is! String) {
        _fail('$field[$i]', 'String', item);
      }
      result.add(item);
    }
    return List<String>.unmodifiable(result);
  }

  List<String>? optStringList(
    String key, {
    List<String> aliases = const [],
  }) {
    final (field, value) = _resolve(key, aliases);
    if (value == null) return null;
    if (value is! List) {
      _fail(field, 'List<String>?', value);
    }
    final result = <String>[];
    for (var i = 0; i < value.length; i++) {
      final item = value[i];
      if (item is! String) {
        _fail('$field[$i]', 'String', item);
      }
      result.add(item);
    }
    return List<String>.unmodifiable(result);
  }
}
