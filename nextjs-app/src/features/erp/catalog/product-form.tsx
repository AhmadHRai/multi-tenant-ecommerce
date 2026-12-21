'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Save, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';

import {
  createProductAction,
  updateProductAction,
} from '@/features/erp/catalog/actions';
import { ProductDetailsSection } from '@/features/erp/catalog/product-details-section';
import {
  createDraftId,
  type ImageDraft,
  type VariantDraft,
} from '@/features/erp/catalog/product-form-types';
import { ProductImagesSection } from '@/features/erp/catalog/product-images-section';
import { ProductVariantsSection } from '@/features/erp/catalog/product-variants-section';
import type { CategoryNode, VendorProduct } from '@/features/erp/catalog/types';
import { uploadImageAction } from '@/features/erp/upload-action';
import { toDecimalNumber } from '@/shared/lib/format';
import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/ui/page-header';

interface ProductFormProps {
  readonly vendorId: string;
  readonly categories: readonly CategoryNode[];
  readonly attributeSuggestions?: readonly string[];
  readonly initialProduct?: VendorProduct | null;
}

function findCategoryPath(
  nodes: readonly CategoryNode[],
  targetId: string
): { readonly parentId: string; readonly subId: string } {
  for (const parent of nodes) {
    if (parent.id === targetId) return { parentId: parent.id, subId: '' };
    const child = parent.children?.find((c) => c.id === targetId);
    if (child) return { parentId: parent.id, subId: child.id };
  }
  return { parentId: nodes[0]?.id ?? '', subId: '' };
}

function buildInitialVariants(
  initialProduct?: VendorProduct | null
): readonly VariantDraft[] {
  if (initialProduct && initialProduct.variants.length > 0) {
    return initialProduct.variants.map((v) => ({
      clientId: v.id,
      id: v.id,
      sku: v.sku,
      barcode: v.barcode ?? '',
      price: String(v.price ?? 0),
      compareAtPrice:
        v.compareAtPrice !== null && v.compareAtPrice !== undefined
          ? String(v.compareAtPrice)
          : '',
      costPrice:
        v.costPrice !== null && v.costPrice !== undefined
          ? String(v.costPrice)
          : '',
      trackInventory: v.trackInventory ?? true,
      stock: String(v.stock ?? 0),
      isDefault: v.isDefault,
      attributes: v.attributes
        ? Object.entries(v.attributes).map(([key, value]) => ({
            key,
            value: String(value),
          }))
        : [],
    }));
  }
  return [
    {
      clientId: createDraftId('var'),
      sku: '',
      barcode: '',
      price: '0.00',
      compareAtPrice: '',
      costPrice: '',
      trackInventory: true,
      stock: '0',
      isDefault: true,
      attributes: [{ key: 'Size', value: 'Standard' }],
    },
  ];
}

function buildInitialImages(
  initialProduct?: VendorProduct | null
): readonly ImageDraft[] {
  if (!initialProduct) return [];
  const validVariantIds = new Set(initialProduct.variants.map((v) => v.id));
  return [...initialProduct.images]
    .sort((a, b) => a.order - b.order)
    .map((img) => ({
      clientId: img.id,
      id: img.id,
      url: img.url,
      variantClientId:
        img.variantId && validVariantIds.has(img.variantId)
          ? img.variantId
          : '',
    }));
}

export function ProductForm({
  vendorId,
  categories,
  attributeSuggestions = [],
  initialProduct,
}: ProductFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);

  const initialCatPath = initialProduct?.categoryId
    ? findCategoryPath(categories, initialProduct.categoryId)
    : { parentId: categories[0]?.id ?? '', subId: '' };

  const isSuspended = initialProduct?.status === 'suspended';
  const [title, setTitle] = useState(initialProduct?.title ?? '');
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>(
    initialProduct?.status === 'published' ||
      initialProduct?.status === 'archived'
      ? initialProduct.status
      : 'draft'
  );
  const [parentCategoryId, setParentCategoryId] = useState(
    initialCatPath.parentId
  );
  const [subCategoryId, setSubCategoryId] = useState(initialCatPath.subId);
  const [basePrice, setBasePrice] = useState(
    initialProduct?.basePrice !== undefined && initialProduct?.basePrice !== null
      ? String(initialProduct.basePrice)
      : ''
  );
  const [description, setDescription] = useState(
    initialProduct?.description ?? ''
  );
  const [specifications, setSpecifications] = useState(
    initialProduct?.specifications ?? ''
  );
  const [fastDelivery, setFastDelivery] = useState(
    initialProduct?.fastDelivery ?? false
  );
  const [freeShipping, setFreeShipping] = useState(
    initialProduct?.freeShipping ?? false
  );
  const [variants, setVariants] = useState<readonly VariantDraft[]>(() =>
    buildInitialVariants(initialProduct)
  );
  const [images, setImages] = useState<readonly ImageDraft[]>(() =>
    buildInitialImages(initialProduct)
  );

  const effectiveCategoryId = subCategoryId || parentCategoryId;
  const formLocked = isSuspended || isPending;

  const updateVariant = (
    clientId: string,
    patch: Partial<VariantDraft>
  ): void => {
    setVariants((prev) =>
      prev.map((item) =>
        item.clientId === clientId ? { ...item, ...patch } : item
      )
    );
  };

  const setDefaultVariant = (clientId: string): void => {
    setVariants((prev) =>
      prev.map((item) => ({ ...item, isDefault: item.clientId === clientId }))
    );
  };

  const addVariant = (): void => {
    setVariants((prev) => [
      ...prev,
      {
        clientId: createDraftId('var'),
        sku: '',
        barcode: '',
        price: basePrice || '0.00',
        compareAtPrice: '',
        costPrice: '',
        trackInventory: true,
        stock: '0',
        isDefault: prev.length === 0,
        attributes: [],
      },
    ]);
  };

  const removeVariant = (clientId: string): void => {
    setVariants((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((item) => item.clientId !== clientId);
      if (!next.some((v) => v.isDefault) && next[0]) {
        next[0] = { ...next[0], isDefault: true };
      }
      return next;
    });
    setImages((prev) =>
      prev.map((img) =>
        img.variantClientId === clientId ? { ...img, variantClientId: '' } : img
      )
    );
  };

  const addAttribute = (clientId: string, initialKey = ''): void => {
    setVariants((prev) =>
      prev.map((v) =>
        v.clientId === clientId
          ? {
              ...v,
              attributes: [...v.attributes, { key: initialKey, value: '' }],
            }
          : v
      )
    );
  };

  const updateAttribute = (
    clientId: string,
    attrIndex: number,
    field: 'key' | 'value',
    value: string
  ): void => {
    setVariants((prev) =>
      prev.map((v) =>
        v.clientId === clientId
          ? {
              ...v,
              attributes: v.attributes.map((a, ai) =>
                ai === attrIndex ? { ...a, [field]: value } : a
              ),
            }
          : v
      )
    );
  };

  const removeAttribute = (clientId: string, attrIndex: number): void => {
    setVariants((prev) =>
      prev.map((v) =>
        v.clientId === clientId
          ? {
              ...v,
              attributes: v.attributes.filter((_, ai) => ai !== attrIndex),
            }
          : v
      )
    );
  };

  const handleImageUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ): Promise<void> => {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);
    try {
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append('file', file);
        const result = await uploadImageAction(formData);
        if (!result.ok) {
          toast.error(result.error);
          continue;
        }
        setImages((prev) => [
          ...prev,
          {
            clientId: createDraftId('img'),
            url: result.data.url,
            variantClientId: '',
          },
        ]);
      }
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  const moveImage = (index: number, direction: -1 | 1): void => {
    setImages((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const current = copy[index];
      const swap = copy[target];
      if (!current || !swap) return prev;
      copy[index] = swap;
      copy[target] = current;
      return copy;
    });
  };

  const removeImage = (clientId: string): void => {
    setImages((prev) => prev.filter((item) => item.clientId !== clientId));
  };

  const linkImageToVariant = (
    imageClientId: string,
    variantClientId: string
  ): void => {
    setImages((prev) =>
      prev.map((item) =>
        item.clientId === imageClientId ? { ...item, variantClientId } : item
      )
    );
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (isSuspended) {
      toast.error(
        'This product is suspended by platform moderation and cannot be edited.'
      );
      return;
    }
    if (!title.trim()) {
      toast.error('Product title is required.');
      return;
    }
    if (!effectiveCategoryId) {
      toast.error('Please select a category.');
      return;
    }
    if (!description.trim()) {
      toast.error('Product description is required.');
      return;
    }
    if (variants.some((v) => !v.sku.trim())) {
      toast.error('Every variant must have a SKU.');
      return;
    }

    const clientIdToSku = new Map(
      variants.map((v) => [v.clientId, v.sku.trim()])
    );

    const payloadVariants = variants.map((v) => {
      const attrs: Record<string, string> = {};
      for (const pair of v.attributes) {
        if (pair.key.trim() && pair.value.trim()) {
          attrs[pair.key.trim()] = pair.value.trim();
        }
      }
      const trimmedBarcode = v.barcode.trim();
      const trimmedCompare = v.compareAtPrice.trim();
      const trimmedCost = v.costPrice.trim();
      return {
        id: v.id,
        sku: v.sku.trim(),
        barcode: trimmedBarcode.length > 0 ? trimmedBarcode : null,
        price: toDecimalNumber(v.price),
        compareAtPrice:
          trimmedCompare.length > 0 ? toDecimalNumber(trimmedCompare) : null,
        costPrice: trimmedCost.length > 0 ? toDecimalNumber(trimmedCost) : 0,
        trackInventory: v.trackInventory,
        stock: Math.max(0, Math.floor(toDecimalNumber(v.stock))),
        attributes: Object.keys(attrs).length > 0 ? attrs : undefined,
        isDefault: v.isDefault,
      };
    });

    const payloadImages = images.map((img, order) => {
      const linkedSku = img.variantClientId
        ? clientIdToSku.get(img.variantClientId)
        : undefined;
      return {
        id: img.id,
        url: img.url,
        order,
        variantSku: linkedSku || undefined,
      };
    });

    const commonPayload = {
      vendorId,
      categoryId: effectiveCategoryId,
      title,
      description,
      specifications,
      basePrice: basePrice ? toDecimalNumber(basePrice) : undefined,
      fastDelivery,
      freeShipping,
      status,
      variants: payloadVariants,
      images: payloadImages,
    };

    startTransition(async () => {
      const result = initialProduct
        ? await updateProductAction({
            ...commonPayload,
            productId: initialProduct.id,
          })
        : await createProductAction(commonPayload);

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      toast.success(
        initialProduct ? 'Product updated.' : 'Product created.'
      );
      router.push('/dashboard/products');
      router.refresh();
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PageHeader
        title={initialProduct ? `Edit: ${initialProduct.title}` : 'New Product'}
        description="Configure product details, nested category, multi-variant pricing matrix, and variant-linked media."
        actions={
          <>
            <Button type="button" variant="outline" asChild>
              <Link href="/dashboard/products">
                <ArrowLeft className="size-4" />
                Back
              </Link>
            </Button>
            <Button type="submit" disabled={formLocked}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {isSuspended
                ? 'Locked by Moderation'
                : initialProduct
                  ? 'Save Changes'
                  : 'Create Product'}
            </Button>
          </>
        }
      />

      {isSuspended ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"
        >
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-destructive" />
          <div className="space-y-1">
            <p className="font-semibold text-destructive">
              Suspended by Platform Moderation
            </p>
            <p className="text-foreground">
              {initialProduct?.moderationReason ??
                'This listing violated marketplace content policies and cannot be edited or republished until restored by platform staff.'}
            </p>
          </div>
        </div>
      ) : null}

      <fieldset disabled={formLocked} className="contents">
        <ProductDetailsSection
          title={title}
          description={description}
          specifications={specifications}
          status={status}
          isSuspended={isSuspended}
          disabled={formLocked}
          categories={categories}
          parentCategoryId={parentCategoryId}
          subCategoryId={subCategoryId}
          basePrice={basePrice}
          fastDelivery={fastDelivery}
          freeShipping={freeShipping}
          onTitleChange={setTitle}
          onDescriptionChange={setDescription}
          onSpecificationsChange={setSpecifications}
          onStatusChange={setStatus}
          onParentCategoryChange={setParentCategoryId}
          onSubCategoryChange={setSubCategoryId}
          onBasePriceChange={setBasePrice}
          onFastDeliveryChange={setFastDelivery}
          onFreeShippingChange={setFreeShipping}
        />

        <ProductVariantsSection
          variants={variants}
          attributeSuggestions={attributeSuggestions}
          onAddVariant={addVariant}
          onRemoveVariant={removeVariant}
          onUpdateVariant={updateVariant}
          onSetDefaultVariant={setDefaultVariant}
          onAddAttribute={addAttribute}
          onUpdateAttribute={updateAttribute}
          onRemoveAttribute={removeAttribute}
        />

        <ProductImagesSection
          images={images}
          variants={variants}
          isUploading={isUploading}
          disabled={formLocked}
          onUpload={(e) => void handleImageUpload(e)}
          onMoveImage={moveImage}
          onRemoveImage={removeImage}
          onLinkVariant={linkImageToVariant}
        />
      </fieldset>

      {attributeSuggestions.length > 0 ? (
        <datalist id="erp-attribute-suggestions">
          {attributeSuggestions.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      ) : null}
    </form>
  );
}
