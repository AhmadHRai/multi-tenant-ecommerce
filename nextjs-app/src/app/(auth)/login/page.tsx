import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AuthSplitShell } from '@/features/auth/components/auth-split-shell';
import { LoginForm } from '@/features/auth/components/login-form';
import { sanitizeRedirect } from '@/shared/auth/redirect';
import { getSession } from '@/shared/auth/session';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your MTEcom marketplace and merchant account.',
};

interface LoginPageProps {
  searchParams: Promise<{ redirect?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { redirect: rawRedirect } = await searchParams;
  const redirectTo = sanitizeRedirect(rawRedirect);

  const session = await getSession();
  if (session) {
    redirect(redirectTo);
  }

  return (
    <AuthSplitShell
      heading="Welcome back"
      subheading="Sign in to access your orders, unified cart, and merchant dashboard."
      footer={
        <>
          New to MTEcom?{' '}
          <Link
            href={
              redirectTo !== '/account'
                ? `/register?redirect=${encodeURIComponent(redirectTo)}`
                : '/register'
            }
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm redirectTo={redirectTo} />
    </AuthSplitShell>
  );
}
