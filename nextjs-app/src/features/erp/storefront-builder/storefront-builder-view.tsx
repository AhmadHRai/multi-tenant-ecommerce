'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Eye,
  FileText,
  Monitor,
  Palette,
  RefreshCw,
  Rows3,
  Settings,
  Smartphone,
  Tablet,
} from 'lucide-react';

import type { CategoryNode, VendorProduct } from '@/features/erp/catalog/types';
import type {
  StoreSectionItem,
  VendorStorefrontProfile,
} from '@/features/erp/storefront-builder/types';
import { ThemeBrandingTab } from '@/features/erp/storefront-builder/theme-branding-tab';
import { SectionsBuilderTab } from '@/features/erp/storefront-builder/sections-builder-tab';
import { SocialPoliciesTab } from '@/features/erp/storefront-builder/social-policies-tab';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { PageHeader } from '@/shared/ui/page-header';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';

interface StorefrontBuilderViewProps {
  readonly vendorId: string;
  readonly profile: VendorStorefrontProfile;
  readonly sections: readonly StoreSectionItem[];
  readonly products: readonly VendorProduct[];
  readonly categories: readonly CategoryNode[];
}

type ViewportSize = 'desktop' | 'tablet' | 'mobile';

const VIEWPORT_WIDTH: Readonly<Record<ViewportSize, string>> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
};

export function StorefrontBuilderView({
  vendorId,
  profile,
  sections,
  products,
  categories,
}: StorefrontBuilderViewProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [viewport, setViewport] = useState<ViewportSize>('desktop');

  const openPreview = () => {
    setPreviewVersion((v) => v + 1);
    setPreviewOpen(true);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Storefront Customizer"
        description="Pick a tweakcn theme, configure announcement bar, policies, and drag-and-drop home page sections."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/dashboard/settings">
                <Settings className="size-4" />
                Logo, Banner &amp; Shipping
              </Link>
            </Button>
            <Button variant="outline" onClick={openPreview}>
              <Eye className="size-4" />
              Live Storefront Preview
            </Button>
          </>
        }
      />

      <Tabs defaultValue="theme" className="space-y-6">
        <TabsList>
          <TabsTrigger value="theme" className="gap-1.5">
            <Palette className="size-4" />
            Theme &amp; Bar
          </TabsTrigger>
          <TabsTrigger value="sections" className="gap-1.5">
            <Rows3 className="size-4" />
            Sections ({sections.length}/15)
          </TabsTrigger>
          <TabsTrigger value="policies" className="gap-1.5">
            <FileText className="size-4" />
            Social &amp; Policies
          </TabsTrigger>
        </TabsList>

        <TabsContent value="theme">
          <ThemeBrandingTab vendorId={vendorId} profile={profile} />
        </TabsContent>

        <TabsContent value="sections">
          <SectionsBuilderTab
            key={sections
              .map(
                (s) =>
                  `${s.id}:${s.order}:${s.isVisible}:${s.title ?? ''}:${JSON.stringify(s.config)}`
              )
              .join('|')}
            vendorId={vendorId}
            initialSections={sections}
            products={products}
            categories={categories}
          />
        </TabsContent>

        <TabsContent value="policies">
          <SocialPoliciesTab vendorId={vendorId} profile={profile} />
        </TabsContent>
      </Tabs>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="flex h-[88vh] max-w-6xl flex-col">
          <DialogHeader className="flex flex-row items-center justify-between gap-4 pr-8">
            <div>
              <DialogTitle>Live Storefront Preview</DialogTitle>
              <DialogDescription>
                Previewing /{profile.slug} across responsive viewports.
              </DialogDescription>
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-border p-1">
              <Button
                type="button"
                size="sm"
                variant={viewport === 'desktop' ? 'default' : 'ghost'}
                onClick={() => setViewport('desktop')}
              >
                <Monitor className="size-4" />
                Desktop
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewport === 'tablet' ? 'default' : 'ghost'}
                onClick={() => setViewport('tablet')}
              >
                <Tablet className="size-4" />
                Tablet
              </Button>
              <Button
                type="button"
                size="sm"
                variant={viewport === 'mobile' ? 'default' : 'ghost'}
                onClick={() => setViewport('mobile')}
              >
                <Smartphone className="size-4" />
                Mobile
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setPreviewVersion((v) => v + 1)}
                title="Reload storefront preview"
              >
                <RefreshCw className="size-4" />
              </Button>
            </div>
          </DialogHeader>

          <div className="flex flex-1 justify-center overflow-auto rounded-xl border border-border bg-muted/40 p-4">
            <iframe
              key={previewVersion}
              title={`${profile.name} live storefront preview`}
              src={`/${profile.slug}`}
              style={{ width: VIEWPORT_WIDTH[viewport] }}
              className="h-full rounded-lg border border-border bg-background shadow-sm transition-all"
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
