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

export interface VendorThemeSelection {
  themeName: ThemeName;
  mode: 'light' | 'dark';
}

export interface VendorThemeConfig extends VendorThemeSelection {
  announcementBar?: {
    enabled: boolean;
    text: string;
    backgroundColor: string;
    textColor: string;
  };
}

export interface VendorSocialLinks {
  instagram?: string;
  twitter?: string;
  facebook?: string;
  tiktok?: string;
  youtube?: string;
}

export interface HeroConfig {
  layout: 'centered' | 'left-aligned' | 'split';
  backgroundType: 'color' | 'gradient' | 'image';
  backgroundColor?: string;
  gradientFrom?: string;
  gradientTo?: string;
  backgroundImageUrl?: string;
  overlayOpacity?: number;
  title: string;
  subtitle?: string;
  ctaText?: string;
  ctaLink?: string;
  textColor?: 'light' | 'dark';
  productIds?: string[];
}

export interface ProductShelfConfig {
  productIds: string[];
  layout: 'carousel' | 'grid-2' | 'grid-3' | 'grid-4';
  showPrices: boolean;
  showRatings: boolean;
  showAddToCart: boolean;
}

export interface HotDealsConfig {
  productIds: string[];
  layout: 'carousel' | 'grid-3' | 'grid-4';
  badgeText: string;
  badgeColor: string;
  badgeTextColor: string;
  showPrices: boolean;
  showRatings: boolean;
  urgencyText?: string;
}

export interface NewArrivalsConfig {
  mode: 'auto' | 'manual';
  productIds?: string[];
  limit?: number;
  layout: 'carousel' | 'grid-3' | 'grid-4';
  showPrices: boolean;
  showRatings: boolean;
}

export interface BannerConfig {
  imageUrl: string;
  altText: string;
  link?: string;
  size: 'small' | 'medium' | 'full';
  objectFit: 'cover' | 'contain';
}

export interface RichTextConfig {
  content: string;
  alignment: 'left' | 'center' | 'right';
  background: 'white' | 'primary' | 'secondary' | 'muted';
  maxWidth: 'narrow' | 'normal' | 'wide';
}

export interface CategoryShowcaseConfig {
  categoryIds: string[];
  layout: 'grid-2' | 'grid-3' | 'grid-4';
  showProductCount: boolean;
  imageSource: 'first_product' | 'none';
}

export interface TestimonialsConfig {
  limit: number;
  minRating: 3 | 4 | 5;
  layout: 'carousel' | 'grid-2' | 'grid-3';
  showAvatar: boolean;
  showDate: boolean;
}

// A mapped type for fully resolved section with products/reviews
export type ResolvedStoreSection = {
  id: string;
  vendorId: string;
  type: string;
  title: string | null;
  order: number;
  isVisible: boolean;
  config: unknown;
  createdAt: Date | string;
  updatedAt: Date | string;
  resolvedProducts?: unknown[]; // The fully populated products
  resolvedCategories?: unknown[]; // The fully populated categories
  resolvedTestimonials?: unknown[]; // The fully populated reviews
};
