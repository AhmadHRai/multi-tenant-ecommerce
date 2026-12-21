import {
  parseBannerConfig,
  parseCategoryShowcaseConfig,
  parseHeroConfig,
  parseHotDealsConfig,
  parseNewArrivalsConfig,
  parseProductShelfConfig,
  parseRichTextConfig,
  parseTestimonialsConfig,
} from '@/features/storefront/vendor/section-parsers';
import { BannerSection } from '@/features/storefront/vendor/sections/banner-section';
import { CategoryShowcaseSection } from '@/features/storefront/vendor/sections/category-showcase-section';
import { HeroSection } from '@/features/storefront/vendor/sections/hero-section';
import { HotDealsSection } from '@/features/storefront/vendor/sections/hot-deals-section';
import { NewArrivalsSection } from '@/features/storefront/vendor/sections/new-arrivals-section';
import { ProductShelfSection } from '@/features/storefront/vendor/sections/product-shelf-section';
import { RichTextSection } from '@/features/storefront/vendor/sections/rich-text-section';
import { TestimonialsSection } from '@/features/storefront/vendor/sections/testimonials-section';
import type { ResolvedStoreSection } from '@/features/storefront/vendor/types';

export interface SectionRendererProps {
  readonly section: ResolvedStoreSection;
  readonly basePath?: string;
}

export function SectionRenderer({
  section,
  basePath = '',
}: SectionRendererProps) {
  const rawConfig = section.config ?? {};

  switch (section.type) {
    case 'hero':
      return (
        <HeroSection
          config={parseHeroConfig(rawConfig)}
          products={section.resolvedProducts ?? []}
          basePath={basePath}
        />
      );
    case 'product_shelf':
      return (
        <ProductShelfSection
          title={section.title}
          config={parseProductShelfConfig(rawConfig)}
          products={section.resolvedProducts ?? []}
          basePath={basePath}
        />
      );
    case 'hot_deals':
      return (
        <HotDealsSection
          title={section.title}
          config={parseHotDealsConfig(rawConfig)}
          products={section.resolvedProducts ?? []}
          basePath={basePath}
        />
      );
    case 'new_arrivals':
      return (
        <NewArrivalsSection
          title={section.title}
          config={parseNewArrivalsConfig(rawConfig)}
          products={section.resolvedProducts ?? []}
          basePath={basePath}
        />
      );
    case 'banner':
      return (
        <BannerSection
          title={section.title}
          config={parseBannerConfig(rawConfig)}
          basePath={basePath}
        />
      );
    case 'rich_text':
      return (
        <RichTextSection
          title={section.title}
          config={parseRichTextConfig(rawConfig)}
        />
      );
    case 'category_showcase':
      return (
        <CategoryShowcaseSection
          title={section.title}
          config={parseCategoryShowcaseConfig(rawConfig)}
          categories={section.resolvedCategories ?? []}
          basePath={basePath}
        />
      );
    case 'testimonials':
      return (
        <TestimonialsSection
          title={section.title}
          config={parseTestimonialsConfig(rawConfig)}
          testimonials={section.resolvedTestimonials ?? []}
        />
      );
    default:
      return null;
  }
}
