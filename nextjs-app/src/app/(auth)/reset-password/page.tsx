import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AuthSplitShell } from '@/features/auth/components/auth-split-shell';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';
import { getSession } from '@/shared/auth/session';

export const metadata: Metadata = {
  title: 'Reset password',
  description: 'Choose a new password for your MTEcom account.',
};

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const session = await getSession();
  if (session) {
    redirect('/account');
  }

  const { token } = await searchParams;

  return (
    <AuthSplitShell
      heading="Choose a new password"
      subheading="Enter a strong new password to regain access to your account."
      footer={
        <>
          Need a new link?{' '}
          <Link
            href="/forgot-password"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Request password reset
          </Link>
        </>
      }
    >
      <ResetPasswordForm initialToken={token?.trim() ?? ''} />
    </AuthSplitShell>
  );
}
