'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import {
  Check,
  Minus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import type {
  VendorMemberItem,
  VendorRoleItem,
} from '@/features/erp/team/types';
import {
  inviteVendorMemberAction,
  removeVendorMemberAction,
  updateVendorMemberAction,
} from '@/features/erp/team/actions';
import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { DataTable } from '@/shared/ui/data-table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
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
import { StatusBadge } from '@/shared/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { formatDate } from '@/shared/lib/format';

const CANONICAL_PERMISSIONS: readonly string[] = [
  'catalog:read',
  'catalog:write',
  'inventory:read',
  'inventory:write',
  'warehouses:write',
  'suppliers:write',
  'purchase_orders:write',
  'transfers:write',
  'orders:read',
  'orders:fulfill',
  'orders:refund',
  'returns:manage',
  'coupons:read',
  'coupons:write',
  'storefront:write',
  'analytics:read',
  'customers:read',
  'reviews:moderate',
  'team:read',
  'team:manage',
  'audit:read',
  'settings:write',
];

interface TeamViewProps {
  readonly vendorId: string;
  readonly members: readonly VendorMemberItem[];
  readonly roles: readonly VendorRoleItem[];
  readonly canManage: boolean;
}

export function TeamView({
  vendorId,
  members,
  roles,
  canManage,
}: TeamViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState(roles[1]?.id ?? roles[0]?.id ?? '');
  const [removeTarget, setRemoveTarget] = useState<VendorMemberItem | null>(
    null
  );

  const activeOwnerCount = useMemo(
    () =>
      members.filter(
        (m) => m.role.slug === 'owner' && m.status === 'active'
      ).length,
    [members]
  );

  const isLastActiveOwner = (member: VendorMemberItem): boolean =>
    member.role.slug === 'owner' &&
    member.status === 'active' &&
    activeOwnerCount <= 1;

  const handleInvite = (event: React.FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!email.trim() || !roleId) {
      toast.error('Email and role are required.');
      return;
    }
    startTransition(async () => {
      const result = await inviteVendorMemberAction({
        vendorId,
        email,
        roleId,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Added ${result.data.email} to team.`);
      setEmail('');
      setInviteOpen(false);
      router.refresh();
    });
  };

  const handleRoleChange = (
    member: VendorMemberItem,
    nextRoleId: string
  ): void => {
    if (isLastActiveOwner(member)) {
      toast.error('Cannot demote the last active store owner.');
      return;
    }
    startTransition(async () => {
      const result = await updateVendorMemberAction({
        vendorId,
        memberId: member.id,
        roleId: nextRoleId,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success('Member role updated.');
      router.refresh();
    });
  };

  const handleToggleSuspend = (member: VendorMemberItem): void => {
    const nextStatus = member.status === 'suspended' ? 'active' : 'suspended';
    if (nextStatus === 'suspended' && isLastActiveOwner(member)) {
      toast.error('Cannot suspend the last active store owner.');
      return;
    }
    startTransition(async () => {
      const result = await updateVendorMemberAction({
        vendorId,
        memberId: member.id,
        status: nextStatus,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        nextStatus === 'suspended' ? 'Member suspended.' : 'Member reactivated.'
      );
      router.refresh();
    });
  };

  const handleConfirmRemove = (): void => {
    if (!removeTarget) return;
    if (isLastActiveOwner(removeTarget)) {
      toast.error('Cannot remove the last active store owner.');
      setRemoveTarget(null);
      return;
    }
    const target = removeTarget;
    startTransition(async () => {
      const result = await removeVendorMemberAction({
        vendorId,
        memberId: target.id,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Removed ${target.user.email} from team.`);
      setRemoveTarget(null);
      router.refresh();
    });
  };

  const columns: ColumnDef<VendorMemberItem>[] = [
    {
      id: 'member',
      header: 'Member',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-foreground">
            {row.original.user.name || 'Team Member'}
          </p>
          <p className="text-xs text-muted-foreground">
            {row.original.user.email}
          </p>
        </div>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      cell: ({ row }) => {
        const member = row.original;
        if (!canManage || isLastActiveOwner(member)) {
          return (
            <span className="text-sm font-medium text-foreground">
              {member.role.name}
            </span>
          );
        }
        return (
          <Select
            value={member.roleId}
            disabled={isPending}
            onValueChange={(v) => handleRoleChange(member, v)}
          >
            <SelectTrigger className="h-8 w-44 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roles.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: 'createdAt',
      header: 'Joined',
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const member = row.original;
        const locked = isLastActiveOwner(member);
        if (!canManage) return null;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={isPending || locked}
              onClick={() => handleToggleSuspend(member)}
            >
              {member.status === 'suspended' ? 'Reactivate' : 'Suspend'}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              disabled={isPending || locked}
              onClick={() => setRemoveTarget(member)}
              aria-label={`Remove ${member.user.email}`}
            >
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team & RBAC Roles"
        description="Manage store staff memberships and inspect granular permissions across all 7 roles."
        actions={
          canManage ? (
            <Button onClick={() => setInviteOpen(true)}>
              <UserPlus className="size-4" />
              Invite Member
            </Button>
          ) : null
        }
      />

      <Tabs defaultValue="members" className="space-y-4">
        <TabsList>
          <TabsTrigger value="members" className="gap-1.5">
            <Users className="size-4" />
            Members ({members.length})
          </TabsTrigger>
          <TabsTrigger value="matrix" className="gap-1.5">
            <ShieldCheck className="size-4" />
            Permission Matrix ({roles.length} Roles)
          </TabsTrigger>
        </TabsList>

        <TabsContent value="members">
          <DataTable
            columns={columns}
            data={members}
            emptyTitle="No team members"
            emptyDescription="Invite staff members to collaborate on fulfillment, catalog, and analytics."
          />
        </TabsContent>

        <TabsContent value="matrix">
          <Card>
            <CardHeader>
              <CardTitle>Vendor Role Permission Matrix</CardTitle>
              <CardDescription>
                Live-enforced permissions checked on every API request by
                VendorPermissionGuard.
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-44">Permission</TableHead>
                    {roles.map((role) => (
                      <TableHead key={role.id} className="text-center">
                        <div className="text-xs font-semibold text-foreground">
                          {role.name}
                        </div>
                        <div className="font-mono text-[10px] font-normal text-muted-foreground">
                          {role.slug}
                        </div>
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {CANONICAL_PERMISSIONS.map((perm) => (
                    <TableRow key={perm}>
                      <TableCell className="font-mono text-xs text-foreground">
                        {perm}
                      </TableCell>
                      {roles.map((role) => {
                        const granted =
                          role.permissions.includes('*') ||
                          role.permissions.includes(perm);
                        return (
                          <TableCell key={role.id} className="text-center">
                            {granted ? (
                              <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary/15 text-primary">
                                <Check className="size-3.5" />
                              </span>
                            ) : (
                              <Minus className="mx-auto size-3.5 text-muted-foreground/40" />
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite Team Member</DialogTitle>
            <DialogDescription>
              Add an existing registered user to your store by email address.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="invite-email">User Email *</Label>
              <Input
                id="invite-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@example.com"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role *</Label>
              <Select value={roleId} onValueChange={setRoleId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setInviteOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                Add Member
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title="Remove team member?"
        description={`${removeTarget?.user.email ?? ''} will immediately lose access to this store's ERP dashboard.`}
        confirmLabel="Remove"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleConfirmRemove}
      />
    </div>
  );
}
