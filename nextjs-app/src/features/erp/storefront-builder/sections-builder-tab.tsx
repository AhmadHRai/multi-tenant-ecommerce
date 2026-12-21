'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Eye,
  EyeOff,
  FileText,
  Flame,
  GripVertical,
  Image as ImageIcon,
  LayoutGrid,
  MessageSquareQuote,
  Pencil,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import type { CategoryNode, VendorProduct } from '@/features/erp/catalog/types';
import type {
  StoreSectionItem,
  StoreSectionType,
} from '@/features/erp/storefront-builder/types';
import {
  deleteSectionAction,
  reorderSectionsAction,
  updateSectionAction,
} from '@/features/erp/storefront-builder/actions';
import { SectionEditorSheet } from '@/features/erp/storefront-builder/section-editor-sheet';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';

const MAX_SECTIONS = 15;

const SECTION_CATALOG: readonly {
  readonly type: StoreSectionType;
  readonly label: string;
  readonly description: string;
  readonly icon: typeof Sparkles;
}[] = [
  {
    type: 'hero',
    label: 'Hero Banner',
    description: 'Full-width headline, CTA, and optional product strip.',
    icon: Sparkles,
  },
  {
    type: 'product_shelf',
    label: 'Product Shelf',
    description: 'Manually curated products in grid or carousel.',
    icon: ShoppingBag,
  },
  {
    type: 'hot_deals',
    label: 'Hot Deals',
    description: 'Highlighted deals with custom badge and urgency text.',
    icon: Flame,
  },
  {
    type: 'new_arrivals',
    label: 'New Arrivals',
    description: 'Auto-synced newest products or manual picks.',
    icon: Plus,
  },
  {
    type: 'banner',
    label: 'Promo Banner',
    description: 'Clickable promotional image in small, medium, or full size.',
    icon: ImageIcon,
  },
  {
    type: 'rich_text',
    label: 'Rich Text',
    description: 'Brand story or editorial copy in safe markdown.',
    icon: FileText,
  },
  {
    type: 'category_showcase',
    label: 'Category Showcase',
    description: 'Visual navigation cards for store categories.',
    icon: LayoutGrid,
  },
  {
    type: 'testimonials',
    label: 'Testimonials',
    description: 'Auto-pulled top verified customer reviews.',
    icon: MessageSquareQuote,
  },
];

interface SortableSectionCardProps {
  readonly section: StoreSectionItem;
  readonly isDeletingId: string | null;
  readonly isPending: boolean;
  readonly onToggleVisibility: (section: StoreSectionItem) => void;
  readonly onEdit: (section: StoreSectionItem) => void;
  readonly onRequestDelete: (id: string | null) => void;
  readonly onConfirmDelete: (id: string) => void;
}

function SortableSectionCard({
  section,
  isDeletingId,
  isPending,
  onToggleVisibility,
  onEdit,
  onRequestDelete,
  onConfirmDelete,
}: SortableSectionCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: section.id });

  const meta = SECTION_CATALOG.find((item) => item.type === section.type);
  const Icon = meta?.icon ?? Sparkles;

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
    >
      <Card className={section.isVisible ? '' : 'opacity-65'}>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              {...attributes}
              {...listeners}
              className="cursor-grab touch-none rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground active:cursor-grabbing"
              aria-label="Drag to reorder"
            >
              <GripVertical className="size-4" />
            </button>
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold text-foreground">
                  {section.title || '(no title)'}
                </p>
                <Badge variant="outline" className="text-[11px]">
                  {meta?.label ?? section.type}
                </Badge>
                {!section.isVisible ? (
                  <Badge variant="secondary" className="text-[11px]">
                    Hidden
                  </Badge>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">
                Order #{section.order + 1}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {isDeletingId === section.id ? (
              <div className="flex items-center gap-1.5 rounded-lg border border-destructive/40 bg-destructive/5 px-2.5 py-1 text-xs">
                <span className="text-destructive">Delete permanently?</span>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  className="h-6 px-2 text-xs"
                  disabled={isPending}
                  onClick={() => onConfirmDelete(section.id)}
                >
                  Confirm
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-xs"
                  onClick={() => onRequestDelete(null)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isPending}
                  onClick={() => onToggleVisibility(section)}
                  aria-label={section.isVisible ? 'Hide section' : 'Show section'}
                >
                  {section.isVisible ? (
                    <Eye className="size-4" />
                  ) : (
                    <EyeOff className="size-4 text-muted-foreground" />
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onEdit(section)}
                >
                  <Pencil className="size-3.5" />
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onRequestDelete(section.id)}
                  aria-label="Delete section"
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface SectionsBuilderTabProps {
  readonly vendorId: string;
  readonly initialSections: readonly StoreSectionItem[];
  readonly products: readonly VendorProduct[];
  readonly categories: readonly CategoryNode[];
}

export function SectionsBuilderTab({
  vendorId,
  initialSections,
  products,
  categories,
}: SectionsBuilderTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [sections, setSections] = useState<readonly StoreSectionItem[]>(
    [...initialSections].sort((a, b) => a.order - b.order)
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [editorState, setEditorState] = useState<{
    readonly open: boolean;
    readonly type: StoreSectionType;
    readonly existing: StoreSectionItem | null;
  }>({
    open: false,
    type: 'hero',
    existing: null,
  });
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const atLimit = sections.length >= MAX_SECTIONS;

  const handleDragEnd = (event: DragEndEvent): void => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = sections.findIndex((s) => s.id === String(active.id));
    const newIndex = sections.findIndex((s) => s.id === String(over.id));
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove([...sections], oldIndex, newIndex).map(
      (item, idx) => ({ ...item, order: idx })
    );
    setSections(reordered);

    startTransition(async () => {
      const result = await reorderSectionsAction({
        vendorId,
        sectionIds: reordered.map((s) => s.id),
      });
      if (!result.ok) {
        toast.error(result.error);
        setSections(initialSections);
        return;
      }
      toast.success('Section order saved.');
      router.refresh();
    });
  };

  const handleToggleVisibility = (section: StoreSectionItem): void => {
    startTransition(async () => {
      const result = await updateSectionAction({
        vendorId,
        sectionId: section.id,
        isVisible: !section.isVisible,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setSections((prev) =>
        prev.map((s) =>
          s.id === section.id ? { ...s, isVisible: !s.isVisible } : s
        )
      );
      toast.success(
        section.isVisible ? 'Section hidden.' : 'Section visible.'
      );
      router.refresh();
    });
  };

  const handleConfirmDelete = (sectionId: string): void => {
    startTransition(async () => {
      const result = await deleteSectionAction({ vendorId, sectionId });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setSections((prev) =>
        prev
          .filter((s) => s.id !== sectionId)
          .map((s, idx) => ({ ...s, order: idx }))
      );
      setDeletingId(null);
      toast.success('Section deleted.');
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-foreground">
            Storefront Sections ({sections.length}/{MAX_SECTIONS})
          </p>
          <p className="text-xs text-muted-foreground">
            Drag to reorder sections on your storefront home page.
          </p>
        </div>
        <Button
          type="button"
          disabled={atLimit}
          title={atLimit ? 'Maximum sections reached (15)' : undefined}
          onClick={() => setPickerOpen(true)}
        >
          <Plus className="size-4" />
          Add Section
        </Button>
      </div>

      {sections.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <p className="font-medium text-foreground">
            No custom sections configured yet
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Your storefront currently shows a fallback grid of your latest 12
            published products. Add sections to customize your home page.
          </p>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={sections.map((s) => s.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2.5">
              {sections.map((section) => (
                <SortableSectionCard
                  key={section.id}
                  section={section}
                  isDeletingId={deletingId}
                  isPending={isPending}
                  onToggleVisibility={handleToggleVisibility}
                  onEdit={(s) =>
                    setEditorState({ open: true, type: s.type, existing: s })
                  }
                  onRequestDelete={setDeletingId}
                  onConfirmDelete={handleConfirmDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* 8-Type Section Picker Dialog */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Storefront Section</DialogTitle>
            <DialogDescription>
              Choose one of the 8 section types to add to your home page.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            {SECTION_CATALOG.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => {
                    setPickerOpen(false);
                    setEditorState({
                      open: true,
                      type: item.type,
                      existing: null,
                    });
                  }}
                  className="flex items-start gap-3 rounded-xl border border-border bg-card p-3.5 text-left transition-colors hover:border-primary/50 hover:bg-accent/40"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      {item.label}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {editorState.open ? (
        <SectionEditorSheet
          key={editorState.existing?.id ?? `new-${editorState.type}`}
          open={editorState.open}
          onOpenChange={(open) =>
            setEditorState((prev) => ({ ...prev, open }))
          }
          vendorId={vendorId}
          sectionType={editorState.type}
          existingSection={editorState.existing}
          products={products}
          categories={categories}
          onSaved={() => router.refresh()}
        />
      ) : null}
    </div>
  );
}
