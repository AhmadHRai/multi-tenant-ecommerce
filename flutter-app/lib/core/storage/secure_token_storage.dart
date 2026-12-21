import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Abstraction over secure key-value storage for OAuth/JWT tokens.
abstract class TokenStorage {
  Future<String?> getAccessToken();
  Future<String?> getRefreshToken();
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  });
  Future<void> clearTokens();
}

class SecureTokenStorage implements TokenStorage {
  static const String _accessTokenKey = 'mtecom_access_token';
  static const String _refreshTokenKey = 'mtecom_refresh_token';

  final FlutterSecureStorage _storage;

  const SecureTokenStorage(this._storage);

  Future<String?> _safeRead(String key) async {
    try {
      return await _storage.read(key: key);
    } on PlatformException {
      // Recover from corrupted Android Keystore / EncryptedSharedPreferences entries.
      await _safePurgeCorrupted();
      return null;
    } catch (_) {
      return null;
    }
  }

  Future<void> _safePurgeCorrupted() async {
    try {
      await _storage.delete(key: _accessTokenKey);
      await _storage.delete(key: _refreshTokenKey);
    } catch (_) {
      try {
        await _storage.deleteAll();
      } catch (_) {
        // Ignore secondary cleanup failure.
      }
    }
  }

  @override
  Future<String?> getAccessToken() => _safeRead(_accessTokenKey);

  @override
  Future<String?> getRefreshToken() => _safeRead(_refreshTokenKey);

  @override
  Future<void> saveTokens({
    required String accessToken,
    required String refreshToken,
  }) async {
    try {
      // Serialize writes sequentially to avoid Android EncryptedSharedPreferences
      // concurrent write contention.
      await _storage.write(key: _accessTokenKey, value: accessToken);
      await _storage.write(key: _refreshTokenKey, value: refreshToken);
    } on PlatformException {
      await _safePurgeCorrupted();
      try {
        await _storage.write(key: _accessTokenKey, value: accessToken);
        await _storage.write(key: _refreshTokenKey, value: refreshToken);
      } catch (_) {
        // Ignore unrecoverable keystore failure.
      }
    } catch (_) {
      // Ignore unexpected storage error.
    }
  }

  @override
  Future<void> clearTokens() async {
    try {
      await _storage.delete(key: _accessTokenKey);
      await _storage.delete(key: _refreshTokenKey);
    } on PlatformException {
      await _safePurgeCorrupted();
    } catch (_) {
      // Ignore unexpected storage error.
    }
  }
}
