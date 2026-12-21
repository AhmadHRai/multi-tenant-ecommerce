'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  ChevronRight,
  FolderPlus,
  FolderTree,
  Pencil,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';

import {
  createAttributeAction,
  createCategoryAction,
  deleteAttributeAction,
  deleteCategoryAction,
  updateCategoryAction,
} from '@/features/admin/categories.actions';
import type { AdminAttribute, AdminCategoryNode } from '@/features/admin/types';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { EmptyState } from '@/shared/ui/empty-state';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { PageHeader } from '@/shared/ui/page-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

interface AdminCategoriesViewProps {
  readonly categories: readonly AdminCategoryNode[];
  readonly attributes: readonly AdminAttribute[];
}

interface FlatCategory {
  readonly id: string;
  readonly name: string;
  readonly depth: number;
}

function flattenCategories(
  nodes: readonly AdminCategoryNode[],
  depth = 0
): FlatCategory[] {
  const result: FlatCategory[] = [];
  for (const node of nodes) {
    result.push({ id: node.id, name: node.name, depth });
    if (node.children.length > 0) {
      result.push(...flattenCategories(node.children, depth + 1));
    }
  }
  return result;
}

function collectSubtreeIds(node: AdminCategoryNode): Set<string> {
  const ids = new Set<string>([node.id]);
  for (const child of node.children) {
    for (const id of collectSubtreeIds(child)) {
      ids.add(id);
    }
  }
  return ids;
}

export function AdminCategoriesView({
  categories,
  attributes,
}: AdminCategoriesViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );

  // Category dialog state
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<AdminCategoryNode | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catParentId, setCatParentId] = useState<string>('__root__');

  // Delete category confirm
  const [deleteCatTarget, setDeleteCatTarget] =
    useState<AdminCategoryNode | null>(null);

  // Attribute state
  const [attrName, setAttrName] = useState('');
  const [deleteAttrTarget, setDeleteAttrTarget] =
    useState<AdminAttribute | null>(null);

  const flatCats = useMemo(() => flattenCategories(categories), [categories]);
  const excludedParentIds = useMemo(
    () => (editingCat ? collectSubtreeIds(editingCat) : new Set<string>()),
    [editingCat]
  );

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openCreateCategory = (parentId?: string) => {
    setEditingCat(null);
    setCatName('');
    setCatSlug('');
    setCatParentId(parentId ?? '__root__');
    setCatDialogOpen(true);
  };

  const openEditCategory = (node: AdminCategoryNode) => {
    setEditingCat(node);
    setCatName(node.name);
    setCatSlug(node.slug);
    setCatParentId(node.parentId ?? '__root__');
    setCatDialogOpen(true);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const isRoot = catParentId === '__root__';
    startTransition(async () => {
      const res = editingCat
        ? await updateCategoryAction(editingCat.id, {
            name: catName,
            slug: catSlug || undefined,
            parentId: isRoot ? null : catParentId,
          })
        : await createCategoryAction({
            name: catName,
            slug: catSlug || undefined,
            parentId: isRoot ? undefined : catParentId,
          });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(editingCat ? 'Category updated' : 'Category created');
      setCatDialogOpen(false);
      router.refresh();
    });
  };

  const handleDeleteCategory = () => {
    if (!deleteCatTarget) return;
    const id = deleteCatTarget.id;
    startTransition(async () => {
      const res = await deleteCategoryAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Category deleted');
      setDeleteCatTarget(null);
      router.refresh();
    });
  };

  const handleCreateAttribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!attrName.trim()) return;
    startTransition(async () => {
      const res = await createAttributeAction(attrName);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Attribute definition added');
      setAttrName('');
      router.refresh();
    });
  };

  const handleDeleteAttribute = () => {
    if (!deleteAttrTarget) return;
    const id = deleteAttrTarget.id;
    startTransition(async () => {
      const res = await deleteAttributeAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Attribute definition deleted');
      setDeleteAttrTarget(null);
      router.refresh();
    });
  };

  const renderNode = (node: AdminCategoryNode, depth = 0) => {
    const hasChildren = node.children.length > 0;
    const isCollapsed = collapsedIds.has(node.id);

    return (
      <div key={node.id}>
        <div
          className="flex items-center justify-between gap-2 rounded-md border border-transparent px-2 py-2 hover:border-border hover:bg-muted/40"
          style={{ paddingLeft: `${depth * 20 + 8}px` }}
        >
          <div className="flex min-w-0 items-center gap-2">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => toggleCollapse(node.id)}
                className="flex size-5 items-center justify-center rounded hover:bg-accent"
                aria-label={isCollapsed ? 'Expand category' : 'Collapse category'}
              >
                {isCollapsed ? (
                  <ChevronRight className="size-3.5" />
                ) : (
                  <ChevronDown className="size-3.5" />
                )}
              </button>
            ) : (
              <span className="size-5 shrink-0" />
            )}
            <span className="truncate font-medium text-foreground">
              {node.name}
            </span>
            <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
              /{node.slug}
            </span>
            {hasChildren ? (
              <Badge variant="secondary" className="text-[10px]">
                {node.children.length}
              </Badge>
            ) : null}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => openCreateCategory(node.id)}
              title="Add Sub-Category"
              aria-label={`Add sub-category under ${node.name}`}
            >
              <FolderPlus className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={isPending}
              onClick={() => openEditCategory(node)}
              title="Edit Category"
              aria-label={`Edit ${node.name}`}
            >
              <Pencil className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-destructive hover:text-destructive"
              disabled={isPending}
              onClick={() => setDeleteCatTarget(node)}
              title="Delete Category"
              aria-label={`Delete ${node.name}`}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        </div>

        {hasChildren && !isCollapsed
          ? node.children.map((child) => renderNode(child, depth + 1))
          : null}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories & Attributes"
        description="Manage the global nested category taxonomy and variant attribute definitions."
        actions={
          <Button onClick={() => openCreateCategory()}>
            <Plus className="mr-1.5 size-4" />
            New Root Category
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Nested Category Tree */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Category Tree</CardTitle>
          </CardHeader>
          <CardContent>
            {categories.length === 0 ? (
              <EmptyState
                icon={<FolderTree className="size-8" />}
                title="No categories yet"
                description="Create your first root category to organize marketplace products."
              />
            ) : (
              <div className="divide-y divide-border/50">
                {categories.map((cat) => renderNode(cat, 0))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Attribute Definitions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Attribute Definitions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleCreateAttribute} className="flex gap-2">
              <Input
                value={attrName}
                onChange={(e) => setAttrName(e.target.value)}
                placeholder="e.g. Color, Size, Material"
                required
              />
              <Button type="submit" disabled={isPending}>
                Add
              </Button>
            </form>

            {attributes.length === 0 ? (
              <EmptyState
                icon={<Tag className="size-8" />}
                title="No attributes"
                description="Add reusable variant attributes like Color or Size."
              />
            ) : (
              <ul className="space-y-1.5">
                {attributes.map((attr) => (
                  <li
                    key={attr.id}
                    className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2 text-sm"
                  >
                    <span className="font-medium">{attr.name}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="size-7 p-0 text-destructive hover:text-destructive"
                      disabled={isPending}
                      onClick={() => setDeleteAttrTarget(attr)}
                      aria-label={`Delete ${attr.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create/Edit Category Dialog */}
      <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCat ? 'Edit Category' : 'Create Category'}
            </DialogTitle>
            <DialogDescription>
              Configure the category name, optional slug, and parent placement.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Wireless Audio"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-slug">Slug (optional)</Label>
              <Input
                id="cat-slug"
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value.toLowerCase())}
                placeholder="wireless-audio"
                pattern="^[a-z0-9-]*$"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-parent">Parent Category</Label>
              <Select value={catParentId} onValueChange={setCatParentId}>
                <SelectTrigger id="cat-parent">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__root__">None (Root Category)</SelectItem>
                  {flatCats
                    .filter((c) => !excludedParentIds.has(c.id))
                    .map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {'— '.repeat(c.depth)}
                        {c.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCatDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {editingCat ? 'Save Changes' : 'Create Category'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteCatTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteCatTarget(null);
        }}
        title="Delete Category"
        description={`Delete "${deleteCatTarget?.name ?? ''}"? Categories with active products or children cannot be removed.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDeleteCategory}
        isPending={isPending}
      />

      <ConfirmDialog
        open={deleteAttrTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteAttrTarget(null);
        }}
        title="Delete Attribute Definition"
        description={`Remove attribute "${deleteAttrTarget?.name ?? ''}"?`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDeleteAttribute}
        isPending={isPending}
      />
    </div>
  );
}
