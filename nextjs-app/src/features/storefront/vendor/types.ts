import type { CategoryNode } from '@/features/catalog/types';

export const VALID_THEME_NAMES = [
  // Minimal / Clean
  'default',
  'mocha-mousse',
  'mono',
  'modern-minimal',
  'amber-minimal',
  'clean-slate',
  // Colorful
  'catppuccin',
  'bubblegum',
  'nature',
  'ocean-breeze',
  'sunset-horizon',
  'pastel-dreams',
  'flora',
  'perpetuity',
  'tangerine',
  'solar-dusk',
  'candyland',
  'northern-lights',
  // Branded
  'claude',
  'vercel',
  't3-chat',
  'twitter',
  'bold-tech',
  'supabase',
  'twitch',
  'kick',
  'spotify',
  'stripe',
  'github',
  // Creative / Expressive
  'cyberpunk',
  'neo-brutalism',
  'doom-64',
  'kodama-grove',
  'quantum-rose',
  'elegant-luxury',
  'claymorphism',
  'retro-arcade',
  'vintage-paper',
  'windows-98',
  // Dark / Deep
  'cosmic-night',
  'midnight-bloom',
  'graphite',
  'caffeine',
  'starry-night',
] as const;

export type ThemeName = (typeof VALID_THEME_NAMES)[number];
export type ThemeMode = 'light' | 'dark';

export interface AnnouncementBarConfig {
  readonly enabled: boolean;
  readonly text: string;
  readonly backgroundColor: string;
  readonly textColor: string;
}

export interface VendorThemeConfig {
  readonly themeName: ThemeName;
  readonly mode: ThemeMode;
  readonly announcementBar?: AnnouncementBarConfig;
}

export interface VendorSocialLinks {
  readonly instagram?: string;
  readonly twitter?: string;
  readonly facebook?: string;
  readonly tiktok?: string;
  readonly youtube?: string;
}

export type VendorStatus = 'pending' | 'active' | 'suspended' | 'deleted';

export interface VendorDetail {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string | null;
  readonly status: VendorStatus;
  readonly logoUrl: string | null;
  readonly bannerUrl: string | null;
  readonly theme: unknown;
  readonly socialLinks: unknown;
  readonly returnPolicy: string | null;
  readonly shippingPolicy: string | null;
  readonly flatShippingFee: string | number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type StoreSectionType =
  | 'hero'
  | 'product_shelf'
  | 'hot_deals'
  | 'new_arrivals'
  | 'banner'
  | 'rich_text'
  | 'category_showcase'
  | 'testimonials';

export interface HeroConfig {
  readonly layout: 'centered' | 'left-aligned' | 'split';
  readonly backgroundType: 'color' | 'gradient' | 'image';
  readonly backgroundColor?: string;
  readonly gradientFrom?: string;
  readonly gradientTo?: string;
  readonly backgroundImageUrl?: string;
  readonly overlayOpacity?: number;
  readonly title: string;
  readonly subtitle?: string;
  readonly ctaText?: string;
  readonly ctaLink?: string;
  readonly textColor?: 'light' | 'dark';
  readonly productIds?: readonly string[];
}

export interface ProductShelfConfig {
  readonly productIds: readonly string[];
  readonly layout: 'carousel' | 'grid-2' | 'grid-3' | 'grid-4';
  readonly showPrices: boolean;
  readonly showRatings: boolean;
  readonly showAddToCart: boolean;
}

export interface HotDealsConfig {
  readonly productIds: readonly string[];
  readonly layout: 'carousel' | 'grid-3' | 'grid-4';
  readonly badgeText: string;
  readonly badgeColor: string;
  readonly badgeTextColor: string;
  readonly showPrices: boolean;
  readonly showRatings: boolean;
  readonly urgencyText?: string;
}

export interface NewArrivalsConfig {
  readonly mode: 'auto' | 'manual';
  readonly productIds?: readonly string[];
  readonly limit?: number;
  readonly layout: 'carousel' | 'grid-3' | 'grid-4';
  readonly showPrices: boolean;
  readonly showRatings: boolean;
}

export interface BannerConfig {
  readonly imageUrl: string;
  readonly altText: string;
  readonly link?: string;
  readonly size: 'small' | 'medium' | 'full';
  readonly objectFit: 'cover' | 'contain';
}

export interface RichTextConfig {
  readonly content: string;
  readonly alignment: 'left' | 'center' | 'right';
  readonly background: 'white' | 'primary' | 'secondary' | 'muted';
  readonly maxWidth: 'narrow' | 'normal' | 'wide';
}

export interface CategoryShowcaseConfig {
  readonly categoryIds: readonly string[];
  readonly layout: 'grid-2' | 'grid-3' | 'grid-4';
  readonly showProductCount: boolean;
  readonly imageSource: 'first_product' | 'none';
}

export interface TestimonialsConfig {
  readonly limit: number;
  readonly minRating: 3 | 4 | 5;
  readonly layout: 'carousel' | 'grid-2' | 'grid-3';
  readonly showAvatar: boolean;
  readonly showDate: boolean;
}

export interface ResolvedSectionProduct {
  readonly id: string;
  readonly title: string;
  readonly description?: string | null;
  readonly basePrice: string | number;
  readonly fastDelivery?: boolean;
  readonly freeShipping?: boolean;
  readonly avgRating?: number | null;
  readonly images?: ReadonlyArray<{ readonly url: string }>;
  readonly vendorId?: string;
  readonly categoryId?: string | null;
}

export interface ResolvedSectionCategory {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly productCount?: number;
  readonly imageUrl?: string | null;
}

export interface ResolvedSectionTestimonial {
  readonly id: string;
  readonly title: string | null;
  readonly body: string | null;
  readonly rating: number;
  readonly createdAt: string;
  readonly user?: { readonly name: string | null } | null;
  readonly product?: { readonly title: string } | null;
}

export interface ResolvedStoreSection {
  readonly id: string;
  readonly vendorId: string;
  readonly type: StoreSectionType;
  readonly title: string | null;
  readonly order: number;
  readonly isVisible: boolean;
  readonly config: Record<string, unknown>;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly resolvedProducts?: readonly ResolvedSectionProduct[];
  readonly resolvedCategories?: readonly ResolvedSectionCategory[];
  readonly resolvedTestimonials?: readonly ResolvedSectionTestimonial[];
}

export interface VendorHeaderCategory {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly count: number;
}

export type VendorCategoryTree = readonly CategoryNode[];
