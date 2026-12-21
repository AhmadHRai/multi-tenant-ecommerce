import 'package:flex_color_scheme/flex_color_scheme.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'app_semantic_colors.dart';

/// MTEcom Material 3 global design system for Marketplace and Merchant ERP.
class AppTheme {
  AppTheme._();

  static const String fontFamily = 'Inter';
  static const String monoFontFamily = 'DMMono';

  /// Returns a tabular-figure monospace [TextStyle] for prices, KPIs, and SKUs.
  static TextStyle monoStyle(TextStyle? base, {FontWeight? fontWeight}) {
    return (base ?? const TextStyle()).copyWith(
      fontFamily: monoFontFamily,
      fontWeight: fontWeight,
      fontFeatures: const [FontFeature.tabularFigures()],
    );
  }

  /// Computes a [SystemUiOverlayStyle] whose status bar clock/battery icons
  /// always contrast against [background] on both Android and iOS.
  static SystemUiOverlayStyle overlayStyleFor(Color background) {
    final isLightBg =
        ThemeData.estimateBrightnessForColor(background) == Brightness.light;
    return SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: isLightBg ? Brightness.dark : Brightness.light,
      statusBarBrightness: isLightBg ? Brightness.light : Brightness.dark,
      systemNavigationBarColor: background,
      systemNavigationBarIconBrightness:
          isLightBg ? Brightness.dark : Brightness.light,
    );
  }

  static const FlexSchemeColor _lightColors = FlexSchemeColor(
    primary: Color(0xFF18181B),
    primaryContainer: Color(0xFFF4F4F5),
    secondary: Color(0xFF2563EB),
    secondaryContainer: Color(0xFFDBEAFE),
    tertiary: Color(0xFF059669),
    tertiaryContainer: Color(0xFFD1FAE5),
    appBarColor: Color(0xFFFFFFFF),
    error: Color(0xFFDC2626),
  );

  static const FlexSchemeColor _darkColors = FlexSchemeColor(
    primary: Color(0xFFFAFAFA),
    primaryContainer: Color(0xFF27272A),
    secondary: Color(0xFF60A5FA),
    secondaryContainer: Color(0xFF1E3A8A),
    tertiary: Color(0xFF34D399),
    tertiaryContainer: Color(0xFF065F46),
    appBarColor: Color(0xFF09090B),
    error: Color(0xFFF87171),
  );

  static ThemeData light() {
    final base = FlexThemeData.light(
      colors: _lightColors,
      surfaceMode: FlexSurfaceMode.levelSurfacesLowScaffold,
      blendLevel: 4,
      subThemesData: const FlexSubThemesData(
        blendOnLevel: 8,
        useMaterial3Typography: true,
        defaultRadius: 12,
        inputDecoratorRadius: 12,
        inputDecoratorBorderType: FlexInputBorderType.outline,
        cardRadius: 14,
        bottomNavigationBarElevation: 0,
      ),
      fontFamily: fontFamily,
      useMaterial3: true,
    );
    return _applyPolish(
      base: base,
      semantic: AppSemanticColors.light,
      scaffoldBg: const Color(0xFFFAFAFA),
      cardBg: const Color(0xFFFFFFFF),
    );
  }

  static ThemeData dark() {
    final base = FlexThemeData.dark(
      colors: _darkColors,
      surfaceMode: FlexSurfaceMode.levelSurfacesLowScaffold,
      blendLevel: 8,
      subThemesData: const FlexSubThemesData(
        blendOnLevel: 12,
        useMaterial3Typography: true,
        defaultRadius: 12,
        inputDecoratorRadius: 12,
        inputDecoratorBorderType: FlexInputBorderType.outline,
        cardRadius: 14,
        bottomNavigationBarElevation: 0,
      ),
      fontFamily: fontFamily,
      useMaterial3: true,
    );
    return _applyPolish(
      base: base,
      semantic: AppSemanticColors.dark,
      scaffoldBg: const Color(0xFF09090B),
      cardBg: const Color(0xFF111113),
    );
  }

  static ThemeData _applyPolish({
    required ThemeData base,
    required AppSemanticColors semantic,
    required Color scaffoldBg,
    required Color cardBg,
  }) {
    final scheme = base.colorScheme;
    return base.copyWith(
      scaffoldBackgroundColor: scaffoldBg,
      extensions: <ThemeExtension<dynamic>>[semantic],
      appBarTheme: base.appBarTheme.copyWith(
        backgroundColor: scaffoldBg,
        surfaceTintColor: Colors.transparent,
        systemOverlayStyle: overlayStyleFor(scaffoldBg),
        elevation: 0,
        scrolledUnderElevation: 0.5,
        centerTitle: false,
        titleTextStyle: base.textTheme.titleMedium?.copyWith(
          fontWeight: FontWeight.w700,
          color: scheme.onSurface,
          letterSpacing: -0.2,
        ),
      ),
      cardTheme: base.cardTheme.copyWith(
        color: cardBg,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: semantic.border),
        ),
      ),
      dividerTheme: DividerThemeData(
        color: semantic.border,
        thickness: 1,
        space: 1,
      ),
      chipTheme: base.chipTheme.copyWith(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(999),
          side: BorderSide(color: semantic.border),
        ),
        side: BorderSide(color: semantic.border),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      ),
      inputDecorationTheme: base.inputDecorationTheme.copyWith(
        filled: true,
        fillColor: cardBg,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: semantic.border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: semantic.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: scheme.primary, width: 1.5),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(0, 46),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: const TextStyle(
            fontFamily: fontFamily,
            fontWeight: FontWeight.w600,
            fontSize: 14,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(0, 44),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          side: BorderSide(color: semantic.border),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: const TextStyle(
            fontFamily: fontFamily,
            fontWeight: FontWeight.w600,
            fontSize: 14,
          ),
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: cardBg,
        surfaceTintColor: Colors.transparent,
        showDragHandle: true,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: cardBg,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        height: 66,
        indicatorColor: scheme.primaryContainer,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontFamily: fontFamily,
            fontSize: 11,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? scheme.onSurface : semantic.mutedForeground,
          );
        }),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }
}
