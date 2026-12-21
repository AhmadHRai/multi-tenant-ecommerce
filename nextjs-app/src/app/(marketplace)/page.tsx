import type { Metadata } from 'next';

import {
  fetchActiveVendors,
  fetchCategoryTree,
  searchCatalog,
} from '@/features/catalog/api';
import { hasRealDiscount } from '@/features/catalog/utils';
import { CategoryStrip } from '@/features/storefront/marketplace-landing/category-strip';
import { FeaturedProductsSection } from '@/features/storefront/marketplace-landing/featured-products-section';
import { FeaturedVendorsSection } from '@/features/storefront/marketplace-landing/featured-vendors-section';
import { HeroCarousel } from '@/features/storefront/marketplace-landing/hero-carousel';
import { HotDealsSection } from '@/features/storefront/marketplace-landing/hot-deals-section';
import { NewArrivalsCarousel } from '@/features/storefront/marketplace-landing/new-arrivals-carousel';
import { ValuePropsBar } from '@/features/storefront/marketplace-landing/value-props-bar';

export const metadata: Metadata = {
  title: 'MTEcom — Multi-Vendor Marketplace',
  description:
    'Discover curated products across verified independent vendors with real-time stock, verified reviews, and one unified cart.',
};

export default async function MarketplaceLandingPage() {
  const [categories, vendors, newestResult, topRatedResult, hotDealsResult] =
    await Promise.all([
      fetchCategoryTree(),
      fetchActiveVendors(),
      searchCatalog({ sort: 'newest', limit: 24 }),
      searchCatalog({ collection: 'featured', limit: 8 }),
      searchCatalog({ collection: 'hot_deals', limit: 12 }),
    ]);

  const newestProducts = newestResult.products;
  const discountedProducts = hotDealsResult.products.filter(hasRealDiscount);
  const spotlightProducts = (
    discountedProducts.length > 0 ? discountedProducts : newestProducts
  ).slice(0, 4);

  const featuredProducts = topRatedResult.products;

  return (
    <>
      <HeroCarousel spotlightProducts={spotlightProducts} />
      <CategoryStrip categories={categories} />
      <HotDealsSection products={hotDealsResult.products} />
      <FeaturedProductsSection products={featuredProducts} />
      <FeaturedVendorsSection vendors={vendors} />
      <NewArrivalsCarousel products={newestProducts} />
      <ValuePropsBar />
    </>
  );
}
