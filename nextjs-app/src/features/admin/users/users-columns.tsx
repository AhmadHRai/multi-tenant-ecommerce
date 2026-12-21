'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { KeyRound, Pencil, Trash2, UserCheck, UserX } from 'lucide-react';

import { formatPlatformRoleLabel } from '@/features/admin/permissions';
import type { AdminUser } from '@/features/admin/types';
import { formatDate } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { StatusBadge } from '@/shared/ui/status-badge';

export interface UsersColumnsOptions {
  readonly canManage: boolean;
  readonly canDelete: boolean;
  readonly currentUserId: string;
  readonly isPending: boolean;
  readonly onEdit: (user: AdminUser) => void;
  readonly onResetPassword: (user: AdminUser) => void;
  readonly onSuspend: (user: AdminUser) => void;
  readonly onActivate: (user: AdminUser) => void;
  readonly onDelete: (user: AdminUser) => void;
}

export function createUsersColumns({
  canManage,
  canDelete,
  currentUserId,
  isPending,
  onEdit,
  onResetPassword,
  onSuspend,
  onActivate,
  onDelete,
}: UsersColumnsOptions): ColumnDef<AdminUser>[] {
  return [
    {
      accessorKey: 'email',
      header: 'User',
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-foreground">
            {row.original.name || 'Unnamed User'}
          </div>
          <div className="text-xs text-muted-foreground">
            {row.original.email}
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'platformRole',
      header: 'Platform Role',
      cell: ({ row }) => (
        <Badge variant="secondary">
          {formatPlatformRoleLabel(row.original.platformRole)}
        </Badge>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const u = row.original;
        return (
          <div className="space-y-1">
            <StatusBadge status={u.status} />
            {u.status === 'suspended' && u.suspensionReason ? (
              <p
                className="max-w-44 truncate text-xs text-destructive"
                title={u.suspensionReason}
              >
                {u.suspensionReason}
              </p>
            ) : null}
          </div>
        );
      },
    },
    {
      accessorKey: 'createdAt',
      header: 'Joined',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    ...(canManage
      ? [
          {
            id: 'actions',
            header: () => <div className="text-right">Actions</div>,
            cell: ({ row }) => {
              const u = row.original;
              if (u.status === 'deleted') {
                return (
                  <div className="text-right text-xs text-muted-foreground">
                    Anonymized
                  </div>
                );
              }
              const isSelf = u.id === currentUserId;
              return (
                <div className="flex items-center justify-end gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => onEdit(u)}
                  >
                    <Pencil className="mr-1 size-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => onResetPassword(u)}
                    title="Reset Password"
                    aria-label={`Reset password for ${u.email}`}
                  >
                    <KeyRound className="size-3.5" />
                  </Button>
                  {!isSelf ? (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isPending}
                        onClick={() => {
                          if (u.status === 'active') onSuspend(u);
                          else onActivate(u);
                        }}
                        title={
                          u.status === 'active'
                            ? 'Suspend User'
                            : 'Activate User'
                        }
                        aria-label={
                          u.status === 'active'
                            ? `Suspend ${u.email}`
                            : `Activate ${u.email}`
                        }
                      >
                        {u.status === 'active' ? (
                          <UserX className="size-3.5 text-destructive" />
                        ) : (
                          <UserCheck className="size-3.5 text-primary" />
                        )}
                      </Button>
                      {canDelete ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          disabled={isPending}
                          onClick={() => onDelete(u)}
                          title="Soft-Delete User"
                          aria-label={`Delete ${u.email}`}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      ) : null}
                    </>
                  ) : null}
                </div>
              );
            },
          } satisfies ColumnDef<AdminUser>,
        ]
      : []),
  ];
}
