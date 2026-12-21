'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ImagePlus, Loader2, Palette, Save } from 'lucide-react';
import { toast } from 'sonner';

import type { VendorStorefrontProfile } from '@/features/erp/storefront-builder/types';
import { updateVendorSettingsAction } from '@/features/erp/settings/actions';
import { uploadImageAction } from '@/features/erp/upload-action';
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
import { PageHeader } from '@/shared/ui/page-header';
import { Textarea } from '@/shared/ui/textarea';
import { toDecimalNumber } from '@/shared/lib/format';
import { resolveMediaUrl } from '@/shared/lib/media';

interface SettingsViewProps {
  readonly vendorId: string;
  readonly profile: VendorStorefrontProfile;
}

export function SettingsView({ vendorId, profile }: SettingsViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);

  const [name, setName] = useState(profile.name);
  const [description, setDescription] = useState(profile.description ?? '');
  const [logoUrl, setLogoUrl] = useState(profile.logoUrl ?? '');
  const [bannerUrl, setBannerUrl] = useState(profile.bannerUrl ?? '');
  const [flatShippingFee, setFlatShippingFee] = useState(
    profile.flatShippingFee !== null && profile.flatShippingFee !== undefined
      ? String(profile.flatShippingFee)
      : '0'
  );

  const handleUpload = async (
    target: 'logo' | 'banner',
    event: React.ChangeEvent<HTMLInputElement>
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
      if (target === 'logo') setLogoUrl(result.data.url);
      else setBannerUrl(result.data.url);
      toast.success(`${target === 'logo' ? 'Logo' : 'Banner'} uploaded.`);
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!name.trim()) {
      toast.error('Store name is required.');
      return;
    }

    startTransition(async () => {
      const result = await updateVendorSettingsAction({
        vendorId,
        name,
        description,
        logoUrl,
        bannerUrl,
        flatShippingFee: Math.max(0, toDecimalNumber(flatShippingFee)),
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Store settings saved.');
      router.refresh();
    });
  };

  const resolvedLogo = resolveMediaUrl(logoUrl);
  const resolvedBanner = resolveMediaUrl(bannerUrl);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PageHeader
        title="Store Settings"
        description="Update your store identity, branding assets, and flat shipping rate."
        actions={
          <>
            <Button type="button" variant="outline" asChild>
              <Link href="/dashboard/storefront">
                <Palette className="size-4" />
                Customize Theme &amp; Policies
              </Link>
            </Button>
            <Button type="submit" disabled={isPending || isUploading}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Save Settings
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Store Profile</CardTitle>
            <CardDescription>
              Public store name, bio, and checkout flat shipping fee.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="store-name">Store Name *</Label>
              <Input
                id="store-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="store-slug">Storefront Slug</Label>
              <Input id="store-slug" value={profile.slug} readOnly disabled />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="store-desc">Description</Label>
              <Textarea
                id="store-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell shoppers what makes your store unique..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="store-shipping">Flat Shipping Fee ($)</Label>
              <Input
                id="store-shipping"
                type="number"
                step="0.01"
                min="0"
                value={flatShippingFee}
                onChange={(e) => setFlatShippingFee(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Brand Media</CardTitle>
            <CardDescription>
              Upload your store logo and storefront header banner.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label>Store Logo</Label>
              <div className="flex items-center gap-4">
                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted">
                  {resolvedLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolvedLogo}
                      alt="Store logo"
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">None</span>
                  )}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent">
                  <ImagePlus className="size-4" />
                  Upload Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    disabled={isUploading}
                    onChange={(e) => handleUpload('logo', e)}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Store Banner</Label>
              <div className="overflow-hidden rounded-xl border border-border bg-muted">
                {resolvedBanner ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resolvedBanner}
                    alt="Store banner"
                    className="h-32 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">
                    No banner uploaded
                  </div>
                )}
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-accent">
                <ImagePlus className="size-4" />
                Upload Banner
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={isUploading}
                  onChange={(e) => handleUpload('banner', e)}
                />
              </label>
            </div>
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
