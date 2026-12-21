'use client';

import { useState, useTransition, type ChangeEvent, type FormEvent } from 'react';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';

import type { CategoryNode, VendorProduct } from '@/features/erp/catalog/types';
import type {
  StoreSectionItem,
  StoreSectionType,
} from '@/features/erp/storefront-builder/types';
import {
  createSectionAction,
  updateSectionAction,
} from '@/features/erp/storefront-builder/actions';
import {
  HotDealsSectionEditor,
  NewArrivalsSectionEditor,
  ProductShelfSectionEditor,
} from '@/features/erp/storefront-builder/section-editors/catalog-section-editors';
import {
  CategoryShowcaseSectionEditor,
  RichTextSectionEditor,
  TestimonialsSectionEditor,
} from '@/features/erp/storefront-builder/section-editors/content-section-editors';
import {
  BannerSectionEditor,
  HeroSectionEditor,
} from '@/features/erp/storefront-builder/section-editors/hero-banner-editors';
import { getDefaultSectionConfig } from '@/features/erp/storefront-builder/section-editors/shared';
import { uploadImageAction } from '@/features/erp/upload-action';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/ui/sheet';

export { getDefaultSectionConfig };

interface SectionEditorSheetProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly vendorId: string;
  readonly sectionType: StoreSectionType;
  readonly existingSection: StoreSectionItem | null;
  readonly products: readonly VendorProduct[];
  readonly categories: readonly CategoryNode[];
  readonly onSaved: () => void;
}

export function SectionEditorSheet({
  open,
  onOpenChange,
  vendorId,
  sectionType,
  existingSection,
  products,
  categories,
  onSaved,
}: SectionEditorSheetProps) {
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);

  const [title, setTitle] = useState(existingSection?.title ?? '');
  const [config, setConfig] = useState<Record<string, unknown>>(() =>
    existingSection
      ? { ...getDefaultSectionConfig(sectionType), ...existingSection.config }
      : getDefaultSectionConfig(sectionType)
  );

  const setField = (key: string, value: unknown): void => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleUpload = async (
    field: string,
    event: ChangeEvent<HTMLInputElement>
  ): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await uploadImageAction(formData);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setField(field, result.data.url);
      toast.success('Image uploaded.');
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    startTransition(async () => {
      const result = existingSection
        ? await updateSectionAction({
            vendorId,
            sectionId: existingSection.id,
            title,
            config,
          })
        : await createSectionAction({
            vendorId,
            type: sectionType,
            title,
            isVisible: true,
            config,
          });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(existingSection ? 'Section updated.' : 'Section added.');
      onOpenChange(false);
      onSaved();
    });
  };

  const renderSectionEditor = () => {
    switch (sectionType) {
      case 'hero':
        return (
          <HeroSectionEditor
            config={config}
            setField={setField}
            products={products}
            isUploading={isUploading}
            onUpload={handleUpload}
          />
        );
      case 'product_shelf':
        return (
          <ProductShelfSectionEditor
            config={config}
            setField={setField}
            products={products}
          />
        );
      case 'hot_deals':
        return (
          <HotDealsSectionEditor
            config={config}
            setField={setField}
            products={products}
          />
        );
      case 'new_arrivals':
        return (
          <NewArrivalsSectionEditor
            config={config}
            setField={setField}
            products={products}
          />
        );
      case 'banner':
        return (
          <BannerSectionEditor
            config={config}
            setField={setField}
            isUploading={isUploading}
            onUpload={handleUpload}
          />
        );
      case 'rich_text':
        return <RichTextSectionEditor config={config} setField={setField} />;
      case 'category_showcase':
        return (
          <CategoryShowcaseSectionEditor
            config={config}
            setField={setField}
            categories={categories}
          />
        );
      case 'testimonials':
        return <TestimonialsSectionEditor config={config} setField={setField} />;
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>
            {existingSection ? 'Edit Section' : 'Configure New Section'}
          </SheetTitle>
          <SheetDescription>
            Type: <span className="font-mono">{sectionType}</span>
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="section-title">Section Heading (Optional)</Label>
            <Input
              id="section-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Featured Collection"
            />
          </div>

          {renderSectionEditor()}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || isUploading}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Save Section
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
