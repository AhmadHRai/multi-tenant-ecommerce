import 'dart:math' as math;
import 'dart:ui';

/// Pure-Dart OKLCH → sRGB color conversion and WCAG contrast helpers.
class OklchColor {
  OklchColor._();

  /// Converts OKLCH `(l in 0..1, c >= 0, hDeg in 0..360)` into a Flutter [Color].
  static Color toColor(double l, double c, double hDeg, {double alpha = 1.0}) {
    final hRad = hDeg * math.pi / 180.0;
    final a = c * math.cos(hRad);
    final b = c * math.sin(hRad);

    final l_ = l + 0.3963377774 * a + 0.2158037573 * b;
    final m_ = l - 0.1055613458 * a - 0.0638541728 * b;
    final s_ = l - 0.0894841775 * a - 1.2914855480 * b;

    final l3 = l_ * l_ * l_;
    final m3 = m_ * m_ * m_;
    final s3 = s_ * s_ * s_;

    final linR = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
    final linG = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
    final linB = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

    return Color.fromARGB(
      (alpha.clamp(0.0, 1.0) * 255).round(),
      _linearToSrgbByte(linR),
      _linearToSrgbByte(linG),
      _linearToSrgbByte(linB),
    );
  }

  static int _linearToSrgbByte(double x) {
    final clamped = x.clamp(0.0, 1.0);
    final srgb = clamped <= 0.0031308
        ? 12.92 * clamped
        : 1.055 * math.pow(clamped, 1.0 / 2.4).toDouble() - 0.055;
    return (srgb.clamp(0.0, 1.0) * 255).round();
  }

  /// Computes WCAG 2.1 contrast ratio between [foreground] and [background].
  static double contrastRatio(Color foreground, Color background) {
    final l1 = foreground.computeLuminance();
    final l2 = background.computeLuminance();
    final lighter = math.max(l1, l2);
    final darker = math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  /// Guarantees at least [minRatio] (default WCAG AA 4.5:1) contrast against [background],
  /// falling back to pure black or white if [preferred] does not meet the threshold.
  static Color ensureContrast({
    required Color preferred,
    required Color background,
    double minRatio = 4.5,
  }) {
    if (contrastRatio(preferred, background) >= minRatio) {
      return preferred;
    }
    const white = Color(0xFFFFFFFF);
    const black = Color(0xFF000000);
    return contrastRatio(white, background) >= contrastRatio(black, background)
        ? white
        : black;
  }
}
