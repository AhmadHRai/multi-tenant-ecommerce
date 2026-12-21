'use client';

import type { VendorProduct } from '@/features/erp/catalog/types';
import { ProductPicker } from '@/features/erp/storefront-builder/product-picker';
import {
  asBool,
  asNumber,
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
import { Switch } from '@/shared/ui/switch';

interface CatalogSectionEditorProps extends SectionConfigEditorProps {
  readonly products: readonly VendorProduct[];
}

export function ProductShelfSectionEditor({
  config,
  setField,
  products,
}: CatalogSectionEditorProps) {
  return (
    <div className="space-y-4">
      <ProductPicker
        products={products}
        selectedIds={asStringArray(config.productIds)}
        maxItems={24}
        onChange={(ids) => setField('productIds', [...ids])}
      />
      <div className="space-y-1.5">
        <Label>Layout</Label>
        <Select
          value={asString(config.layout, 'grid-4')}
          onValueChange={(v) => setField('layout', v)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="carousel">Carousel</SelectItem>
            <SelectItem value="grid-2">2 Columns</SelectItem>
            <SelectItem value="grid-3">3 Columns</SelectItem>
            <SelectItem value="grid-4">4 Columns</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        {(
          [
            ['showPrices', 'Show Prices'],
            ['showRatings', 'Show Ratings'],
            ['showAddToCart', 'Show Add to Cart'],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="flex items-center justify-between">
            <Label>{label}</Label>
            <Switch
              checked={asBool(config[key], true)}
              onCheckedChange={(v) => setField(key, v)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function HotDealsSectionEditor({
  config,
  setField,
  products,
}: CatalogSectionEditorProps) {
  return (
    <div className="space-y-4">
      <ProductPicker
        products={products}
        selectedIds={asStringArray(config.productIds)}
        maxItems={16}
        onChange={(ids) => setField('productIds', [...ids])}
      />
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Layout</Label>
          <Select
            value={asString(config.layout, 'grid-3')}
            onValueChange={(v) => setField('layout', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="carousel">Carousel</SelectItem>
              <SelectItem value="grid-3">3 Columns</SelectItem>
              <SelectItem value="grid-4">4 Columns</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Badge Text (max 12)</Label>
          <Input
            maxLength={12}
            value={asString(config.badgeText, 'HOT DEAL')}
            onChange={(e) => setField('badgeText', e.target.value)}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Badge Color</Label>
          <Input
            type="color"
            value={asString(config.badgeColor, '#dc2626')}
            onChange={(e) => setField('badgeColor', e.target.value)}
            className="h-9 p-1"
          />
        </div>
        <div className="space-y-1.5">
          <Label>Badge Text Color</Label>
          <Input
            type="color"
            value={asString(config.badgeTextColor, '#ffffff')}
            onChange={(e) => setField('badgeTextColor', e.target.value)}
            className="h-9 p-1"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>Urgency Text (Optional)</Label>
        <Input
          maxLength={40}
          value={asString(config.urgencyText)}
          onChange={(e) => setField('urgencyText', e.target.value)}
        />
      </div>
    </div>
  );
}

export function NewArrivalsSectionEditor({
  config,
  setField,
  products,
}: CatalogSectionEditorProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Selection Mode</Label>
          <Select
            value={asString(config.mode, 'auto')}
            onValueChange={(v) => setField('mode', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto">Automatic (Newest)</SelectItem>
              <SelectItem value="manual">Manual Curated</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Layout</Label>
          <Select
            value={asString(config.layout, 'grid-4')}
            onValueChange={(v) => setField('layout', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="carousel">Carousel</SelectItem>
              <SelectItem value="grid-3">3 Columns</SelectItem>
              <SelectItem value="grid-4">4 Columns</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {config.mode === 'manual' ? (
        <ProductPicker
          products={products}
          selectedIds={asStringArray(config.productIds)}
          maxItems={12}
          onChange={(ids) => setField('productIds', [...ids])}
        />
      ) : (
        <div className="space-y-1.5">
          <Label>Product Limit (2–12)</Label>
          <Input
            type="number"
            min={2}
            max={12}
            value={asNumber(config.limit, 8)}
            onChange={(e) =>
              setField(
                'limit',
                Math.min(12, Math.max(2, Number(e.target.value) || 8))
              )
            }
          />
        </div>
      )}
    </div>
  );
}
