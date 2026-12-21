import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, Package } from 'lucide-react';

import { searchCatalog } from '@/features/catalog/api';
import { ProductCard } from '@/features/catalog/components/product-card';
import {
  fetchVendorBySlug,
  fetchVendorPublicSections,
} from '@/features/storefront/vendor/api';
import { SectionRenderer } from '@/features/storefront/vendor/sections/section-renderer';
import {
  buildVendorHref,
  resolveVendorBasePath,
} from '@/features/storefront/vendor/utils';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';

export default async function VendorHomePage({
  params,
}: {
  readonly params: Promise<{ readonly vendorSlug: string }>;
}) {
  const { vendorSlug } = await params;
  const vendor = await fetchVendorBySlug(vendorSlug);

  if (!vendor || vendor.status !== 'active') {
    notFound();
  }

  const [sections, headersList] = await Promise.all([
    fetchVendorPublicSections(vendor.id),
    headers(),
  ]);
  const basePath = resolveVendorBasePath(
    vendorSlug,
    headersList.get('host'),
    process.env.NEXT_PUBLIC_ROOT_DOMAIN
  );

  if (sections.length > 0) {
    return (
      <div>
        {sections.map((section) => (
          <SectionRenderer
            key={section.id}
            section={section}
            basePath={basePath}
          />
        ))}
      </div>
    );
  }

  // Fallback when vendor has 0 visible sections: latest 12 published products in a 4-col grid
  const fallbackCatalog = await searchCatalog({
    vendorId: vendor.id,
    sort: 'newest',
    limit: 12,
    page: 1,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            {vendor.name}
          </h1>
          {vendor.description ? (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {vendor.description}
            </p>
          ) : null}
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={buildVendorHref(basePath, '/products')}>
            Browse all products
            <ArrowRight className="ml-1.5 size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {fallbackCatalog.products.length > 0 ? (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {fallbackCatalog.products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              productHrefBase={buildVendorHref(basePath, '/product')}
              hideVendorBadge
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Package className="size-6" aria-hidden="true" />}
          title="No products published yet"
          description={`${vendor.name} hasn't listed any products yet. Check back soon for new arrivals.`}
        />
      )}
    </div>
  );
}
