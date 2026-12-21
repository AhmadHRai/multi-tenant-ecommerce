import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

/// Non-sensitive persistent app preferences (guest ID, active vendor, theme, config cache).
class AppPreferences {
  static const String _guestIdKey = 'mtecom_guest_id';
  static const String _activeVendorIdKey = 'mtecom_active_vendor_id';
  static const String _themeModeKey = 'mtecom_theme_mode';
  static const String _localeCodeKey = 'mtecom_locale_code';
  static const String _appModeKey = 'mtecom_app_mode';
  static const String _cachedAppConfigKey = 'mtecom_cached_app_config';
  static const String _compareProductIdsKey = 'mtecom_compare_product_ids';

  final SharedPreferences _prefs;
  final Uuid _uuid;

  AppPreferences(this._prefs, {Uuid? uuid}) : _uuid = uuid ?? const Uuid();

  /// Returns existing guest cart ID without creating one.
  String? getGuestIdOrNull() => _prefs.getString(_guestIdKey);

  /// Returns existing guest cart ID or generates and persists a new UUID.
  Future<String> getOrCreateGuestId() async {
    final existing = _prefs.getString(_guestIdKey);
    if (existing != null && existing.isNotEmpty) return existing;
    final generated = _uuid.v4();
    await _prefs.setString(_guestIdKey, generated);
    return generated;
  }

  Future<void> clearGuestId() => _prefs.remove(_guestIdKey);

  String? getActiveVendorId() => _prefs.getString(_activeVendorIdKey);

  Future<void> setActiveVendorId(String? vendorId) async {
    if (vendorId == null || vendorId.isEmpty) {
      await _prefs.remove(_activeVendorIdKey);
    } else {
      await _prefs.setString(_activeVendorIdKey, vendorId);
    }
  }

  ThemeMode getThemeMode() {
    final raw = _prefs.getString(_themeModeKey);
    switch (raw) {
      case 'light':
        return ThemeMode.light;
      case 'dark':
        return ThemeMode.dark;
      default:
        return ThemeMode.system;
    }
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    final value = switch (mode) {
      ThemeMode.light => 'light',
      ThemeMode.dark => 'dark',
      ThemeMode.system => 'system',
    };
    await _prefs.setString(_themeModeKey, value);
  }

  String? getLocaleCode() => _prefs.getString(_localeCodeKey);

  Future<void> setLocaleCode(String code) =>
      _prefs.setString(_localeCodeKey, code);

  bool isMerchantModePreferred() =>
      _prefs.getString(_appModeKey) == 'merchant';

  Future<void> setMerchantModePreferred(bool isMerchant) {
    return _prefs.setString(_appModeKey, isMerchant ? 'merchant' : 'buyer');
  }

  Map<String, dynamic>? getCachedAppConfig() {
    final raw = _prefs.getString(_cachedAppConfigKey);
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      return decoded is Map<String, dynamic> ? decoded : null;
    } catch (_) {
      return null;
    }
  }

  Future<void> saveCachedAppConfig(Map<String, dynamic> json) {
    return _prefs.setString(_cachedAppConfigKey, jsonEncode(json));
  }

  List<String> getCompareProductIds() {
    return _prefs.getStringList(_compareProductIdsKey) ?? const [];
  }

  Future<void> setCompareProductIds(List<String> ids) {
    return _prefs.setStringList(_compareProductIdsKey, ids.take(4).toList());
  }

  /// Clears user-scoped preferences on logout to prevent cross-account leakage.
  Future<void> clearUserSessionPrefs() async {
    await Future.wait([
      _prefs.remove(_activeVendorIdKey),
      _prefs.remove(_guestIdKey),
      _prefs.setString(_appModeKey, 'buyer'),
    ]);
  }
}
