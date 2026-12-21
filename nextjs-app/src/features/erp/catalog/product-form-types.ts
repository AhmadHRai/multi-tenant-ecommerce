export interface VariantAttributeDraft {
  readonly key: string;
  readonly value: string;
}

export interface VariantDraft {
  readonly clientId: string;
  readonly id?: string;
  readonly sku: string;
  readonly barcode: string;
  readonly price: string;
  readonly compareAtPrice: string;
  readonly costPrice: string;
  readonly trackInventory: boolean;
  readonly stock: string;
  readonly isDefault: boolean;
  readonly attributes: readonly VariantAttributeDraft[];
}

export interface ImageDraft {
  readonly clientId: string;
  readonly id?: string;
  readonly url: string;
  readonly variantClientId: string;
}

let draftSequence = 0;

export function createDraftId(prefix: 'var' | 'img'): string {
  draftSequence += 1;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${draftSequence}`;
}
