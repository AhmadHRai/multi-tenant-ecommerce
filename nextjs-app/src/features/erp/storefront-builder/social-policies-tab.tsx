'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';

import type {
  VendorSocialLinks,
  VendorStorefrontProfile,
} from '@/features/erp/storefront-builder/types';
import {
  updatePoliciesAction,
  updateSocialLinksAction,
} from '@/features/erp/storefront-builder/actions';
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
import { Textarea } from '@/shared/ui/textarea';

interface SocialPoliciesTabProps {
  readonly vendorId: string;
  readonly profile: VendorStorefrontProfile;
}

const SOCIAL_PREFIXES: Readonly<Record<keyof VendorSocialLinks, readonly string[]>> = {
  instagram: ['https://instagram.com/', 'https://www.instagram.com/'],
  twitter: [
    'https://twitter.com/',
    'https://x.com/',
    'https://www.twitter.com/',
    'https://www.x.com/',
  ],
  facebook: ['https://facebook.com/', 'https://www.facebook.com/'],
  tiktok: ['https://tiktok.com/@', 'https://www.tiktok.com/@'],
  youtube: ['https://youtube.com/', 'https://www.youtube.com/'],
};

const SOCIAL_FIELDS = [
  ['instagram', 'Instagram', 'https://instagram.com/yourstore'],
  ['twitter', 'Twitter / X', 'https://x.com/yourstore'],
  ['facebook', 'Facebook', 'https://facebook.com/yourstore'],
  ['tiktok', 'TikTok', 'https://tiktok.com/@yourstore'],
  ['youtube', 'YouTube', 'https://youtube.com/@yourstore'],
] as const;

function validateSocialUrl(
  platform: keyof VendorSocialLinks,
  value: string
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const prefixes = SOCIAL_PREFIXES[platform];
  const valid = prefixes.some((p) => trimmed.startsWith(p));
  return valid ? null : `Must start with ${prefixes[0]}`;
}

export function SocialPoliciesTab({
  vendorId,
  profile,
}: SocialPoliciesTabProps) {
  const router = useRouter();
  const [isSavingSocial, startSocialTransition] = useTransition();
  const [isSavingPolicies, startPoliciesTransition] = useTransition();

  const [social, setSocial] = useState<VendorSocialLinks>({
    instagram: profile.socialLinks?.instagram ?? '',
    twitter: profile.socialLinks?.twitter ?? '',
    facebook: profile.socialLinks?.facebook ?? '',
    tiktok: profile.socialLinks?.tiktok ?? '',
    youtube: profile.socialLinks?.youtube ?? '',
  });
  const [socialErrors, setSocialErrors] = useState<
    Partial<Record<keyof VendorSocialLinks, string>>
  >({});

  const [returnPolicy, setReturnPolicy] = useState(profile.returnPolicy ?? '');
  const [shippingPolicy, setShippingPolicy] = useState(
    profile.shippingPolicy ?? ''
  );

  const handleSaveSocial = (): void => {
    const errors: Partial<Record<keyof VendorSocialLinks, string>> = {};
    (Object.keys(SOCIAL_PREFIXES) as (keyof VendorSocialLinks)[]).forEach(
      (key) => {
        const errMsg = validateSocialUrl(key, social[key] ?? '');
        if (errMsg) errors[key] = errMsg;
      }
    );
    setSocialErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error('Please fix invalid social link URLs.');
      return;
    }

    startSocialTransition(async () => {
      const result = await updateSocialLinksAction({
        vendorId,
        socialLinks: social,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Social links saved.');
      router.refresh();
    });
  };

  const handleSavePolicies = (): void => {
    startPoliciesTransition(async () => {
      const result = await updatePoliciesAction({
        vendorId,
        returnPolicy,
        shippingPolicy,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Store policies saved.');
      router.refresh();
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <Card>
        <CardHeader>
          <CardTitle>Social Links</CardTitle>
          <CardDescription>
            Domain-validated links rendered in your storefront footer.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {SOCIAL_FIELDS.map(([key, label, placeholder]) => (
            <div key={key} className="space-y-1">
              <Label htmlFor={`social-${key}`}>{label}</Label>
              <Input
                id={`social-${key}`}
                value={social[key] ?? ''}
                onChange={(e) =>
                  setSocial((prev) => ({ ...prev, [key]: e.target.value }))
                }
                onBlur={() => {
                  const errMsg = validateSocialUrl(key, social[key] ?? '');
                  setSocialErrors((prev) => ({
                    ...prev,
                    [key]: errMsg ?? undefined,
                  }));
                }}
                placeholder={placeholder}
              />
              {socialErrors[key] ? (
                <p className="text-xs text-destructive">{socialErrors[key]}</p>
              ) : null}
            </div>
          ))}
          <div className="flex justify-end pt-2">
            <Button
              type="button"
              size="sm"
              disabled={isSavingSocial}
              onClick={handleSaveSocial}
            >
              {isSavingSocial ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              Save Social Links
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Return &amp; Shipping Policies</CardTitle>
          <CardDescription>
            Displayed on your store&apos;s `/policies` page (max 3000 chars
            each).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="return-policy">
              Return Policy ({returnPolicy.length}/3000)
            </Label>
            <Textarea
              id="return-policy"
              rows={5}
              maxLength={3000}
              value={returnPolicy}
              onChange={(e) => setReturnPolicy(e.target.value)}
              placeholder="30-day returns on unworn items with original packaging..."
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shipping-policy">
              Shipping Policy ({shippingPolicy.length}/3000)
            </Label>
            <Textarea
              id="shipping-policy"
              rows={5}
              maxLength={3000}
              value={shippingPolicy}
              onChange={(e) => setShippingPolicy(e.target.value)}
              placeholder="Orders ship within 1–2 business days via tracked courier..."
            />
          </div>
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              disabled={isSavingPolicies}
              onClick={handleSavePolicies}
            >
              {isSavingPolicies ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Save className="size-3.5" />
              )}
              Save Policies
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
