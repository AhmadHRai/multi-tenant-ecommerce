'use client';

import { useCallback, useMemo, useState, useTransition, type ReactElement } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';

import { AdminPaginationFooter } from '@/features/admin/components/admin-pagination-footer';
import { ModerationReasonDialog } from '@/features/admin/components/moderation-reason-dialog';
import {
  canDeleteUsers,
  canManageUsers,
  formatPlatformRoleLabel,
} from '@/features/admin/permissions';
import {
  platformRoleSchema,
  type AdminPlatformRole,
  type AdminUser,
  type AdminUserStatus,
  type PaginationMeta,
} from '@/features/admin/types';
import {
  createUserAction,
  deleteUserAction,
  resetUserPasswordAction,
  updateUserAction,
} from '@/features/admin/users.actions';
import { ResetPasswordDialog } from '@/features/admin/users/reset-password-dialog';
import {
  CreateUserDialog,
  EditUserDialog,
  PLATFORM_ROLES,
} from '@/features/admin/users/user-form-dialog';
import { createUsersColumns } from '@/features/admin/users/users-columns';
import type { PlatformRole } from '@/shared/auth/session';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { DataTable } from '@/shared/ui/data-table';
import { Input } from '@/shared/ui/input';
import { PageHeader } from '@/shared/ui/page-header';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';

interface AdminUsersViewProps {
  readonly users: readonly AdminUser[];
  readonly meta: PaginationMeta;
  readonly initialSearch: string;
  readonly initialStatus: 'all' | AdminUserStatus;
  readonly initialRole: 'all' | AdminPlatformRole;
  readonly role: PlatformRole;
  readonly currentUserId: string;
}

type StatusTab = 'all' | AdminUserStatus;
type RoleFilter = 'all' | AdminPlatformRole;

const USER_SUSPEND_PRESETS = [
  'Abusive reviews or spam activity',
  'Suspected payment or account fraud',
  'Policy violation after warning',
  'Compromised account security',
] as const;

function isStatusTab(v: string): v is StatusTab {
  return (
    v === 'all' || v === 'active' || v === 'suspended' || v === 'deleted'
  );
}

export function AdminUsersView({
  users,
  meta,
  initialSearch,
  initialStatus,
  initialRole,
  role,
  currentUserId,
}: AdminUsersViewProps): ReactElement {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const [prevInitialSearch, setPrevInitialSearch] = useState(initialSearch);
  if (prevInitialSearch !== initialSearch) {
    setPrevInitialSearch(initialSearch);
    setSearch(initialSearch);
  }
  const [isPending, startTransition] = useTransition();

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<AdminPlatformRole>('buyer');

  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<AdminPlatformRole>('buyer');

  const [passwordUser, setPasswordUser] = useState<AdminUser | null>(null);
  const [resetPassword, setResetPassword] = useState('');

  const [suspendTarget, setSuspendTarget] = useState<AdminUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);

  const canManage = canManageUsers(role);
  const canDelete = canDeleteUsers(role);

  const navigateWithQuery = useCallback(
    (
      nextPage: number,
      nextSearch: string,
      nextStatus: StatusTab = initialStatus,
      nextRole: RoleFilter = initialRole
    ) => {
      const params = new URLSearchParams();
      if (nextPage > 1) params.set('page', String(nextPage));
      if (nextSearch.trim()) params.set('search', nextSearch.trim());
      if (nextStatus !== 'all') params.set('status', nextStatus);
      if (nextRole !== 'all') params.set('platformRole', nextRole);
      const qs = params.toString();
      router.push(qs ? `/admin/users?${qs}` : '/admin/users');
    },
    [initialRole, initialStatus, router]
  );

  const handleSearchSubmit = (e: React.FormEvent): void => {
    e.preventDefault();
    navigateWithQuery(1, search, initialStatus, initialRole);
  };

  const openEdit = useCallback((u: AdminUser): void => {
    setEditUser(u);
    setEditName(u.name ?? '');
    setEditEmail(u.email);
    setEditRole(u.platformRole);
  }, []);

  const openResetPassword = useCallback((u: AdminUser): void => {
    setPasswordUser(u);
    setResetPassword('');
  }, []);

  const handleCreate = (e: React.FormEvent): void => {
    e.preventDefault();
    startTransition(async () => {
      const res = await createUserAction({
        name: newName,
        email: newEmail,
        password: newPassword,
        platformRole: newRole,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('User created');
      setCreateOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('buyer');
      router.refresh();
    });
  };

  const handleEdit = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!editUser) return;
    startTransition(async () => {
      const res = await updateUserAction(editUser.id, {
        name: editName.trim(),
        email: editEmail.trim(),
        platformRole: editRole,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('User updated');
      setEditUser(null);
      router.refresh();
    });
  };

  const handleActivate = useCallback(
    (u: AdminUser) => {
      startTransition(async () => {
        const res = await updateUserAction(u.id, { status: 'active' });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success('User activated');
        router.refresh();
      });
    },
    [router]
  );

  const handleSuspendConfirm = async (reason: string): Promise<boolean> => {
    if (!suspendTarget) return false;
    const id = suspendTarget.id;
    const res = await updateUserAction(id, {
      status: 'suspended',
      suspensionReason: reason || undefined,
    });
    if (!res.ok) {
      toast.error(res.error);
      return false;
    }
    toast.success('User suspended and active sessions revoked');
    setSuspendTarget(null);
    startTransition(() => {
      router.refresh();
    });
    return true;
  };

  const handleDeleteConfirm = (): void => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    startTransition(async () => {
      const res = await deleteUserAction(id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('User soft-deleted and anonymized');
      setDeleteTarget(null);
      router.refresh();
    });
  };

  const handleResetPassword = (e: React.FormEvent): void => {
    e.preventDefault();
    if (!passwordUser) return;
    startTransition(async () => {
      const res = await resetUserPasswordAction(passwordUser.id, resetPassword);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success('Password updated');
      setPasswordUser(null);
      setResetPassword('');
    });
  };

  const columns = useMemo(
    () =>
      createUsersColumns({
        canManage,
        canDelete,
        currentUserId,
        isPending,
        onEdit: openEdit,
        onResetPassword: openResetPassword,
        onSuspend: setSuspendTarget,
        onActivate: handleActivate,
        onDelete: setDeleteTarget,
      }),
    [
      canDelete,
      canManage,
      currentUserId,
      handleActivate,
      isPending,
      openEdit,
      openResetPassword,
    ]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Manage platform accounts, assign roles, suspend access, revoke sessions, and anonymize accounts."
        actions={
          canManage ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 size-4" />
              Create User
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={initialStatus}
          onValueChange={(v) => {
            if (isStatusTab(v)) {
              navigateWithQuery(1, search, v, initialRole);
            }
          }}
        >
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="suspended">Suspended</TabsTrigger>
            <TabsTrigger value="deleted">Deleted</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={initialRole}
            onValueChange={(v) => {
              const nextRole =
                v === 'all'
                  ? 'all'
                  : (platformRoleSchema.safeParse(v).data ?? 'all');
              navigateWithQuery(1, search, initialStatus, nextRole);
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="All Roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              {PLATFORM_ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {formatPlatformRoleLabel(r)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center gap-2"
          >
            <div className="relative w-64">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={users}
        emptyTitle="No users found"
        emptyDescription="No accounts match the current filters."
      />

      <AdminPaginationFooter
        meta={meta}
        entityLabel="users"
        onPageChange={(nextPage) =>
          navigateWithQuery(nextPage, search, initialStatus, initialRole)
        }
      />

      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        name={newName}
        onNameChange={setNewName}
        email={newEmail}
        onEmailChange={setNewEmail}
        password={newPassword}
        onPasswordChange={setNewPassword}
        platformRole={newRole}
        onPlatformRoleChange={setNewRole}
        isPending={isPending}
        onSubmit={handleCreate}
      />

      <EditUserDialog
        user={editUser}
        onClose={() => setEditUser(null)}
        name={editName}
        onNameChange={setEditName}
        email={editEmail}
        onEmailChange={setEditEmail}
        platformRole={editRole}
        onPlatformRoleChange={setEditRole}
        currentUserId={currentUserId}
        isPending={isPending}
        onSubmit={handleEdit}
      />

      <ResetPasswordDialog
        user={passwordUser}
        password={resetPassword}
        onPasswordChange={setResetPassword}
        onClose={() => {
          setPasswordUser(null);
          setResetPassword('');
        }}
        isPending={isPending}
        onSubmit={handleResetPassword}
      />

      <ModerationReasonDialog
        open={suspendTarget !== null}
        onOpenChange={(open) => {
          if (!open) setSuspendTarget(null);
        }}
        title="Suspend User Account"
        description={`Suspending "${suspendTarget?.email ?? ''}" immediately blocks API access, revokes refresh tokens, and stops push notifications.`}
        confirmLabel="Suspend User"
        presets={USER_SUSPEND_PRESETS}
        isPending={isPending}
        onConfirm={handleSuspendConfirm}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Soft-Delete & Anonymize User"
        description={`Anonymize "${deleteTarget?.email ?? ''}"? All personal details, active tokens, cart, wishlist, and vendor memberships are removed permanently while preserving historical orders and audit records.`}
        confirmLabel="Delete & Anonymize"
        variant="destructive"
        isPending={isPending}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
