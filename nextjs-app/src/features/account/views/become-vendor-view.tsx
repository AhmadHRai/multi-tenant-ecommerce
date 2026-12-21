'use client';

import { useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  Loader2,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';

import { applyVendorAction } from '@/features/account/actions';
import {
  slugifyStoreName,
  validateVendorSlug,
} from '@/features/account/slug-validation';
import type { MyVendorMembership } from '@/features/account/types';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { PageHeader } from '@/shared/ui/page-header';
import { StatusBadge } from '@/shared/ui/status-badge';
import { Textarea } from '@/shared/ui/textarea';

export interface BecomeVendorViewProps {
  readonly initialVendors: readonly MyVendorMembership[];
}

export function BecomeVendorView({ initialVendors }: BecomeVendorViewProps) {
  const router = useRouter();
  const [prevInitialVendors, setPrevInitialVendors] =
    useState<readonly MyVendorMembership[]>(initialVendors);
  const [vendors, setVendors] =
    useState<readonly MyVendorMembership[]>(initialVendors);

  if (initialVendors !== prevInitialVendors) {
    setPrevInitialVendors(initialVendors);
    setVendors(initialVendors);
  }
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [isSubmitting, startSubmit] = useTransition();

  const existingVendor =
    vendors.find((v) => v.status !== 'deleted') ?? null;

  const slugValidation =
    slug.trim().length > 0 ? validateVendorSlug(slug) : null;

  function handleNameChange(value: string) {
    setName(value);
    if (!slugTouched) {
      setSlug(slugifyStoreName(value));
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = name.trim();
    const trimmedSlug = slug.trim().toLowerCase();

    if (trimmedName.length < 2) {
      toast.error('Store name must be at least 2 characters.');
      return;
    }

    const check = validateVendorSlug(trimmedSlug);
    if (!check.valid) {
      toast.error(check.error ?? 'Invalid store slug.');
      return;
    }

    startSubmit(async () => {
      const result = await applyVendorAction({
        name: trimmedName,
        slug: trimmedSlug,
        description: description.trim() || undefined,
      });

      if (!result.ok) {
        toast.error(result.error);
        return;
      }

      setVendors((prev) => [result.data, ...prev]);
      toast.success('Vendor application submitted!');
      router.refresh();
    });
  }

  if (existingVendor) {
    const status = existingVendor.status.toLowerCase();
    const isActive = status === 'active';
    const isSuspended = status === 'suspended';

    return (
      <div className="space-y-6">
        <PageHeader
          title="Vendor Account Status"
          description="Your merchant application and storefront status on MTEcom."
        />

        <Card className="rounded-2xl border-border bg-card">
          <CardHeader className="border-b border-border/60 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2.5 text-lg">
                <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Store className="size-5" />
                </span>
                <span>{existingVendor.name}</span>
              </CardTitle>
              <StatusBadge status={existingVendor.status} />
            </div>
          </CardHeader>

          <CardContent className="space-y-5 pt-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Store Slug
                </p>
                <p className="font-mono text-sm font-medium text-foreground">
                  {existingVendor.slug}
                </p>
              </div>
              {existingVendor.role ? (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Your Role
                  </p>
                  <p className="text-sm font-medium capitalize text-foreground">
                    {existingVendor.role.replace(/_/g, ' ')}
                  </p>
                </div>
              ) : null}
            </div>

            {existingVendor.description ? (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">
                  Store Description
                </p>
                <p className="text-sm text-muted-foreground">
                  {existingVendor.description}
                </p>
              </div>
            ) : null}

            {isActive ? (
              <div className="flex flex-col gap-3 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Your store is live!
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Manage products, inventory, orders, and storefront theming
                      in your Merchant ERP Dashboard.
                    </p>
                  </div>
                </div>
                <Button asChild className="shrink-0 gap-2">
                  <Link href="/dashboard">
                    <LayoutDashboard className="size-4" />
                    <span>Open Vendor Dashboard</span>
                  </Link>
                </Button>
              </div>
            ) : isSuspended ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-4">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div>
                  <p className="text-sm font-semibold text-destructive">
                    Storefront Suspended
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {existingVendor.suspensionReason
                      ? `Reason: ${existingVendor.suspensionReason}`
                      : 'Your vendor account is currently suspended. Contact platform support for more information.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-4">
                <Clock className="mt-0.5 size-5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Application Under Review
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Our team is reviewing your merchant application. Once
                    approved, you will be notified and gain full access to the
                    Vendor Dashboard.
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Become a Vendor"
        description="Launch your own branded storefront on MTEcom with built-in inventory, fulfillment, and analytics."
      />

      <Card className="rounded-2xl border-border bg-card">
        <CardHeader className="border-b border-border/60 pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Store className="size-4 text-primary" />
            Storefront Application
          </CardTitle>
        </CardHeader>

        <CardContent className="pt-5">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="vendor-name">Store Name</Label>
              <Input
                id="vendor-name"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Acme Studio"
                required
                minLength={2}
                maxLength={80}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vendor-slug">Storefront Subdomain Slug</Label>
              <Input
                id="vendor-slug"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase());
                }}
                placeholder="acme-studio"
                required
                minLength={3}
                maxLength={48}
                className="font-mono"
              />
              {slugValidation && !slugValidation.valid ? (
                <p className="text-xs text-destructive">
                  {slugValidation.error}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Lowercase letters, numbers, and hyphens only (3–48 characters).
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vendor-description">
                Store Description (optional)
              </Label>
              <Textarea
                id="vendor-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell buyers what you sell and what makes your brand unique..."
                rows={4}
                maxLength={500}
              />
            </div>

            <Button
              type="submit"
              disabled={
                isSubmitting ||
                (slugValidation !== null && !slugValidation.valid)
              }
              className="gap-2"
            >
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Store className="size-4" />
              )}
              <span>Submit Vendor Application</span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
