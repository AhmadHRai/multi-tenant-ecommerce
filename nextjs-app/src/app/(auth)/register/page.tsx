import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AuthSplitShell } from '@/features/auth/components/auth-split-shell';
import { RegisterForm } from '@/features/auth/components/register-form';
import { sanitizeRedirect } from '@/shared/auth/redirect';
import { getSession } from '@/shared/auth/session';

export const metadata: Metadata = {
  title: 'Create account',
  description: 'Create your unified MTEcom buyer and merchant account.',
};

interface RegisterPageProps {
  searchParams: Promise<{ redirect?: string }>;
}

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const { redirect: rawRedirect } = await searchParams;
  const redirectTo = sanitizeRedirect(rawRedirect);

  const session = await getSession();
  if (session) {
    redirect(redirectTo);
  }

  return (
    <AuthSplitShell
      heading="Create your account"
      subheading="Start shopping across independent storefronts or launch your own store."
      footer={
        <>
          Already have an account?{' '}
          <Link
            href={
              redirectTo !== '/account'
                ? `/login?redirect=${encodeURIComponent(redirectTo)}`
                : '/login'
            }
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm redirectTo={redirectTo} />
    </AuthSplitShell>
  );
}
