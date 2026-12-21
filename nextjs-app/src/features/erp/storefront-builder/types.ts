export type StoreSectionType =
  | 'hero'
  | 'product_shelf'
  | 'hot_deals'
  | 'new_arrivals'
  | 'banner'
  | 'rich_text'
  | 'category_showcase'
  | 'testimonials';

export interface AnnouncementBarConfig {
  readonly enabled: boolean;
  readonly text: string;
  readonly backgroundColor: string;
  readonly textColor: string;
}

export interface VendorThemeConfig {
  readonly themeName: string;
  readonly mode: 'light' | 'dark';
  readonly announcementBar?: AnnouncementBarConfig;
}

export interface VendorSocialLinks {
  readonly instagram?: string;
  readonly twitter?: string;
  readonly facebook?: string;
  readonly tiktok?: string;
  readonly youtube?: string;
}

export interface VendorStorefrontProfile {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description?: string | null;
  readonly logoUrl?: string | null;
  readonly bannerUrl?: string | null;
  readonly flatShippingFee?: number | string | null;
  readonly theme?: Partial<VendorThemeConfig> | null;
  readonly socialLinks?: VendorSocialLinks | null;
  readonly returnPolicy?: string | null;
  readonly shippingPolicy?: string | null;
}

export interface StoreSectionItem {
  readonly id: string;
  readonly vendorId: string;
  readonly type: StoreSectionType;
  readonly title?: string | null;
  readonly order: number;
  readonly isVisible: boolean;
  readonly config: Record<string, unknown>;
}
