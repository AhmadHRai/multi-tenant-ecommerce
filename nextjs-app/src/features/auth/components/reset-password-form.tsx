'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';

import { resetPasswordAction } from '@/features/auth/actions';
import {
  resetPasswordSchema,
  type ResetPasswordInput,
} from '@/features/auth/schemas';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';

interface ResetPasswordFormProps {
  readonly initialToken?: string;
}

const RESET_FIELDS = new Set<keyof ResetPasswordInput>([
  'token',
  'newPassword',
  'confirmPassword',
]);

export function ResetPasswordForm({ initialToken = '' }: ResetPasswordFormProps) {
  const [isPending, startTransition] = useTransition();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token: initialToken,
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = (values: ResetPasswordInput): void => {
    setServerError(null);
    setSuccessMessage(null);
    startTransition(async () => {
      const result = await resetPasswordAction(values);
      if (!result.ok) {
        if (result.fieldErrors) {
          for (const [field, messages] of Object.entries(result.fieldErrors)) {
            if (
              RESET_FIELDS.has(field as keyof ResetPasswordInput) &&
              messages &&
              messages[0]
            ) {
              setError(field as keyof ResetPasswordInput, {
                message: messages[0],
              });
            }
          }
        }
        setServerError(result.error);
        return;
      }
      setSuccessMessage(result.data.message);
    });
  };

  if (successMessage) {
    return (
      <div className="space-y-4">
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3.5 text-sm text-foreground"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>{successMessage}</span>
        </div>
        <Button asChild size="lg" className="w-full">
          <Link href="/login">Continue to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      ) : null}

      {!initialToken ? (
        <div className="space-y-2">
          <Label htmlFor="reset-token">Reset token</Label>
          <Input
            id="reset-token"
            type="text"
            placeholder="Paste your reset token"
            aria-invalid={Boolean(errors.token)}
            disabled={isPending}
            {...register('token')}
          />
          {errors.token ? (
            <p className="text-xs text-destructive">{errors.token.message}</p>
          ) : null}
        </div>
      ) : (
        <input type="hidden" {...register('token')} />
      )}

      <div className="space-y-2">
        <Label htmlFor="reset-password">New password</Label>
        <div className="relative">
          <Input
            id="reset-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="At least 8 characters"
            aria-invalid={Boolean(errors.newPassword)}
            disabled={isPending}
            className="pr-10"
            {...register('newPassword')}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
        {errors.newPassword ? (
          <p className="text-xs text-destructive">
            {errors.newPassword.message}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="reset-confirm-password">Confirm new password</Label>
        <Input
          id="reset-confirm-password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          aria-invalid={Boolean(errors.confirmPassword)}
          disabled={isPending}
          {...register('confirmPassword')}
        />
        {errors.confirmPassword ? (
          <p className="text-xs text-destructive">
            {errors.confirmPassword.message}
          </p>
        ) : null}
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Resetting password...
          </>
        ) : (
          'Reset password'
        )}
      </Button>
    </form>
  );
}
