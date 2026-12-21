'use client';

import type { ChangeEvent } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Trash2 } from 'lucide-react';

import type {
  ImageDraft,
  VariantDraft,
} from '@/features/erp/catalog/product-form-types';
import { resolveMediaUrl } from '@/shared/lib/media';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

export interface ProductImagesSectionProps {
  readonly images: readonly ImageDraft[];
  readonly variants: readonly VariantDraft[];
  readonly isUploading: boolean;
  readonly disabled: boolean;
  readonly onUpload: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onMoveImage: (index: number, direction: -1 | 1) => void;
  readonly onRemoveImage: (clientId: string) => void;
  readonly onLinkVariant: (
    imageClientId: string,
    variantClientId: string
  ) => void;
}

export function ProductImagesSection({
  images,
  variants,
  isUploading,
  disabled,
  onUpload,
  onMoveImage,
  onRemoveImage,
  onLinkVariant,
}: ProductImagesSectionProps) {
  const linkableVariants = variants.filter((v) => v.sku.trim().length > 0);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Product Media &amp; Variant Linking</CardTitle>
          <CardDescription>
            Upload images, reorder them, and optionally link each image to a
            specific variant SKU.
          </CardDescription>
        </div>
        <label className="relative inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-accent focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
          {isUploading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <ImagePlus className="size-4" />
          )}
          <span>{isUploading ? 'Uploading...' : 'Upload Images'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            disabled={isUploading || disabled}
            onChange={onUpload}
          />
        </label>
      </CardHeader>
      <CardContent>
        {images.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No images uploaded yet. Upload JPG, PNG, or WebP files (max 5 MB
            each).
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((img, index) => {
              const resolved = resolveMediaUrl(img.url);
              const linkedExists = linkableVariants.some(
                (v) => v.clientId === img.variantClientId
              );
              return (
                <div
                  key={img.clientId}
                  className="space-y-3 rounded-xl border border-border bg-card p-3"
                >
                  <div className="relative aspect-square overflow-hidden rounded-lg bg-muted">
                    {resolved ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolved}
                        alt={`Product media ${index + 1}`}
                        className="size-full object-cover"
                      />
                    ) : null}
                    <Badge className="absolute top-2 left-2">
                      #{index + 1}
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Linked Variant</Label>
                    <Select
                      value={linkedExists ? img.variantClientId : '__all__'}
                      onValueChange={(v) =>
                        onLinkVariant(
                          img.clientId,
                          v === '__all__' ? '' : v
                        )
                      }
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="All Variants (Product-level)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__all__">
                          All Variants (Product-level)
                        </SelectItem>
                        {linkableVariants.map((v) => (
                          <SelectItem key={v.clientId} value={v.clientId}>
                            SKU: {v.sku}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-7"
                        aria-label={`Move image ${index + 1} up`}
                        disabled={index === 0}
                        onClick={() => onMoveImage(index, -1)}
                      >
                        <ArrowUp className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="size-7"
                        aria-label={`Move image ${index + 1} down`}
                        disabled={index === images.length - 1}
                        onClick={() => onMoveImage(index, 1)}
                      >
                        <ArrowDown className="size-3.5" />
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7 text-destructive"
                      aria-label={`Remove image ${index + 1}`}
                      onClick={() => onRemoveImage(img.clientId)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
