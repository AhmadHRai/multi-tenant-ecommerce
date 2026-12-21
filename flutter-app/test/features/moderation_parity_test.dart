import 'package:bloc_test/bloc_test.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:mocktail/mocktail.dart';
import 'package:mtecom_app/core/di/injection_container.dart';
import 'package:mtecom_app/core/error/failures.dart';
import 'package:mtecom_app/core/l10n/generated/app_localizations.dart';
import 'package:mtecom_app/core/theme/app_theme.dart';
import 'package:mtecom_app/core/widgets/error_view.dart';
import 'package:mtecom_app/core/widgets/status_badge.dart';
import 'package:mtecom_app/features/auth/domain/entities/auth_user.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_bloc.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_event.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_state.dart';
import 'package:mtecom_app/features/cart_checkout/domain/entities/cart_entities.dart';
import 'package:mtecom_app/features/cart_checkout/presentation/bloc/cart_bloc.dart';
import 'package:mtecom_app/features/cart_checkout/presentation/screens/cart_screen.dart';
import 'package:mtecom_app/features/erp_catalog/data/repositories/erp_catalog_repository.dart';
import 'package:mtecom_app/features/erp_catalog/presentation/cubit/erp_product_form_cubit.dart';
import 'package:mtecom_app/features/erp_catalog/presentation/screens/erp_product_form_screen.dart';
import 'package:mtecom_app/features/erp_inventory/presentation/cubit/erp_supply_chain_cubits.dart';
import 'package:mtecom_app/features/erp_ops/presentation/cubit/erp_ops_cubits.dart';
import 'package:mtecom_app/features/erp_ops/presentation/screens/erp_reviews_screen.dart';
import 'package:mtecom_app/features/marketplace/data/repositories/marketplace_repository.dart';
import 'package:mtecom_app/features/marketplace/domain/entities/catalog_entities.dart';
import 'package:mtecom_app/features/marketplace/presentation/cubit/compare_cubit.dart';
import 'package:mtecom_app/features/marketplace/presentation/cubit/wishlist_cubit.dart';
import 'package:mtecom_app/features/marketplace/presentation/widgets/product_card.dart';

class _MockAuthBloc extends MockBloc<AuthEvent, AuthState>
    implements AuthBloc {}

class _MockErpCatalogRepo extends Mock implements ErpCatalogRepository {}

class _MockMarketplaceRepo extends Mock implements MarketplaceRepository {}

class _MockErpReviewsCubit extends MockCubit<ErpListState<ReviewItem>>
    implements ErpReviewsCubit {}

class _MockWishlistCubit extends MockCubit<WishlistState>
    implements WishlistCubit {}

class _MockCompareCubit extends MockCubit<CompareState>
    implements CompareCubit {}

class _MockCartBloc extends MockBloc<CartEvent, CartState>
    implements CartBloc {}

void main() {
  const sampleMembership = VendorMembership(
    id: 'mem-1',
    vendorId: 'vnd-1',
    status: 'active',
    role: VendorRoleSummary(
      id: 'role-owner',
      slug: 'owner',
      name: 'Owner',
      permissions: ['*'],
    ),
    vendor: VendorSummary(
      id: 'vnd-1',
      slug: 'demo-store',
      name: 'Demo Store',
      status: 'active',
    ),
  );

  const authedState = AuthState(
    status: AuthStatus.authenticated,
    user: AuthUser(
      id: 'usr-1',
      email: 'merchant@demo.local',
      name: 'Merchant User',
      platformRole: 'buyer',
      status: 'active',
    ),
    memberships: [sampleMembership],
    activeVendorId: 'vnd-1',
  );

  Widget testApp(Widget home) {
    return MaterialApp(
      theme: AppTheme.light(),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: home,
    );
  }

  tearDown(() async {
    await sl.reset();
  });

  group('Catalog & Review Moderation Entity Parsing', () {
    test('ProductItem parses moderation metadata and availability flags', () {
      final activeProduct = ProductItem.fromJson({
        'id': 'prd-1',
        'vendorId': 'vnd-1',
        'categoryId': 'cat-1',
        'title': 'Active Item',
        'description': 'Clean listing',
        'status': 'published',
        'basePrice': '49.99',
        'vendor': {
          'id': 'vnd-1',
          'name': 'Demo Store',
          'slug': 'demo-store',
          'status': 'active',
        },
      });
      expect(activeProduct.isSuspended, isFalse);
      expect(activeProduct.isPubliclyAvailable, isTrue);

      final suspendedProduct = ProductItem.fromJson({
        'id': 'prd-2',
        'vendorId': 'vnd-1',
        'categoryId': 'cat-1',
        'title': 'Blocked Item',
        'description': 'Policy issue',
        'status': 'suspended',
        'moderationReason': 'Counterfeit trademark claim',
        'moderatedAt': '2026-12-14T12:00:00.000Z',
        'basePrice': '99.00',
      });
      expect(suspendedProduct.isSuspended, isTrue);
      expect(suspendedProduct.isPubliclyAvailable, isFalse);
      expect(
        suspendedProduct.moderationReason,
        'Counterfeit trademark claim',
      );
      expect(suspendedProduct.moderatedAt, isNotNull);

      final suspendedVendorProduct = ProductItem.fromJson({
        'id': 'prd-3',
        'vendorId': 'vnd-2',
        'categoryId': 'cat-1',
        'title': 'Published Under Suspended Vendor',
        'description': 'Hidden storefront item',
        'status': 'published',
        'basePrice': '25.00',
        'vendor': {
          'id': 'vnd-2',
          'name': 'Suspended Store',
          'slug': 'suspended-store',
          'status': 'suspended',
        },
      });
      expect(suspendedVendorProduct.isSuspended, isFalse);
      expect(suspendedVendorProduct.isPubliclyAvailable, isFalse);
    });

    test('VendorSummary and ReviewItem parse moderation fields', () {
      final vendor = VendorSummary.fromJson({
        'id': 'vnd-susp',
        'slug': 'paused-store',
        'name': 'Paused Store',
        'status': 'suspended',
        'suspensionReason': 'Pending KYC compliance check',
      });
      expect(vendor.isSuspended, isTrue);
      expect(vendor.suspensionReason, 'Pending KYC compliance check');

      final lockedReview = ReviewItem.fromJson({
        'id': 'rev-1',
        'productId': 'prd-1',
        'userId': 'usr-2',
        'rating': 1,
        'body': 'Abusive content',
        'status': 'removed',
        'moderatedByPlatform': true,
        'moderationReason': 'Abusive language',
        'createdAt': '2026-12-14T12:00:00.000Z',
      });
      expect(lockedReview.status, 'removed');
      expect(lockedReview.body, 'Abusive content');
      expect(lockedReview.moderatedByPlatform, isTrue);
      expect(lockedReview.moderationReason, 'Abusive language');

      final defaultReview = ReviewItem.fromJson(const {
        'id': 'rev-2',
        'productId': 'prd-1',
        'userId': 'usr-3',
        'rating': 5,
        'status': 'published',
        'createdAt': '2026-12-14T12:00:00.000Z',
      });
      expect(defaultReview.status, 'published');
      expect(defaultReview.moderatedByPlatform, isFalse);
      expect(defaultReview.moderationReason, isNull);
    });

    test('MarketplaceRepository.parseWishlistItem preserves moderation & fulfillment flags', () {
      final parsed = MarketplaceRepository.parseWishlistItem({
        'id': 'wl-1',
        'variant': {
          'id': 'var-9',
          'sku': 'WL-9',
          'price': '79.00',
          'stock': 3,
          'product': {
            'id': 'prd-9',
            'vendorId': 'vnd-9',
            'categoryId': 'cat-1',
            'title': 'Wishlisted Suspended Item',
            'description': 'Removed by ops',
            'status': 'suspended',
            'moderationReason': 'Recalled product',
            'moderatedAt': '2026-12-14T15:30:00.000Z',
            'basePrice': '79.00',
            'fastDelivery': true,
            'freeShipping': true,
            'vendor': {
              'id': 'vnd-9',
              'name': 'Paused Vendor',
              'slug': 'paused-vendor',
              'status': 'suspended',
            },
          },
        },
      });

      expect(parsed, isNotNull);
      expect(parsed!.status, 'suspended');
      expect(parsed.isSuspended, isTrue);
      expect(parsed.isPubliclyAvailable, isFalse);
      expect(parsed.moderationReason, 'Recalled product');
      expect(parsed.vendor?.status, 'suspended');
      expect(parsed.fastDelivery, isTrue);
      expect(parsed.freeShipping, isTrue);
    });
  });

  group('Moderation Safety Widgets', () {
    testWidgets(
      'ErpProductFormScreen locks fields and renders moderation notice when suspended',
      (tester) async {
        final mockCatalogRepo = _MockErpCatalogRepo();
        final mockMarketRepo = _MockMarketplaceRepo();
        final mockAuthBloc = _MockAuthBloc();

        when(() => mockAuthBloc.state).thenReturn(authedState);
        when(() => mockMarketRepo.fetchCategories()).thenAnswer(
          (_) async => right(const [
            CategoryItem(id: 'cat-1', name: 'Electronics', slug: 'electronics'),
          ]),
        );

        final suspendedProduct = ProductItem.fromJson({
          'id': 'prd-susp-1',
          'vendorId': 'vnd-1',
          'categoryId': 'cat-1',
          'title': 'Flagged Headphones',
          'description': 'Original merchant description',
          'status': 'suspended',
          'moderationReason': 'Safety compliance hold',
          'basePrice': '120.00',
          'variants': [
            {
              'id': 'var-1',
              'sku': 'HD-01',
              'price': '120.00',
              'stock': 5,
            },
          ],
        });

        when(() => mockCatalogRepo.fetchProductById('vnd-1', 'prd-susp-1'))
            .thenAnswer((_) async => right(suspendedProduct));

        sl.registerFactory<ErpProductFormCubit>(
          () => ErpProductFormCubit(
            catalogRepository: mockCatalogRepo,
            marketplaceRepository: mockMarketRepo,
          ),
        );

        await tester.pumpWidget(
          testApp(
            BlocProvider<AuthBloc>.value(
              value: mockAuthBloc,
              child: ErpProductFormScreen(existing: suspendedProduct),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Suspended by Platform Moderation'), findsOneWidget);
        expect(find.text('Safety compliance hold'), findsOneWidget);
        expect(find.text('Suspended by Platform'), findsOneWidget);
        expect(find.text('Locked by Moderation'), findsOneWidget);

        final saveButton = tester.widget<FilledButton>(
          find.widgetWithText(FilledButton, 'Locked by Moderation'),
        );
        expect(saveButton.onPressed, isNull);
      },
    );

    testWidgets(
      'ErpProductFormScreen surfaces ErrorView when deep-linked productId fails to load',
      (tester) async {
        final mockCatalogRepo = _MockErpCatalogRepo();
        final mockMarketRepo = _MockMarketplaceRepo();
        final mockAuthBloc = _MockAuthBloc();

        when(() => mockAuthBloc.state).thenReturn(authedState);
        when(() => mockMarketRepo.fetchCategories()).thenAnswer(
          (_) async => right(const <CategoryItem>[]),
        );
        when(() => mockCatalogRepo.fetchProductById('vnd-1', 'prd-missing'))
            .thenAnswer(
          (_) async => left(const NotFoundFailure(message: 'Product not found')),
        );

        sl.registerFactory<ErpProductFormCubit>(
          () => ErpProductFormCubit(
            catalogRepository: mockCatalogRepo,
            marketplaceRepository: mockMarketRepo,
          ),
        );

        await tester.pumpWidget(
          testApp(
            BlocProvider<AuthBloc>.value(
              value: mockAuthBloc,
              child: const ErpProductFormScreen(productId: 'prd-missing'),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.byType(ErrorView), findsOneWidget);
        expect(find.widgetWithText(FilledButton, 'Save Product'), findsNothing);
      },
    );

    testWidgets(
      'ErpReviewsScreen hides actions on platform-locked review and surfaces 403 moderation failures',
      (tester) async {
        final mockAuthBloc = _MockAuthBloc();
        final mockReviewsCubit = _MockErpReviewsCubit();

        when(() => mockAuthBloc.state).thenReturn(authedState);
        when(() => mockReviewsCubit.load(any())).thenAnswer((_) async {});

        final lockedReview = ReviewItem.fromJson({
          'id': 'rev-locked',
          'productId': 'prd-1',
          'userId': 'usr-2',
          'productTitle': 'Locked Product Review',
          'rating': 1,
          'body': 'Removed by platform team',
          'status': 'removed',
          'moderatedByPlatform': true,
          'moderationReason': 'Spam link detected',
          'createdAt': '2026-12-14T12:00:00.000Z',
        });
        final vendorReview = ReviewItem.fromJson({
          'id': 'rev-flagged',
          'productId': 'prd-2',
          'userId': 'usr-3',
          'productTitle': 'Vendor Flagged Review',
          'rating': 3,
          'body': 'Needs merchant triage',
          'status': 'flagged',
          'moderatedByPlatform': false,
          'createdAt': '2026-12-14T12:00:00.000Z',
        });

        when(() => mockReviewsCubit.state).thenReturn(
          ErpListState<ReviewItem>(
            isLoading: false,
            items: [lockedReview, vendorReview],
          ),
        );
        when(() => mockReviewsCubit.moderate(any(), any(), any())).thenAnswer(
          (_) async => left(
            const ForbiddenFailure(
              message: 'Review locked by platform moderation',
            ),
          ),
        );

        sl.registerFactory<ErpReviewsCubit>(() => mockReviewsCubit);

        await tester.pumpWidget(
          testApp(
            BlocProvider<AuthBloc>.value(
              value: mockAuthBloc,
              child: const ErpReviewsScreen(),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Platform locked: Spam link detected'), findsOneWidget);
        // Only the vendor-manageable flagged review exposes Publish & Remove buttons.
        expect(find.widgetWithText(FilledButton, 'Publish'), findsOneWidget);
        expect(find.widgetWithText(OutlinedButton, 'Remove'), findsOneWidget);
        expect(find.widgetWithText(OutlinedButton, 'Flag'), findsNothing);
        expect(find.byType(StatusBadge), findsNWidgets(2));
        expect(find.text('Removed'), findsOneWidget);

        await tester.tap(find.widgetWithText(OutlinedButton, 'Remove'));
        await tester.pumpAndSettle();
        verify(
          () => mockReviewsCubit.moderate('vnd-1', 'rev-flagged', 'removed'),
        ).called(1);
        // Initial load in create + reload on ForbiddenFailure = 2 calls
        verify(() => mockReviewsCubit.load('vnd-1')).called(2);
        expect(
          find.text('Review locked by platform moderation'),
          findsOneWidget,
        );
      },
    );

    testWidgets(
      'ProductCard shows single Unavailable badge, hides compare, and disables Quick Add on in-stock unavailable items',
      (tester) async {
        final mockAuthBloc = _MockAuthBloc();
        final mockWishlistCubit = _MockWishlistCubit();
        final mockCompareCubit = _MockCompareCubit();

        when(() => mockAuthBloc.state).thenReturn(authedState);
        when(() => mockWishlistCubit.state).thenReturn(const WishlistState());
        when(() => mockCompareCubit.state).thenReturn(const CompareState());

        final unavailable = ProductItem.fromJson({
          'id': 'prd-unavail',
          'vendorId': 'vnd-2',
          'categoryId': 'cat-1',
          'title': 'Suspended Store Listing',
          'description': 'Unavailable',
          'status': 'published',
          'basePrice': '45.00',
          'vendor': {
            'id': 'vnd-2',
            'name': 'Suspended Vendor',
            'slug': 'suspended-vendor',
            'status': 'suspended',
          },
          'variants': [
            {
              'id': 'var-u1',
              'sku': 'SKU-U1',
              'price': '45.00',
              'stock': 12,
            },
          ],
        });

        var quickAddTapped = false;
        await tester.pumpWidget(
          testApp(
            MultiBlocProvider(
              providers: [
                BlocProvider<AuthBloc>.value(value: mockAuthBloc),
                BlocProvider<WishlistCubit>.value(value: mockWishlistCubit),
                BlocProvider<CompareCubit>.value(value: mockCompareCubit),
              ],
              child: Scaffold(
                body: Center(
                  child: SizedBox(
                    width: 220,
                    height: 360,
                    child: ProductCard(
                      product: unavailable,
                      accentColor: const Color(0xFF4F46E5),
                      pastelTint: const Color(0xFFEEF2FF),
                      onQuickAdd: () => quickAddTapped = true,
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Unavailable'), findsOneWidget);
        expect(find.byIcon(Icons.compare_arrows_rounded), findsNothing);
        await tester.tap(find.byIcon(Icons.add_shopping_cart_rounded));
        await tester.pump();
        expect(quickAddTapped, isFalse);
      },
    );

    testWidgets(
      'CartScreen disables quantity controls and vendor coupons for suspended items while keeping removal active',
      (tester) async {
        final mockAuthBloc = _MockAuthBloc();
        final mockCartBloc = _MockCartBloc();

        when(() => mockAuthBloc.state).thenReturn(authedState);
        when(() => mockCartBloc.state).thenReturn(
          CartState(
            checkoutIdempotencyKey: 'key-1',
            items: [
              CartItemEntity.fromJson({
                'id': 'ci-1',
                'quantity': 2,
                'priceAtAdd': '30.00',
                'variant': {
                  'id': 'var-1',
                  'sku': 'SUSP-1',
                  'price': '30.00',
                  'stock': 10,
                  'trackInventory': true,
                  'inventoryLevels': [
                    {'onHand': 10, 'reserved': 0},
                  ],
                  'product': {
                    'id': 'prd-s1',
                    'vendorId': 'vnd-s1',
                    'title': 'Suspended Cart Item',
                    'status': 'suspended',
                    'vendor': {
                      'id': 'vnd-s1',
                      'name': 'Paused Vendor',
                      'slug': 'paused-vendor',
                      'status': 'suspended',
                      'flatShippingFee': '5.00',
                    },
                  },
                },
              }),
            ],
          ),
        );

        await tester.pumpWidget(
          testApp(
            MultiBlocProvider(
              providers: [
                BlocProvider<AuthBloc>.value(value: mockAuthBloc),
                BlocProvider<CartBloc>.value(value: mockCartBloc),
              ],
              child: const CartScreen(),
            ),
          ),
        );
        await tester.pumpAndSettle();

        expect(find.text('Unavailable'), findsOneWidget);
        final removeQtyBtn = tester.widget<IconButton>(
          find.widgetWithIcon(IconButton, Icons.remove_rounded),
        );
        final addQtyBtn = tester.widget<IconButton>(
          find.widgetWithIcon(IconButton, Icons.add_rounded),
        );
        final trashBtn = tester.widget<IconButton>(
          find.widgetWithIcon(IconButton, Icons.delete_outline_rounded),
        );
        final applyCouponBtn = tester.widget<OutlinedButton>(
          find.widgetWithText(OutlinedButton, 'Apply'),
        );

        expect(removeQtyBtn.onPressed, isNull);
        expect(addQtyBtn.onPressed, isNull);
        expect(trashBtn.onPressed, isNotNull);
        expect(applyCouponBtn.onPressed, isNull);
      },
    );
  });
}
