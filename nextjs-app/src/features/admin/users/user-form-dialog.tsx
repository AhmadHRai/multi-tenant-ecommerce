'use client';

import type { FormEvent, ReactElement } from 'react';

import { formatPlatformRoleLabel } from '@/features/admin/permissions';
import {
  platformRoleSchema,
  type AdminPlatformRole,
  type AdminUser,
} from '@/features/admin/types';
import { Button } from '@/shared/ui/button';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';

export const PLATFORM_ROLES: readonly AdminPlatformRole[] = [
  'buyer',
  'platform_support',
  'platform_ops',
  'platform_admin',
];

export interface CreateUserDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly name: string;
  readonly onNameChange: (value: string) => void;
  readonly email: string;
  readonly onEmailChange: (value: string) => void;
  readonly password: string;
  readonly onPasswordChange: (value: string) => void;
  readonly platformRole: AdminPlatformRole;
  readonly onPlatformRoleChange: (value: AdminPlatformRole) => void;
  readonly isPending: boolean;
  readonly onSubmit: (e: FormEvent) => void;
}

export function CreateUserDialog({
  open,
  onOpenChange,
  name,
  onNameChange,
  email,
  onEmailChange,
  password,
  onPasswordChange,
  platformRole,
  onPlatformRoleChange,
  isPending,
  onSubmit,
}: CreateUserDialogProps): ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create User</DialogTitle>
          <DialogDescription>
            Create a new user account with a specific platform role.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="create-user-name">Full Name</Label>
            <Input
              id="create-user-name"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="create-user-email">Email</Label>
            <Input
              id="create-user-email"
              type="email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="create-user-password">Password</Label>
            <Input
              id="create-user-password"
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="create-user-role">Platform Role</Label>
            <Select
              value={platformRole}
              onValueChange={(v) => {
                const parsed = platformRoleSchema.safeParse(v);
                if (parsed.success) onPlatformRoleChange(parsed.data);
              }}
            >
              <SelectTrigger id="create-user-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PLATFORM_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {formatPlatformRoleLabel(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              Create User
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export interface EditUserDialogProps {
  readonly user: AdminUser | null;
  readonly onClose: () => void;
  readonly name: string;
  readonly onNameChange: (value: string) => void;
  readonly email: string;
  readonly onEmailChange: (value: string) => void;
  readonly platformRole: AdminPlatformRole;
  readonly onPlatformRoleChange: (value: AdminPlatformRole) => void;
  readonly currentUserId: string;
  readonly isPending: boolean;
  readonly onSubmit: (e: FormEvent) => void;
}

export function EditUserDialog({
  user,
  onClose,
  name,
  onNameChange,
  email,
  onEmailChange,
  platformRole,
  onPlatformRoleChange,
  currentUserId,
  isPending,
  onSubmit,
}: EditUserDialogProps): ReactElement {
  return (
    <Dialog
      open={user !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit User</DialogTitle>
          <DialogDescription>
            Update user profile details or reassign their platform role.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="edit-user-name">Full Name</Label>
            <Input
              id="edit-user-name"
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-user-email">Email</Label>
            <Input
              id="edit-user-email"
              type="email"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="edit-user-role">Platform Role</Label>
            <Select
              value={platformRole}
              disabled={user?.id === currentUserId}
              onValueChange={(v) => {
                const parsed = platformRoleSchema.safeParse(v);
                if (parsed.success) onPlatformRoleChange(parsed.data);
              }}
            >
              <SelectTrigger id="edit-user-role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PLATFORM_ROLES.map((r) => (
                  <SelectItem key={r} value={r}>
                    {formatPlatformRoleLabel(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
