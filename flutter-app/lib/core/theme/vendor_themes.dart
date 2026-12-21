import 'package:flutter/material.dart';
import 'app_semantic_colors.dart';
import 'app_theme.dart';
import 'oklch.dart';
import 'vendor_themes_data.g.dart';

class VendorThemePalette {
  final Color background;
  final Color foreground;
  final Color card;
  final Color primary;
  final Color primaryForeground;
  final Color secondary;
  final Color accent;
  final Color muted;
  final Color border;

  const VendorThemePalette({
    required this.background,
    required this.foreground,
    required this.card,
    required this.primary,
    required this.primaryForeground,
    required this.secondary,
    required this.accent,
    required this.muted,
    required this.border,
  });
}

class VendorThemePreset {
  final String name;
  final String title;
  final String group;
  final VendorThemePalette light;
  final VendorThemePalette dark;

  const VendorThemePreset({
    required this.name,
    required this.title,
    required this.group,
    required this.light,
    required this.dark,
  });
}

/// All 43 tweakcn vendor themes generated from `nextjs-app/src/theme/styles/themes/*.css`.
/// Regenerate via `node nextjs-app/scripts/export-flutter-themes.mjs --out flutter-app/lib/core/theme/vendor_themes_data.g.dart`.
class VendorThemes {
  VendorThemes._();

  static const List<VendorThemePreset> all = generatedVendorThemes;

  static final Map<String, VendorThemePreset> _byName =
      <String, VendorThemePreset>{
    for (final preset in all) preset.name.toLowerCase(): preset,
  };

  static VendorThemePreset resolvePreset(String? name) {
    if (name == null || name.trim().isEmpty) return all.first;
    return _byName[name.trim().toLowerCase()] ?? all.first;
  }

  static final Map<(String, Brightness), ThemeData> _themeCache =
      <(String, Brightness), ThemeData>{};

  /// Builds a scoped Material 3 [ThemeData] for a vendor storefront with guaranteed
  /// WCAG AA (>= 4.5:1) contrast on primary and surface foregrounds.
  ///
  /// Memoized by `(preset.name, brightness)` so repeated `BlocBuilder` emits
  /// do not reconstruct identical [ThemeData] objects.
  static ThemeData buildThemeData({
    String? themeName,
    String? mode,
    Brightness? platformBrightness,
  }) {
    final preset = resolvePreset(themeName);
    final normalizedMode = mode?.trim().toLowerCase();
    final isDark = normalizedMode == 'dark' ||
        (normalizedMode == 'system' && platformBrightness == Brightness.dark);
    final brightness = isDark ? Brightness.dark : Brightness.light;
    final cacheKey = (preset.name, brightness);
    final cached = _themeCache[cacheKey];
    if (cached != null) return cached;
    final p = isDark ? preset.dark : preset.light;

    final safeOnPrimary = OklchColor.ensureContrast(
      preferred: p.primaryForeground,
      background: p.primary,
    );
    final safeOnSurface = OklchColor.ensureContrast(
      preferred: p.foreground,
      background: p.background,
    );
    final safeOnCard = OklchColor.ensureContrast(
      preferred: p.foreground,
      background: p.card,
    );
    final safeOnSecondary = OklchColor.ensureContrast(
      preferred: p.foreground,
      background: p.secondary,
    );
    final safeOnAccent = OklchColor.ensureContrast(
      preferred: p.foreground,
      background: p.accent,
    );
    final mutedFg = Color.lerp(safeOnSurface, p.background, 0.38)!;

    final baseSemantic =
        isDark ? AppSemanticColors.dark : AppSemanticColors.light;
    final vendorSemantic = baseSemantic.copyWith(
      border: p.border,
      subtleSurface: p.muted,
      mutedForeground: mutedFg,
    );

    final colorScheme = ColorScheme(
      brightness: brightness,
      primary: p.primary,
      onPrimary: safeOnPrimary,
      primaryContainer: p.primary.withValues(alpha: isDark ? 0.22 : 0.12),
      onPrimaryContainer: safeOnSurface,
      secondary: p.secondary,
      onSecondary: safeOnSecondary,
      tertiary: p.accent,
      onTertiary: safeOnAccent,
      error: isDark ? const Color(0xFFF87171) : const Color(0xFFDC2626),
      onError: isDark ? const Color(0xFF000000) : const Color(0xFFFFFFFF),
      surface: p.background,
      onSurface: safeOnSurface,
      onSurfaceVariant: mutedFg,
      surfaceContainerHighest: p.muted,
      outline: p.border,
      outlineVariant: p.border,
    );

    final theme = ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: colorScheme,
      extensions: <ThemeExtension<dynamic>>[vendorSemantic],
      fontFamily: AppTheme.fontFamily,
      scaffoldBackgroundColor: p.background,
      appBarTheme: AppBarTheme(
        backgroundColor: p.card,
        foregroundColor: safeOnCard,
        systemOverlayStyle: AppTheme.overlayStyleFor(p.card),
        elevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardThemeData(
        color: p.card,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: p.border),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: p.primary,
          foregroundColor: safeOnPrimary,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: p.primary,
          side: BorderSide(color: p.border),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      ),
      dividerColor: p.border,
    );
    _themeCache[cacheKey] = theme;
    return theme;
  }
}
