import { revalidatePath } from 'next/cache';
import { z } from 'zod';

export const idSchema = z.string().trim().min(1, 'Invalid ID');
export const reasonSchema = z.string().trim().max(500).optional();
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9-]+$/,
    'Slug must contain only lowercase letters, numbers, and hyphens'
  );

export function revalidateStorefrontAndDashboard(): void {
  revalidatePath('/dashboard', 'layout');
  revalidatePath('/');
  revalidatePath('/products');
  revalidatePath('/product/[id]', 'page');
  revalidatePath('/category/[slug]', 'page');
  revalidatePath('/[vendorSlug]', 'layout');
}
