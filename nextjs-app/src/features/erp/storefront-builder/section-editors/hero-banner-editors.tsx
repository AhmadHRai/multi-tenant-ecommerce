'use client';

import type { ChangeEvent } from 'react';

import type { VendorProduct } from '@/features/erp/catalog/types';
import { ProductPicker } from '@/features/erp/storefront-builder/product-picker';
import {
  ImageUploadField,
  asString,
  asStringArray,
  type SectionConfigEditorProps,
} from '@/features/erp/storefront-builder/section-editors/shared';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

interface HeroSectionEditorProps extends SectionConfigEditorProps {
  readonly products: readonly VendorProduct[];
  readonly isUploading: boolean;
  readonly onUpload: (field: string, event: ChangeEvent<HTMLInputElement>) => void;
}

export function HeroSectionEditor({
  config,
  setField,
  products,
  isUploading,
  onUpload,
}: HeroSectionEditorProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Layout</Label>
          <Select
            value={asString(config.layout, 'centered')}
            onValueChange={(v) => setField('layout', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="centered">Centered</SelectItem>
              <SelectItem value="left-aligned">Left-Aligned</SelectItem>
              <SelectItem value="split">Split</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Background Type</Label>
          <Select
            value={asString(config.backgroundType, 'gradient')}
            onValueChange={(v) => setField('backgroundType', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="color">Solid Color</SelectItem>
              <SelectItem value="gradient">Gradient</SelectItem>
              <SelectItem value="image">Image</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {config.backgroundType === 'color' ? (
        <div className="space-y-1.5">
          <Label>Background Color</Label>
          <Input
            type="color"
            value={asString(config.backgroundColor, '#111827')}
            onChange={(e) => setField('backgroundColor', e.target.value)}
            className="h-9 w-24 p-1"
          />
        </div>
      ) : null}

      {config.backgroundType === 'gradient' ? (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Gradient From</Label>
            <Input
              type="color"
              value={asString(config.gradientFrom, '#111827')}
              onChange={(e) => setField('gradientFrom', e.target.value)}
              className="h-9 p-1"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Gradient To</Label>
            <Input
              type="color"
              value={asString(config.gradientTo, '#374151')}
              onChange={(e) => setField('gradientTo', e.target.value)}
              className="h-9 p-1"
            />
          </div>
        </div>
      ) : null}

      {config.backgroundType === 'image' ? (
        <ImageUploadField
          label="Background Image"
          value={asString(config.backgroundImageUrl)}
          isUploading={isUploading}
          onChange={(v) => setField('backgroundImageUrl', v)}
          onUpload={(e) => onUpload('backgroundImageUrl', e)}
        />
      ) : null}

      <div className="space-y-1.5">
        <Label>Hero Title *</Label>
        <Input
          maxLength={80}
          value={asString(config.title)}
          onChange={(e) => setField('title', e.target.value)}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label>Subtitle</Label>
        <Input
          maxLength={160}
          value={asString(config.subtitle)}
          onChange={(e) => setField('subtitle', e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>CTA Label</Label>
          <Input
            maxLength={30}
            value={asString(config.ctaText, 'Shop Now')}
            onChange={(e) => setField('ctaText', e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>CTA Relative Link</Label>
          <Input
            value={asString(config.ctaLink, '/products')}
            onChange={(e) => setField('ctaLink', e.target.value)}
            placeholder="/products"
          />
        </div>
      </div>
      <ProductPicker
        products={products}
        selectedIds={asStringArray(config.productIds)}
        maxItems={6}
        onChange={(ids) => setField('productIds', [...ids])}
      />
    </div>
  );
}

interface BannerSectionEditorProps extends SectionConfigEditorProps {
  readonly isUploading: boolean;
  readonly onUpload: (field: string, event: ChangeEvent<HTMLInputElement>) => void;
}

export function BannerSectionEditor({
  config,
  setField,
  isUploading,
  onUpload,
}: BannerSectionEditorProps) {
  return (
    <div className="space-y-4">
      <ImageUploadField
        label="Banner Image *"
        value={asString(config.imageUrl)}
        required
        isUploading={isUploading}
        onChange={(v) => setField('imageUrl', v)}
        onUpload={(e) => onUpload('imageUrl', e)}
      />
      <div className="space-y-1.5">
        <Label>Alt Text *</Label>
        <Input
          maxLength={120}
          value={asString(config.altText)}
          onChange={(e) => setField('altText', e.target.value)}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label>Relative Link (Optional)</Label>
        <Input
          value={asString(config.link)}
          onChange={(e) => setField('link', e.target.value)}
          placeholder="/products"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Size</Label>
          <Select
            value={asString(config.size, 'medium')}
            onValueChange={(v) => setField('size', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="small">Small (200px)</SelectItem>
              <SelectItem value="medium">Medium (400px)</SelectItem>
              <SelectItem value="full">Full Screen</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Object Fit</Label>
          <Select
            value={asString(config.objectFit, 'cover')}
            onValueChange={(v) => setField('objectFit', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cover">Cover</SelectItem>
              <SelectItem value="contain">Contain</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
