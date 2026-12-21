import '../config/app_env.dart';

/// Resolves relative `/static/...` backend paths against [AppEnv.apiBaseUrl]
/// while preserving absolute `http://` / `https://` URLs.
class MediaUrl {
  MediaUrl._();

  static String? resolve(String? rawUrl, {String? baseUrl}) {
    if (rawUrl == null) return null;
    final trimmed = rawUrl.trim();
    if (trimmed.isEmpty) return null;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    final root = baseUrl ?? AppEnv.apiBaseUrl;
    if (trimmed.startsWith('/')) {
      return '$root$trimmed';
    }
    return '$root/$trimmed';
  }
}
