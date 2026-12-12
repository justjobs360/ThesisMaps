'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { safeCallback } from '@/lib/authErrors';
import { AuthForm, type AuthMode } from './AuthForm';

/**
 * Body of /login and /signup. Anyone already signed in is sent on to where they
 * were going, so a stale bookmark never shows a sign-in form to a signed-in user.
 */
function AuthPageContent({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const callbackUrl = safeCallback(useSearchParams().get('callbackUrl'));
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && user) router.replace(callbackUrl);
  }, [loading, user, router, callbackUrl]);

  if (loading || user) return <Waiting />;

  return (
    <div className="flex justify-center px-4 py-8">
      <div className="w-full max-w-[440px] bg-white border-2 border-black shadow-impact p-7 sm:p-9">
        <AuthForm initialMode={mode} onSuccess={() => router.replace(callbackUrl)} />
      </div>
    </div>
  );
}

function Waiting() {
  return (
    <div className="min-h-[400px] flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-black border-t-accent animate-spin" />
    </div>
  );
}

export function AuthPage({ mode }: { mode: AuthMode }) {
  return (
    <Suspense fallback={<Waiting />}>
      <AuthPageContent mode={mode} />
    </Suspense>
  );
}
