'use client';

import type { CategoryNode } from '@/features/erp/catalog/types';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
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
import { Textarea } from '@/shared/ui/textarea';

export interface ProductDetailsSectionProps {
  readonly title: string;
  readonly description: string;
  readonly specifications: string;
  readonly status: 'draft' | 'published' | 'archived';
  readonly isSuspended: boolean;
  readonly disabled: boolean;
  readonly categories: readonly CategoryNode[];
  readonly parentCategoryId: string;
  readonly subCategoryId: string;
  readonly basePrice: string;
  readonly fastDelivery: boolean;
  readonly freeShipping: boolean;
  readonly onTitleChange: (value: string) => void;
  readonly onDescriptionChange: (value: string) => void;
  readonly onSpecificationsChange: (value: string) => void;
  readonly onStatusChange: (value: 'draft' | 'published' | 'archived') => void;
  readonly onParentCategoryChange: (value: string) => void;
  readonly onSubCategoryChange: (value: string) => void;
  readonly onBasePriceChange: (value: string) => void;
  readonly onFastDeliveryChange: (value: boolean) => void;
  readonly onFreeShippingChange: (value: boolean) => void;
}

export function ProductDetailsSection({
  title,
  description,
  specifications,
  status,
  isSuspended,
  disabled,
  categories,
  parentCategoryId,
  subCategoryId,
  basePrice,
  fastDelivery,
  freeShipping,
  onTitleChange,
  onDescriptionChange,
  onSpecificationsChange,
  onStatusChange,
  onParentCategoryChange,
  onSubCategoryChange,
  onBasePriceChange,
  onFastDeliveryChange,
  onFreeShippingChange,
}: ProductDetailsSectionProps) {
  const selectedParent =
    categories.find((c) => c.id === parentCategoryId) ?? null;
  const subCategories = selectedParent?.children ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Core Details</CardTitle>
          <CardDescription>
            Title, storefront description, and structured specifications.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="product-title">Product Title</Label>
            <Input
              id="product-title"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="e.g., Merino Wool Crewneck Sweater"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-description">Description</Label>
            <Textarea
              id="product-description"
              rows={4}
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder="Describe materials, fit, key features, and use cases..."
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-specs">
              Specifications (Markdown supported)
            </Label>
            <Textarea
              id="product-specs"
              rows={4}
              value={specifications}
              onChange={(e) => onSpecificationsChange(e.target.value)}
              placeholder="- Weight: 320g&#10;- Material: 100% Merino Wool&#10;- Care: Cold gentle wash"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organization &amp; Status</CardTitle>
          <CardDescription>
            Assign a parent and optional sub-category.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Status</Label>
            {isSuspended ? (
              <div className="flex items-center justify-between rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm font-medium text-destructive">
                <span>Suspended by Platform</span>
              </div>
            ) : (
              <Select
                value={status}
                onValueChange={(v) =>
                  onStatusChange(v as 'draft' | 'published' | 'archived')
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="published">Published</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>

          <div className="space-y-2">
            <Label>Parent Category</Label>
            <Select
              disabled={disabled}
              value={parentCategoryId}
              onValueChange={(v) => {
                onParentCategoryChange(v);
                onSubCategoryChange('');
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select parent category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {subCategories.length > 0 ? (
            <div className="space-y-2">
              <Label>Sub-Category (Optional)</Label>
              <Select
                disabled={disabled}
                value={subCategoryId || '__parent__'}
                onValueChange={(v) =>
                  onSubCategoryChange(v === '__parent__' ? '' : v)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Use parent category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__parent__">
                    None (keep in {selectedParent?.name})
                  </SelectItem>
                  {subCategories.map((sub) => (
                    <SelectItem key={sub.id} value={sub.id}>
                      {sub.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="base-price">Fallback Base Price ($)</Label>
            <Input
              id="base-price"
              type="number"
              step="0.01"
              min="0"
              value={basePrice}
              onChange={(e) => onBasePriceChange(e.target.value)}
              placeholder="0.00"
            />
          </div>

          <div className="space-y-3 border-t pt-4">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <Label htmlFor="fast-delivery">Fast Delivery</Label>
                <p className="text-xs text-muted-foreground">
                  Highlight expedited fulfillment on storefront cards.
                </p>
              </div>
              <Switch
                id="fast-delivery"
                disabled={disabled}
                checked={fastDelivery}
                onCheckedChange={onFastDeliveryChange}
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <Label htmlFor="free-shipping">Free Shipping</Label>
                <p className="text-xs text-muted-foreground">
                  Show free shipping badge for this product.
                </p>
              </div>
              <Switch
                id="free-shipping"
                disabled={disabled}
                checked={freeShipping}
                onCheckedChange={onFreeShippingChange}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
