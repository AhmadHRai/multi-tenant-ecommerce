import 'package:bloc_test/bloc_test.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';
import 'package:mocktail/mocktail.dart';
import 'package:mtecom_app/core/l10n/generated/app_localizations.dart';
import 'package:mtecom_app/core/models/money.dart';
import 'package:mtecom_app/core/models/paginated_response.dart';
import 'package:mtecom_app/core/models/pagination_meta.dart';
import 'package:mtecom_app/core/theme/app_theme.dart';
import 'package:mtecom_app/core/theme/marketplace_channel.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_bloc.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_event.dart';
import 'package:mtecom_app/features/auth/presentation/bloc/auth_state.dart';
import 'package:mtecom_app/features/cart_checkout/presentation/bloc/cart_bloc.dart';
import 'package:mtecom_app/features/marketplace/data/repositories/marketplace_repository.dart';
import 'package:mtecom_app/features/marketplace/domain/entities/catalog_entities.dart';
import 'package:mtecom_app/features/marketplace/presentation/cubit/compare_cubit.dart';
import 'package:mtecom_app/features/marketplace/presentation/cubit/marketplace_home_cubit.dart';
import 'package:mtecom_app/features/marketplace/presentation/cubit/wishlist_cubit.dart';
import 'package:mtecom_app/features/marketplace/presentation/widgets/product_card.dart';
import 'package:mtecom_app/features/storefront/domain/entities/storefront_entities.dart';

class _MockMarketplaceRepo extends Mock implements MarketplaceRepository {}

class _MockWishlistCubit extends MockCubit<WishlistState>
    implements WishlistCubit {}

class _MockCompareCubit extends MockCubit<CompareState>
    implements CompareCubit {}

class _MockCartBloc extends MockBloc<CartEvent, CartState> implements CartBloc {}

class _MockAuthBloc extends MockBloc<AuthEvent, AuthState> implements AuthBloc {}

class _MockChannelCubit extends MockCubit<MarketplaceChannel>
    implements MarketplaceChannelCubit {}

void main() {
  group('Marketplace & Storefront contract parsing', () {
    test('parses ProductItem with Decimal string prices & genuine discount detection', () {
      final product = ProductItem.fromJson({
        'id': 'p1',
        'vendorId': 'v1',
        'categoryId': 'c1',
        'title': 'Nordic Mug',
        'description': 'Stoneware mug',
        'status': 'published',
        'basePrice': '24.00',
        'avgRating': 4.8,
        'reviewCount': 12,
        'images': [
          {'id': 'i1', 'url': '/static/mug.png', 'order': 0, 'variantId': null},
        ],
        'variants': [
          {
            'id': 'var1',
            'productId': 'p1',
            'sku': 'MUG-BLK',
            'price': '19.50',
            'compareAtPrice': '24.00',
            'costPrice': '8.00',
            'stock': 7,
            'trackInventory': true,
            'attributes': {'Color': 'Black', 'Size': '350ml'},
            'isDefault': true,
          },
        ],
      });

      expect(product.displayPrice, const Money.fromCents(1950));
      expect(product.displayCompareAtPrice, const Money.fromCents(2400));
      expect(product.hasGenuineDiscount, isTrue);
      expect(product.totalStock, 7);
      expect(product.defaultVariant?.attributes['Color'], 'Black');
    });

    test('never flags discount when compareAtPrice <= price', () {
      final product = ProductItem.fromJson({
        'id': 'p2',
        'vendorId': 'v1',
        'categoryId': 'c1',
        'title': 'Plain Tee',
        'description': 'Cotton',
        'status': 'published',
        'variants': [
          {
            'id': 'var2',
            'productId': 'p2',
            'sku': 'TEE-1',
            'price': '20.00',
            'compareAtPrice': '20.00',
            'stock': 5,
            'isDefault': true,
          },
        ],
      });
      expect(product.hasGenuineDiscount, isFalse);
    });

    test('parses VendorStorefrontProfile theme & announcement bar', () {
      final profile = VendorStorefrontProfile.fromJson({
        'id': 'v1',
        'slug': 'nordic-atelier',
        'name': 'Nordic Atelier',
        'status': 'active',
        'flatShippingFee': '9.99',
        'theme': {
          'themeName': 'amber-minimal',
          'mode': 'dark',
          'announcementBar': {
            'enabled': true,
            'text': r'Free shipping over $50',
          },
        },
      });
      expect(profile.themeName, 'amber-minimal');
      expect(profile.themeMode, 'dark');
      expect(profile.flatShippingFee, const Money.fromCents(999));
      expect(profile.announcementBar.enabled, isTrue);
      expect(profile.announcementBar.text, 'Free shipping over \$50');
    });

    test('parses wishlist item nested under variant.product with variant preserved', () {
      final product = MarketplaceRepository.parseWishlistItem({
        'id': 'wish-1',
        'productVariantId': 'var-42',
        'variant': {
          'id': 'var-42',
          'productId': 'prod-9',
          'sku': 'LAMP-GOLD',
          'price': '49.95',
          'compareAtPrice': '59.95',
          'stock': 4,
          'trackInventory': true,
          'isDefault': true,
          'product': {
            'id': 'prod-9',
            'vendorId': 'v1',
            'categoryId': 'c1',
            'title': 'Brass Desk Lamp',
            'description': 'Warm minimal lamp',
            'status': 'published',
            'basePrice': '59.95',
            'images': [
              {'id': 'img-1', 'url': '/static/lamp.png', 'order': 0},
            ],
          },
        },
      });

      expect(product, isNotNull);
      expect(product!.id, 'prod-9');
      expect(product.title, 'Brass Desk Lamp');
      expect(product.variants.length, 1);
      expect(product.defaultVariant?.id, 'var-42');
      expect(product.displayPrice, const Money.fromCents(4995));
      expect(product.defaultVariant?.stock, 4);
      expect(product.hasGenuineDiscount, isTrue);
    });
  });

  group('ProductCard stock label visibility', () {
    late _MockWishlistCubit wishlistCubit;
    late _MockCompareCubit compareCubit;
    late _MockCartBloc cartBloc;
    late _MockAuthBloc authBloc;
    late _MockChannelCubit channelCubit;

    setUp(() {
      wishlistCubit = _MockWishlistCubit();
      compareCubit = _MockCompareCubit();
      cartBloc = _MockCartBloc();
      authBloc = _MockAuthBloc();
      channelCubit = _MockChannelCubit();

      when(() => wishlistCubit.state).thenReturn(const WishlistState());
      when(() => compareCubit.state).thenReturn(const CompareState());
      when(() => cartBloc.state).thenReturn(
        const CartState(checkoutIdempotencyKey: 'test-key'),
      );
      when(() => authBloc.state).thenReturn(AuthState.unauthenticated());
      when(() => channelCubit.state)
          .thenReturn(MarketplaceChannel.all.first);
    });

    Widget wrapCard(ProductItem product) {
      return MultiBlocProvider(
        providers: [
          BlocProvider<WishlistCubit>.value(value: wishlistCubit),
          BlocProvider<CompareCubit>.value(value: compareCubit),
          BlocProvider<CartBloc>.value(value: cartBloc),
          BlocProvider<AuthBloc>.value(value: authBloc),
          BlocProvider<MarketplaceChannelCubit>.value(value: channelCubit),
        ],
        child: MaterialApp(
          locale: const Locale('en'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          theme: AppTheme.light(),
          home: Scaffold(
            body: SizedBox(
              width: 200,
              height: 300,
              child: ProductCard(product: product),
            ),
          ),
        ),
      );
    }

    testWidgets('omits In stock label for default in-stock product', (
      tester,
    ) async {
      const product = ProductItem(
        id: 'p1',
        vendorId: 'v1',
        categoryId: 'c1',
        title: 'Standard Shirt',
        description: 'Cotton',
        avgRating: 4.5,
        variants: [
          ProductVariantItem(
            id: 'var1',
            productId: 'p1',
            sku: 'SHIRT-1',
            price: Money.fromCents(2500),
            stock: 10,
            isDefault: true,
          ),
        ],
      );

      await tester.pumpWidget(wrapCard(product));

      expect(find.text('In stock'), findsNothing);
      expect(find.text('Unavailable'), findsNothing);
      expect(find.text('Sold out'), findsNothing);
      expect(find.text('4.5'), findsOneWidget);
    });

    testWidgets('shows Unavailable and Sold out when product is out of stock', (
      tester,
    ) async {
      const product = ProductItem(
        id: 'p2',
        vendorId: 'v1',
        categoryId: 'c1',
        title: 'Sold Out Coat',
        description: 'Wool',
        variants: [
          ProductVariantItem(
            id: 'var2',
            productId: 'p2',
            sku: 'COAT-1',
            price: Money.fromCents(9900),
            stock: 0,
            isDefault: true,
          ),
        ],
      );

      await tester.pumpWidget(wrapCard(product));

      expect(find.text('Unavailable'), findsOneWidget);
      expect(find.text('Sold out'), findsOneWidget);
    });
  });

  group('MarketplaceHomeCubit stock validation', () {
    setUpAll(() {
      registerFallbackValue(const SearchFilterParams());
    });

    test('requests featured & hot_deals collections and excludes out-of-stock', () async {
      final repo = _MockMarketplaceRepo();
      when(() => repo.fetchCategories()).thenAnswer((_) async => right(const []));
      when(() => repo.fetchVendors(limit: any(named: 'limit'))).thenAnswer(
        (_) async => right(
          const PaginatedResponse<PublicVendorCard>(
            data: [],
            meta: PaginationMeta(
              total: 0,
              page: 1,
              limit: 10,
              totalPages: 0,
            ),
          ),
        ),
      );

      const inStockDiscounted = ProductItem(
        id: 'p-in',
        vendorId: 'v1',
        categoryId: 'c1',
        title: 'In Stock Deal',
        description: 'Desc',
        variants: [
          ProductVariantItem(
            id: 'v-in',
            productId: 'p-in',
            sku: 'SKU-IN',
            price: Money.fromCents(1500),
            compareAtPrice: Money.fromCents(2000),
            stock: 3,
            isDefault: true,
          ),
        ],
      );
      const outOfStockDiscounted = ProductItem(
        id: 'p-out',
        vendorId: 'v1',
        categoryId: 'c1',
        title: 'Out of Stock Deal',
        description: 'Desc',
        variants: [
          ProductVariantItem(
            id: 'v-out',
            productId: 'p-out',
            sku: 'SKU-OUT',
            price: Money.fromCents(1500),
            compareAtPrice: Money.fromCents(2000),
            stock: 0,
            isDefault: true,
          ),
        ],
      );

      when(() => repo.searchProducts(any())).thenAnswer((inv) async {
        final params = inv.positionalArguments.first as SearchFilterParams;
        final items = params.collection == 'featured' ||
                params.collection == 'hot_deals'
            ? [inStockDiscounted, outOfStockDiscounted]
            : [inStockDiscounted];
        return right(
          SearchResult(
            data: items,
            facets: const SearchFacets(),
            meta: PaginationMeta(
              total: items.length,
              page: 1,
              limit: params.limit,
              totalPages: 1,
            ),
          ),
        );
      });

      final cubit = MarketplaceHomeCubit(repo);
      await cubit.load();

      expect(cubit.state.featuredProducts.map((p) => p.id), ['p-in']);
      expect(cubit.state.hotDeals.map((p) => p.id), ['p-in']);
      verify(
        () => repo.searchProducts(
          any(
            that: isA<SearchFilterParams>().having(
              (p) => p.collection,
              'collection',
              'featured',
            ),
          ),
        ),
      ).called(1);
      verify(
        () => repo.searchProducts(
          any(
            that: isA<SearchFilterParams>().having(
              (p) => p.collection,
              'collection',
              'hot_deals',
            ),
          ),
        ),
      ).called(1);
    });
  });
}
