'use client';

import type { FormEvent, ReactElement } from 'react';

import type { AdminUser } from '@/features/admin/types';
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

export interface ResetPasswordDialogProps {
  readonly user: AdminUser | null;
  readonly password: string;
  readonly onPasswordChange: (value: string) => void;
  readonly onClose: () => void;
  readonly isPending: boolean;
  readonly onSubmit: (e: FormEvent) => void;
}

export function ResetPasswordDialog({
  user,
  password,
  onPasswordChange,
  onClose,
  isPending,
  onSubmit,
}: ResetPasswordDialogProps): ReactElement {
  return (
    <Dialog
      open={user !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset Password</DialogTitle>
          <DialogDescription>
            Set a new password for {user?.email}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reset-password-input">New Password</Label>
            <Input
              id="reset-password-input"
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              required
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              Update Password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
