import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/theme/oklch.dart';
import 'package:mtecom_app/core/theme/vendor_themes.dart';

void main() {
  test('all 43 tweakcn vendor themes (86 light/dark variants) meet WCAG AA 4.5:1 contrast', () {
    expect(VendorThemes.all.length, 43);

    for (final preset in VendorThemes.all) {
      for (final mode in const ['light', 'dark']) {
        final theme = VendorThemes.buildThemeData(
          themeName: preset.name,
          mode: mode,
        );
        final scheme = theme.colorScheme;
        final primaryContrast =
            OklchColor.contrastRatio(scheme.onPrimary, scheme.primary);
        final surfaceContrast =
            OklchColor.contrastRatio(scheme.onSurface, scheme.surface);

        expect(
          primaryContrast,
          greaterThanOrEqualTo(4.5),
          reason: '${preset.name}-$mode onPrimary/primary contrast too low ($primaryContrast)',
        );
        expect(
          surfaceContrast,
          greaterThanOrEqualTo(4.5),
          reason: '${preset.name}-$mode onSurface/surface contrast too low ($surfaceContrast)',
        );
      }
    }
  });
}
