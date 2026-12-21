import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AuthSplitShell } from '@/features/auth/components/auth-split-shell';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';
import { getSession } from '@/shared/auth/session';

export const metadata: Metadata = {
  title: 'Forgot password',
  description: 'Request a password reset link for your MTEcom account.',
};

export default async function ForgotPasswordPage() {
  const session = await getSession();
  if (session) {
    redirect('/account');
  }

  return (
    <AuthSplitShell
      heading="Reset your password"
      subheading="Enter your email address and we will send you a single-use link to reset your password."
      footer={
        <>
          Remember your password?{' '}
          <Link
            href="/login"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </>
      }
    >
      <ForgotPasswordForm />
    </AuthSplitShell>
  );
}
