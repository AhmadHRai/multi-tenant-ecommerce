'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Loader2,
  Moon,
  Save,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';

import { themes, type ThemeGroup } from '@/theme/themes-config';
import type { VendorStorefrontProfile } from '@/features/erp/storefront-builder/types';
import { updateVendorThemeAction } from '@/features/erp/storefront-builder/actions';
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
import { cn } from '@/shared/lib/utils';

interface ThemeBrandingTabProps {
  readonly vendorId: string;
  readonly profile: VendorStorefrontProfile;
}

const GROUPS: readonly ('All' | ThemeGroup)[] = [
  'All',
  'Minimal & Clean',
  'Colorful',
  'Branded',
  'Creative',
  'Dark & Deep',
];

export function ThemeBrandingTab({
  vendorId,
  profile,
}: ThemeBrandingTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedTheme, setSelectedTheme] = useState(
    profile.theme?.themeName ?? 'default'
  );
  const [selectedMode, setSelectedMode] = useState<'light' | 'dark'>(
    profile.theme?.mode === 'dark' ? 'dark' : 'light'
  );
  const [groupFilter, setGroupFilter] = useState<'All' | ThemeGroup>('All');
  const [themeSearch, setThemeSearch] = useState('');

  const [announcementEnabled, setAnnouncementEnabled] = useState(
    profile.theme?.announcementBar?.enabled ?? false
  );
  const [announcementText, setAnnouncementText] = useState(
    profile.theme?.announcementBar?.text ?? ''
  );
  const [announcementBg, setAnnouncementBg] = useState(
    profile.theme?.announcementBar?.backgroundColor ?? '#111827'
  );
  const [announcementColor, setAnnouncementColor] = useState(
    profile.theme?.announcementBar?.textColor ?? '#ffffff'
  );

  const filteredThemes = useMemo(() => {
    const q = themeSearch.trim().toLowerCase();
    return themes.filter((t) => {
      if (groupFilter !== 'All' && t.group !== groupFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.name.includes(q)) {
        return false;
      }
      return true;
    });
  }, [groupFilter, themeSearch]);

  const handleSaveTheme = (): void => {
    startTransition(async () => {
      const result = await updateVendorThemeAction({
        vendorId,
        themeName: selectedTheme,
        mode: selectedMode,
        announcementBar: {
          enabled: announcementEnabled,
          text: announcementText.trim(),
          backgroundColor: announcementBg,
          textColor: announcementColor,
        },
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Theme & announcement bar saved.');
      router.refresh();
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left: Scrollable Theme Presets Picker */}
      <Card className="lg:col-span-5">
        <CardHeader className="space-y-3 pb-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Theme Presets ({filteredThemes.length})</CardTitle>
              <CardDescription>
                Select any of the {themes.length} presets to preview live.
              </CardDescription>
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={themeSearch}
              onChange={(e) => setThemeSearch(e.target.value)}
              placeholder="Filter themes..."
              className="h-9 pl-8"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {GROUPS.map((group) => (
              <Button
                key={group}
                type="button"
                size="sm"
                variant={groupFilter === group ? 'default' : 'outline'}
                className="h-7 px-2.5 text-xs"
                onClick={() => setGroupFilter(group)}
              >
                {group}
              </Button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          {filteredThemes.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No themes match &ldquo;{themeSearch}&rdquo;. Try clearing the
              filter.
            </div>
          ) : (
            <div className="grid max-h-[540px] grid-cols-2 gap-2.5 overflow-y-auto pr-1">
              {filteredThemes.map((theme) => {
                const isSelected = selectedTheme === theme.name;
                const palette =
                  selectedMode === 'dark' ? theme.dark : theme.light;
                return (
                  <button
                    key={theme.name}
                    type="button"
                    onClick={() => setSelectedTheme(theme.name)}
                    className={cn(
                      'group relative flex flex-col gap-2 rounded-lg border p-2.5 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      isSelected
                        ? 'border-primary bg-primary/5 ring-2 ring-primary/20'
                        : 'border-border bg-card'
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-semibold text-foreground">
                        {theme.title}
                      </span>
                      {isSelected ? (
                        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-2.5" />
                        </span>
                      ) : null}
                    </div>
                    <div className="grid h-5 w-full grid-cols-4 overflow-hidden rounded border border-border">
                      <div
                        className="h-full w-full"
                        style={{ backgroundColor: palette.background }}
                        title="Background"
                      />
                      <div
                        className="h-full w-full"
                        style={{ backgroundColor: palette.primary }}
                        title="Primary"
                      />
                      <div
                        className="h-full w-full"
                        style={{ backgroundColor: palette.accent }}
                        title="Accent"
                      />
                      <div
                        className="h-full w-full"
                        style={{ backgroundColor: palette.muted }}
                        title="Muted"
                      />
                    </div>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {theme.group}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Right: Sticky Live Preview + Announcement Bar */}
      <div className="space-y-4 lg:sticky lg:top-6 lg:col-span-7">
        <Card>
          <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="size-4 shrink-0 text-primary" />
                <span className="truncate">
                  Live Preview ({selectedTheme} · {selectedMode})
                </span>
              </CardTitle>
              <CardDescription>
                Scoped to your storefront — your ERP dashboard stays unchanged.
              </CardDescription>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant={selectedMode === 'light' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedMode('light')}
              >
                <Sun className="size-3.5" />
                Light
              </Button>
              <Button
                type="button"
                variant={selectedMode === 'dark' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedMode('dark')}
              >
                <Moon className="size-3.5" />
                Dark
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isPending}
                onClick={handleSaveTheme}
              >
                {isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )}
                Save Theme &amp; Bar
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div
              data-theme={`${selectedTheme}-${selectedMode}`}
              className="overflow-hidden rounded-xl border border-border bg-background text-foreground"
            >
              {announcementEnabled && announcementText.trim() ? (
                <div
                  className="px-4 py-2 text-center text-xs font-medium"
                  style={{
                    backgroundColor: announcementBg,
                    color: announcementColor,
                  }}
                >
                  {announcementText}
                </div>
              ) : null}
              <div className="grid gap-4 p-5 sm:grid-cols-3">
                <div className="space-y-3 sm:col-span-2">
                  <div className="flex items-center gap-2">
                    <Badge>Featured Store</Badge>
                    <Badge variant="secondary">New Season</Badge>
                  </div>
                  <h3 className="text-lg font-bold tracking-tight">
                    {profile.name}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {profile.description ||
                      'Curated products styled with your chosen storefront theme.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button type="button" size="sm">
                      Shop Collection
                    </Button>
                    <Button type="button" size="sm" variant="outline">
                      View Policies
                    </Button>
                    <Input
                      readOnly
                      value="Search store..."
                      className="h-8 w-40 text-xs"
                    />
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-card p-3.5 text-card-foreground">
                  <div className="mb-2.5 h-16 rounded-lg bg-muted" />
                  <p className="text-sm font-semibold">Sample Product</p>
                  <p className="text-xs text-muted-foreground">
                    In Stock · Free Shipping
                  </p>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-primary">
                      $89.00
                    </span>
                    <Button type="button" size="sm" variant="secondary">
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Announcement Bar (inline beneath live preview) */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Announcement Bar</CardTitle>
              <CardDescription>
                Shown above your storefront header (max 120 chars).
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Label
                htmlFor="announcement-enabled"
                className="text-xs text-muted-foreground"
              >
                {announcementEnabled ? 'Enabled' : 'Disabled'}
              </Label>
              <Switch
                id="announcement-enabled"
                checked={announcementEnabled}
                onCheckedChange={setAnnouncementEnabled}
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-8">
                <Label htmlFor="announcement-text">
                  Message ({announcementText.length}/120)
                </Label>
                <Input
                  id="announcement-text"
                  maxLength={120}
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  placeholder="Free shipping on orders over $75!"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:col-span-4">
                <div className="space-y-1.5">
                  <Label htmlFor="announcement-bg">Bg</Label>
                  <Input
                    id="announcement-bg"
                    type="color"
                    value={announcementBg}
                    onChange={(e) => setAnnouncementBg(e.target.value)}
                    className="h-9 cursor-pointer p-1"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="announcement-color">Text</Label>
                  <Input
                    id="announcement-color"
                    type="color"
                    value={announcementColor}
                    onChange={(e) => setAnnouncementColor(e.target.value)}
                    className="h-9 cursor-pointer p-1"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
