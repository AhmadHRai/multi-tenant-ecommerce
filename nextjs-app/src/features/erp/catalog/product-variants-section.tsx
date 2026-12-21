'use client';

import Link from 'next/link';
import { ArrowUpRight, Plus, Trash2 } from 'lucide-react';

import type { VariantDraft } from '@/features/erp/catalog/product-form-types';
import { formatPercent, toDecimalNumber } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Switch } from '@/shared/ui/switch';

export interface ProductVariantsSectionProps {
  readonly variants: readonly VariantDraft[];
  readonly attributeSuggestions: readonly string[];
  readonly onAddVariant: () => void;
  readonly onRemoveVariant: (clientId: string) => void;
  readonly onUpdateVariant: (
    clientId: string,
    patch: Partial<VariantDraft>
  ) => void;
  readonly onSetDefaultVariant: (clientId: string) => void;
  readonly onAddAttribute: (clientId: string, initialKey?: string) => void;
  readonly onUpdateAttribute: (
    clientId: string,
    attrIndex: number,
    field: 'key' | 'value',
    value: string
  ) => void;
  readonly onRemoveAttribute: (clientId: string, attrIndex: number) => void;
}

export function ProductVariantsSection({
  variants,
  attributeSuggestions,
  onAddVariant,
  onRemoveVariant,
  onUpdateVariant,
  onSetDefaultVariant,
  onAddAttribute,
  onUpdateAttribute,
  onRemoveAttribute,
}: ProductVariantsSectionProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle>Variants &amp; Pricing Matrix</CardTitle>
          <CardDescription>
            Define SKUs, pricing, cost/margin preview, initial stock, and
            dynamic attributes.
          </CardDescription>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onAddVariant}>
          <Plus className="size-4" />
          Add Variant
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {variants.map((variant, index) => {
          const priceNum = toDecimalNumber(variant.price);
          const costNum = toDecimalNumber(variant.costPrice);
          const marginPct =
            priceNum > 0 && costNum > 0
              ? ((priceNum - costNum) / priceNum) * 100
              : null;

          return (
            <div
              key={variant.clientId}
              className="space-y-4 rounded-xl border border-border bg-muted/20 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Variant #{index + 1}
                  </span>
                  {variant.isDefault ? (
                    <Badge variant="secondary">Default</Badge>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onSetDefaultVariant(variant.clientId)}
                    >
                      Set as Default
                    </Button>
                  )}
                  {marginPct !== null ? (
                    <Badge variant="outline" className="font-mono">
                      Margin {formatPercent(marginPct)}
                    </Badge>
                  ) : null}
                </div>
                {variants.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={`Remove variant ${index + 1}`}
                    onClick={() => onRemoveVariant(variant.clientId)}
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="space-y-1">
                  <Label>SKU *</Label>
                  <Input
                    value={variant.sku}
                    onChange={(e) =>
                      onUpdateVariant(variant.clientId, { sku: e.target.value })
                    }
                    placeholder="SKU-001"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Barcode</Label>
                  <Input
                    value={variant.barcode}
                    onChange={(e) =>
                      onUpdateVariant(variant.clientId, {
                        barcode: e.target.value,
                      })
                    }
                    placeholder="UPC / EAN / GTIN"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Price ($) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={variant.price}
                    onChange={(e) =>
                      onUpdateVariant(variant.clientId, {
                        price: e.target.value,
                      })
                    }
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Compare At ($)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={variant.compareAtPrice}
                    onChange={(e) =>
                      onUpdateVariant(variant.clientId, {
                        compareAtPrice: e.target.value,
                      })
                    }
                    placeholder="Sale strikethrough"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Unit Cost / COGS ($)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={variant.costPrice}
                    onChange={(e) =>
                      onUpdateVariant(variant.clientId, {
                        costPrice: e.target.value,
                      })
                    }
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Label>
                      {variant.id ? 'Available Stock' : 'Initial Stock'}
                    </Label>
                    {variant.id && variant.sku.trim() ? (
                      <Link
                        href={`/dashboard/inventory?search=${encodeURIComponent(variant.sku.trim())}`}
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-primary hover:underline"
                      >
                        Adjust in ERP
                        <ArrowUpRight className="size-3" />
                      </Link>
                    ) : null}
                  </div>
                  <Input
                    type="number"
                    min="0"
                    value={variant.stock}
                    readOnly={Boolean(variant.id)}
                    disabled={Boolean(variant.id)}
                    onChange={(e) =>
                      onUpdateVariant(variant.clientId, {
                        stock: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border/70 bg-muted/20 px-3 py-2">
                <div>
                  <p className="text-xs font-medium text-foreground">
                    Track Inventory Levels
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Enforce warehouse stock checks during cart and checkout
                  </p>
                </div>
                <Switch
                  checked={variant.trackInventory}
                  onCheckedChange={(checked) =>
                    onUpdateVariant(variant.clientId, {
                      trackInventory: checked,
                    })
                  }
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="text-xs text-muted-foreground">
                    Attributes (e.g. Color, Size, Storage)
                  </Label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {attributeSuggestions
                      .filter(
                        (suggestion) =>
                          !variant.attributes.some(
                            (a) =>
                              a.key.trim().toLowerCase() ===
                              suggestion.toLowerCase()
                          )
                      )
                      .slice(0, 6)
                      .map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() =>
                            onAddAttribute(variant.clientId, suggestion)
                          }
                          className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                        >
                          + {suggestion}
                        </button>
                      ))}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onAddAttribute(variant.clientId)}
                    >
                      <Plus className="size-3.5" />
                      Add Attribute
                    </Button>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {variant.attributes.map((attr, attrIndex) => (
                    <div
                      key={`${variant.clientId}-attr-${attrIndex}`}
                      className="flex items-center gap-1.5"
                    >
                      <Input
                        list="erp-attribute-suggestions"
                        value={attr.key}
                        onChange={(e) =>
                          onUpdateAttribute(
                            variant.clientId,
                            attrIndex,
                            'key',
                            e.target.value
                          )
                        }
                        placeholder="Key (e.g. Color)"
                        className="h-8 text-xs"
                      />
                      <Input
                        value={attr.value}
                        onChange={(e) =>
                          onUpdateAttribute(
                            variant.clientId,
                            attrIndex,
                            'value',
                            e.target.value
                          )
                        }
                        placeholder="Value (e.g. Navy)"
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0"
                        aria-label={`Remove attribute ${attrIndex + 1} for variant ${index + 1}`}
                        onClick={() =>
                          onRemoveAttribute(variant.clientId, attrIndex)
                        }
                      >
                        <Trash2 className="size-3.5 text-muted-foreground" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
