'use client';

import { useSyncExternalStore } from 'react';
import { Moon, PanelLeftClose, PanelLeftOpen, Rows3, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';

import {
  useErpPreferences,
  type TableDensity,
} from '@/features/erp/layout/erp-preferences-context';
import { Button } from '@/shared/ui/button';
import { Label } from '@/shared/ui/label';
import { Separator } from '@/shared/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/shared/ui/sheet';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/lib/utils';
import { allThemeValues, DEFAULT_THEME } from '@/theme/themes-config';

export function ErpSettingsDrawer({
  open,
  onOpenChange,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const { theme, setTheme } = useTheme();
  const { density, setDensity, sidebarCollapsed, setSidebarCollapsed } =
    useErpPreferences();

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const currentTheme = theme ?? DEFAULT_THEME;
  const isDark = mounted && currentTheme.endsWith('-dark');
  const isLight = mounted && !isDark;

  const setColorMode = (mode: 'light' | 'dark'): void => {
    const base = currentTheme.replace(/-(light|dark)$/, '');
    const candidate = `${base}-${mode}`;
    setTheme(
      allThemeValues.includes(candidate) ? candidate : `default-${mode}`
    );
  };

  const densityOptions: readonly {
    readonly value: TableDensity;
    readonly label: string;
    readonly desc: string;
  }[] = [
    {
      value: 'comfortable',
      label: 'Comfortable',
      desc: 'Spacious row padding for relaxed scanning',
    },
    {
      value: 'compact',
      label: 'Compact',
      desc: 'High-density rows for large ERP tables',
    },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-80 sm:max-w-sm">
        <SheetHeader>
          <SheetTitle>Workspace Settings</SheetTitle>
          <SheetDescription>
            Customize your Merchant ERP appearance and table density.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6 px-4">
          <div className="space-y-3">
            <Label className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              Appearance
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={isLight ? 'default' : 'outline'}
                className="justify-start gap-2"
                onClick={() => setColorMode('light')}
              >
                <Sun className="size-4" />
                Light
              </Button>
              <Button
                type="button"
                variant={isDark ? 'default' : 'outline'}
                className="justify-start gap-2"
                onClick={() => setColorMode('dark')}
              >
                <Moon className="size-4" />
                Dark
              </Button>
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Rows3 className="size-4 text-muted-foreground" />
              <Label className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Table Density
              </Label>
            </div>
            <div className="space-y-2">
              {densityOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setDensity(option.value)}
                  className={cn(
                    'flex w-full flex-col rounded-lg border p-3 text-left transition-colors',
                    density === option.value
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:bg-muted/50'
                  )}
                >
                  <span className="text-sm font-medium text-foreground">
                    {option.label}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {option.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <Separator />

          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <Label
                htmlFor="erp-sidebar-collapsed"
                className="flex items-center gap-2 text-sm font-medium"
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="size-4 text-muted-foreground" />
                ) : (
                  <PanelLeftClose className="size-4 text-muted-foreground" />
                )}
                Collapsed Sidebar
              </Label>
              <p className="text-xs text-muted-foreground">
                Keep navigation rail compact on desktop
              </p>
            </div>
            <Switch
              id="erp-sidebar-collapsed"
              checked={sidebarCollapsed}
              onCheckedChange={setSidebarCollapsed}
            />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
