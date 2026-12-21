'use client';

import type { ChangeEvent } from 'react';
import { ImagePlus } from 'lucide-react';

import type { StoreSectionType } from '@/features/erp/storefront-builder/types';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

export interface SectionConfigEditorProps {
  readonly config: Record<string, unknown>;
  readonly setField: (key: string, value: unknown) => void;
}

export function getDefaultSectionConfig(
  type: StoreSectionType
): Record<string, unknown> {
  switch (type) {
    case 'hero':
      return {
        layout: 'centered',
        backgroundType: 'gradient',
        gradientFrom: '#111827',
        gradientTo: '#374151',
        title: 'Welcome to Our Store',
        subtitle: 'Discover curated essentials crafted for everyday living.',
        ctaText: 'Shop Now',
        ctaLink: '/products',
        productIds: [],
      };
    case 'product_shelf':
      return {
        productIds: [],
        layout: 'grid-4',
        showPrices: true,
        showRatings: true,
        showAddToCart: true,
      };
    case 'hot_deals':
      return {
        productIds: [],
        layout: 'grid-3',
        badgeText: 'HOT DEAL',
        badgeColor: '#dc2626',
        badgeTextColor: '#ffffff',
        showPrices: true,
        showRatings: true,
        urgencyText: 'Limited stock available',
      };
    case 'new_arrivals':
      return {
        mode: 'auto',
        limit: 8,
        productIds: [],
        layout: 'grid-4',
        showPrices: true,
        showRatings: true,
      };
    case 'banner':
      return {
        imageUrl: '',
        altText: 'Promotional banner',
        link: '/products',
        size: 'medium',
        objectFit: 'cover',
      };
    case 'rich_text':
      return {
        content: '## Our Story\n\nShare your brand mission with shoppers.',
        alignment: 'left',
        background: 'muted',
        maxWidth: 'normal',
      };
    case 'category_showcase':
      return {
        categoryIds: [],
        layout: 'grid-3',
        showProductCount: true,
        imageSource: 'first_product',
      };
    case 'testimonials':
      return {
        limit: 3,
        minRating: 4,
        layout: 'grid-3',
        showAvatar: true,
        showDate: false,
      };
  }
}

export function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

export function asNumber(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function asBool(val: unknown, fallback: boolean): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

export function asStringArray(val: unknown): string[] {
  return Array.isArray(val)
    ? val.filter((item): item is string => typeof item === 'string')
    : [];
}

interface ImageUploadFieldProps {
  readonly label: string;
  readonly value: string;
  readonly required?: boolean;
  readonly isUploading: boolean;
  readonly onChange: (value: string) => void;
  readonly onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
}

export function ImageUploadField({
  label,
  value,
  required = false,
  isUploading,
  onChange,
  onUpload,
}: ImageUploadFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/static/..."
          required={required}
        />
        <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border px-3 py-2 text-xs hover:bg-accent">
          <ImagePlus className="size-3.5" />
          Upload
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={isUploading}
            onChange={onUpload}
          />
        </label>
      </div>
    </div>
  );
}
