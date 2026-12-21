import 'dart:async';

import 'package:bloc_test/bloc_test.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:mocktail/mocktail.dart';
import 'package:mtecom_app/core/di/injection_container.dart';
import 'package:mtecom_app/core/error/failures.dart';
import 'package:mtecom_app/core/l10n/generated/app_localizations.dart';
import 'package:mtecom_app/core/models/money.dart';
import 'package:mtecom_app/core/models/paginated_response.dart';
import 'package:mtecom_app/core/models/pagination_meta.dart';
import 'package:mtecom_app/core/theme/app_theme.dart';
import 'package:mtecom_app/core/widgets/loading_skeleton.dart';
import 'package:mtecom_app/core/widgets/status_badge.dart';
import 'package:mtecom_app/features/auth/domain/entities/auth_user.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_bloc.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_event.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_state.dart';
import 'package:mtecom_app/features/erp_ops/data/repositories/erp_ops_repository.dart';
import 'package:mtecom_app/features/erp_ops/presentation/cubit/erp_ops_cubits.dart';
import 'package:mtecom_app/features/erp_ops/presentation/screens/erp_storefront_customizer_screen.dart';
import 'package:mtecom_app/features/erp_overview/data/repositories/erp_analytics_repository.dart';
import 'package:mtecom_app/features/erp_overview/presentation/cubit/erp_overview_cubit.dart';
import 'package:mtecom_app/features/storefront/data/repositories/storefront_repository.dart';
import 'package:mtecom_app/features/storefront/domain/entities/storefront_entities.dart';

class _MockAuthBloc extends MockBloc<AuthEvent, AuthState> implements AuthBloc {}

class _MockErpOpsRepository extends Mock implements ErpOpsRepository {}

class _MockStorefrontRepository extends Mock implements StorefrontRepository {}

class _MockErpAnalyticsRepository extends Mock
    implements ErpAnalyticsRepository {}

void main() {
  Widget wrapLocalized(Widget child, {Locale locale = const Locale('en')}) {
    return MaterialApp(
      locale: locale,
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      theme: AppTheme.light(),
      home: Scaffold(body: child),
    );
  }

  tearDown(() async {
    await sl.reset();
  });

  testWidgets(
    'ErpStorefrontCustomizerScreen renders cleanly when themeMode is system',
    (tester) async {
      final authBloc = _MockAuthBloc();
      final opsRepo = _MockErpOpsRepository();
      final storefrontRepo = _MockStorefrontRepository();

      const membership = VendorMembership(
        id: 'm1',
        vendorId: 'v1',
        status: 'active',
        role: VendorRoleSummary(
          id: 'r1',
          slug: 'owner',
          name: 'Owner',
          permissions: ['*'],
        ),
        vendor: VendorSummary(
          id: 'v1',
          slug: 'demo-store',
          name: 'Demo Store',
          status: 'active',
        ),
      );
      when(() => authBloc.state).thenReturn(
        const AuthState(
          status: AuthStatus.authenticated,
          memberships: [membership],
          activeVendorId: 'v1',
          appMode: AppMode.merchant,
        ),
      );

      when(() => storefrontRepo.fetchVendorBySlug('demo-store')).thenAnswer(
        (_) async => const Right(
          VendorStorefrontProfile(
            id: 'v1',
            slug: 'demo-store',
            name: 'Demo Store',
            status: 'active',
            flatShippingFee: Money.zero,
            themeName: 'default',
            themeMode: 'system',
          ),
        ),
      );
      when(() => opsRepo.fetchAllSections('v1')).thenAnswer(
        (_) async => const Right(<StoreSectionItem>[]),
      );

      sl.registerFactory<ErpStorefrontCustomizerCubit>(
        () => ErpStorefrontCustomizerCubit(
          opsRepository: opsRepo,
          storefrontRepository: storefrontRepo,
        ),
      );

      await tester.pumpWidget(
        BlocProvider<AuthBloc>.value(
          value: authBloc,
          child: wrapLocalized(const ErpStorefrontCustomizerScreen()),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.byType(SegmentedButton<String>), findsOneWidget);
      expect(find.text('System'), findsOneWidget);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('StatusBadge renders Low Stock and Default labels cleanly', (
    tester,
  ) async {
    await tester.pumpWidget(
      wrapLocalized(
        const Row(
          children: [
            StatusBadge(status: 'low_stock'),
            StatusBadge(status: 'default'),
          ],
        ),
      ),
    );

    expect(find.text('Low Stock'), findsOneWidget);
    expect(find.text('Default'), findsOneWidget);
  });

  testWidgets('SkeletonProductGrid renders with ShimmerScope in LTR and RTL', (
    tester,
  ) async {
    await tester.pumpWidget(
      wrapLocalized(
        const SizedBox(
          width: 400,
          height: 600,
          child: SkeletonProductGrid(itemCount: 4),
        ),
        locale: const Locale('en'),
      ),
    );
    expect(find.byType(ShimmerScope), findsOneWidget);

    await tester.pumpWidget(
      wrapLocalized(
        const SizedBox(
          width: 400,
          height: 600,
          child: SkeletonProductGrid(itemCount: 4),
        ),
        locale: const Locale('ar'),
      ),
    );
    expect(find.byType(ShimmerScope), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  test('ErpOverviewCubit clears Vendor A data immediately when switching to Vendor B', () async {
    final repo = _MockErpAnalyticsRepository();
    final cubit = ErpOverviewCubit(repo);

    const overviewA = ErpAnalyticsOverview(
      gmv: Money.fromCents(50000),
      netRevenue: Money.fromCents(45000),
      cogs: Money.fromCents(20000),
      grossProfit: Money.fromCents(25000),
      grossMarginPct: 55.5,
      orderCount: 12,
      aov: Money.fromCents(3750),
      lowStockCount: 2,
      inventoryValuation: Money.fromCents(100000),
    );

    when(
      () => repo.fetchOverview(
        'vendor-a',
        from: any(named: 'from'),
        to: any(named: 'to'),
      ),
    ).thenAnswer((_) async => const Right(overviewA));
    when(
      () => repo.fetchSalesSeries(
        'vendor-a',
        from: any(named: 'from'),
        to: any(named: 'to'),
        granularity: any(named: 'granularity'),
      ),
    ).thenAnswer((_) async => const Right(<SalesSeriesPoint>[]));
    when(
      () => repo.fetchTopProducts(
        'vendor-a',
        from: any(named: 'from'),
        to: any(named: 'to'),
      ),
    ).thenAnswer(
      (_) async => const Right(
        PaginatedResponse<TopProductMetric>(
          data: [],
          meta: PaginationMeta(
            total: 0,
            page: 1,
            limit: 20,
            totalPages: 1,
          ),
        ),
      ),
    );
    when(() => repo.fetchReorderQueue('vendor-a')).thenAnswer(
      (_) async => const Right(
        PaginatedResponse<ReorderQueueItem>(
          data: [],
          meta: PaginationMeta(
            total: 0,
            page: 1,
            limit: 20,
            totalPages: 1,
          ),
        ),
      ),
    );

    await cubit.load('vendor-a');
    expect(cubit.state.loadedVendorId, 'vendor-a');
    expect(cubit.state.overview, overviewA);

    final vendorBCompleter =
        Completer<Either<Failure, ErpAnalyticsOverview>>();
    when(
      () => repo.fetchOverview(
        'vendor-b',
        from: any(named: 'from'),
        to: any(named: 'to'),
      ),
    ).thenAnswer((_) => vendorBCompleter.future);
    when(
      () => repo.fetchSalesSeries(
        'vendor-b',
        from: any(named: 'from'),
        to: any(named: 'to'),
        granularity: any(named: 'granularity'),
      ),
    ).thenAnswer(
      (_) async => const Left(NetworkFailure(message: 'offline')),
    );
    when(
      () => repo.fetchTopProducts(
        'vendor-b',
        from: any(named: 'from'),
        to: any(named: 'to'),
      ),
    ).thenAnswer(
      (_) async => const Left(NetworkFailure(message: 'offline')),
    );
    when(() => repo.fetchReorderQueue('vendor-b')).thenAnswer(
      (_) async => const Left(NetworkFailure(message: 'offline')),
    );

    final loadBFuture = cubit.load('vendor-b');
    expect(cubit.state.loadedVendorId, 'vendor-b');
    expect(cubit.state.overview, isNull);
    expect(cubit.state.isLoading, isTrue);

    vendorBCompleter.complete(const Left(NetworkFailure(message: 'offline')));
    await loadBFuture;
    expect(cubit.state.overview, isNull);
    expect(cubit.state.failure, isA<NetworkFailure>());
    await cubit.close();
  });
}
