'use client';

import type { CategoryNode } from '@/features/erp/catalog/types';
import {
  asBool,
  asNumber,
  asString,
  asStringArray,
  type SectionConfigEditorProps,
} from '@/features/erp/storefront-builder/section-editors/shared';
import { Checkbox } from '@/shared/ui/checkbox';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';

export function RichTextSectionEditor({
  config,
  setField,
}: SectionConfigEditorProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label>Markdown Content (No HTML, max 2000 chars)</Label>
        <Textarea
          rows={6}
          maxLength={2000}
          value={asString(config.content)}
          onChange={(e) => setField('content', e.target.value)}
        />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1">
          <Label className="text-xs">Alignment</Label>
          <Select
            value={asString(config.alignment, 'left')}
            onValueChange={(v) => setField('alignment', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="left">Left</SelectItem>
              <SelectItem value="center">Center</SelectItem>
              <SelectItem value="right">Right</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Background</Label>
          <Select
            value={asString(config.background, 'muted')}
            onValueChange={(v) => setField('background', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="white">Surface</SelectItem>
              <SelectItem value="primary">Primary</SelectItem>
              <SelectItem value="secondary">Secondary</SelectItem>
              <SelectItem value="muted">Muted</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Width</Label>
          <Select
            value={asString(config.maxWidth, 'normal')}
            onValueChange={(v) => setField('maxWidth', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="narrow">Narrow</SelectItem>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="wide">Wide</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

interface CategoryShowcaseSectionEditorProps extends SectionConfigEditorProps {
  readonly categories: readonly CategoryNode[];
}

export function CategoryShowcaseSectionEditor({
  config,
  setField,
  categories,
}: CategoryShowcaseSectionEditorProps) {
  const selected = asStringArray(config.categoryIds);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Select Categories (2–8) — {selected.length}/8</Label>
        <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-border p-2">
          {categories.map((cat) => {
            const checked = selected.includes(cat.id);
            return (
              <label
                key={cat.id}
                className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-accent"
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(v) => {
                    if (v === true && selected.length < 8) {
                      setField('categoryIds', [...selected, cat.id]);
                    } else if (v === false) {
                      setField(
                        'categoryIds',
                        selected.filter((id) => id !== cat.id)
                      );
                    }
                  }}
                />
                <span>{cat.name}</span>
              </label>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Layout</Label>
          <Select
            value={asString(config.layout, 'grid-3')}
            onValueChange={(v) => setField('layout', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="grid-2">2 Columns</SelectItem>
              <SelectItem value="grid-3">3 Columns</SelectItem>
              <SelectItem value="grid-4">4 Columns</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Image Source</Label>
          <Select
            value={asString(config.imageSource, 'first_product')}
            onValueChange={(v) => setField('imageSource', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="first_product">First Product</SelectItem>
              <SelectItem value="none">Theme Color Block</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

export function TestimonialsSectionEditor({
  config,
  setField,
}: SectionConfigEditorProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Limit (1–6)</Label>
          <Input
            type="number"
            min={1}
            max={6}
            value={asNumber(config.limit, 3)}
            onChange={(e) =>
              setField(
                'limit',
                Math.min(6, Math.max(1, Number(e.target.value) || 3))
              )
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Min Rating</Label>
          <Select
            value={String(asNumber(config.minRating, 4))}
            onValueChange={(v) => setField('minRating', Number(v))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3">3+ Stars</SelectItem>
              <SelectItem value="4">4+ Stars</SelectItem>
              <SelectItem value="5">5 Stars</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Layout</Label>
          <Select
            value={asString(config.layout, 'grid-3')}
            onValueChange={(v) => setField('layout', v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="carousel">Carousel</SelectItem>
              <SelectItem value="grid-2">2 Columns</SelectItem>
              <SelectItem value="grid-3">3 Columns</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Show Customer Initial Avatar</Label>
          <Switch
            checked={asBool(config.showAvatar, true)}
            onCheckedChange={(v) => setField('showAvatar', v)}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label>Show Review Date</Label>
          <Switch
            checked={asBool(config.showDate, false)}
            onCheckedChange={(v) => setField('showDate', v)}
          />
        </div>
      </div>
    </div>
  );
}
