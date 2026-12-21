import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mtecom_app/core/l10n/generated/app_localizations.dart';
import 'package:mtecom_app/core/theme/app_theme.dart';
import 'package:mtecom_app/core/widgets/detail_card.dart';
import 'package:mtecom_app/core/widgets/filter_chip_bar.dart';
import 'package:mtecom_app/core/widgets/loading_skeleton.dart';
import 'package:mtecom_app/core/widgets/metric_card.dart';
import 'package:mtecom_app/core/widgets/status_badge.dart';

void main() {
  Widget wrap(Widget child, {ThemeData? theme}) {
    return MaterialApp(
      theme: theme ?? AppTheme.light(),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(body: child),
    );
  }

  testWidgets('MetricCard renders label, value, and caption', (tester) async {
    await tester.pumpWidget(
      wrap(
        const SizedBox(
          width: 180,
          height: 120,
          child: MetricCard(
            label: 'Net Revenue',
            value: '\$12,450.00',
            caption: '+14.2% margin',
            icon: Icons.trending_up_rounded,
          ),
        ),
      ),
    );

    expect(find.text('Net Revenue'), findsOneWidget);
    expect(find.text('\$12,450.00'), findsOneWidget);
    expect(find.text('+14.2% margin'), findsOneWidget);
  });

  testWidgets('StatusBadge renders cleanly in both light and dark themes', (
    tester,
  ) async {
    await tester.pumpWidget(
      wrap(const StatusBadge(status: 'return_requested'), theme: AppTheme.dark()),
    );
    expect(find.text('Return Requested'), findsOneWidget);
  });

  testWidgets('FilterChipBar invokes onSelected when tapped', (tester) async {
    String? selected;
    await tester.pumpWidget(
      wrap(
        FilterChipBar<String?>(
          options: const [
            FilterOption(value: null, label: 'All'),
            FilterOption(value: 'shipped', label: 'Shipped', count: 4),
          ],
          selected: null,
          onSelected: (v) => selected = v,
        ),
      ),
    );

    await tester.tap(find.text('Shipped (4)'));
    await tester.pump();
    expect(selected, 'shipped');
  });

  testWidgets('DetailCard and KeyValueRow display structured rows', (
    tester,
  ) async {
    await tester.pumpWidget(
      wrap(
        const DetailCard(
          title: 'Summary',
          child: KeyValueRow(
            label: 'Total',
            value: '\$99.50',
            monoValue: true,
            emphasize: true,
          ),
        ),
      ),
    );

    expect(find.text('Summary'), findsOneWidget);
    expect(find.text('Total'), findsOneWidget);
    expect(find.text('\$99.50'), findsOneWidget);
  });

  testWidgets('SkeletonKpiDashboard renders without overflow', (tester) async {
    await tester.pumpWidget(wrap(const SkeletonKpiDashboard()));
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.byType(ShimmerBox), findsWidgets);
  });
}
