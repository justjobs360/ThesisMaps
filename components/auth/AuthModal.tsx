'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { safeCallback } from '@/lib/authErrors';
import { AuthForm, type AuthMode } from './AuthForm';

/**
 * Sign-in as a dialog over the marketing pages, so "Start for free" doesn't throw
 * the visitor onto another page before they've even chosen Google or email.
 * /login and /signup still exist (shared links, the app's sign-in redirect, no-JS)
 * and render the same AuthForm.
 */

type AuthModalValue = {
  /** Opens the dialog, or goes straight to the app if already signed in. */
  openAuth: (mode?: AuthMode, callbackUrl?: string) => void;
};

const AuthModalContext = createContext<AuthModalValue | null>(null);

export function useAuthModal(): AuthModalValue {
  const ctx = useContext(AuthModalContext);
  if (!ctx) throw new Error('useAuthModal must be used within AuthModalProvider');
  return ctx;
}

export function AuthModalProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<{ mode: AuthMode; callbackUrl: string } | null>(null);

  const openAuth = useCallback(
    (mode: AuthMode = 'signup', callbackUrl?: string) => {
      const to = safeCallback(callbackUrl);
      if (user) router.push(to);
      else setState({ mode, callbackUrl: to });
    },
    [user, router]
  );

  return (
    <AuthModalContext.Provider value={{ openAuth }}>
      {children}
      <Dialog.Root open={state !== null} onOpenChange={(v) => !v && setState(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="tm-fade-in fixed inset-0 z-[80] bg-black/50" />
          {/* Centred by a flex wrapper, not translate: tm-fade-up animates transform. */}
          <div className="fixed inset-0 z-[81] flex items-center justify-center p-4 pointer-events-none">
          <Dialog.Content
            aria-describedby={undefined}
            className="tm-fade-up pointer-events-auto relative w-full max-w-[440px] max-h-[calc(100svh-32px)] overflow-y-auto bg-white border-2 border-black shadow-impact p-7 sm:p-9 focus:outline-none"
          >
            {/* The form switches between sign in, create and reset inside the dialog, so the
                accessible name stays generic; the visible heading names the current mode. */}
            <Dialog.Title className="sr-only">Sign in or create an account</Dialog.Title>
            <Dialog.Close
              aria-label="Close"
              className="absolute top-3 right-3 w-9 h-9 flex items-center justify-center text-black hover:bg-black hover:text-white transition-colors"
            >
              <X size={18} strokeWidth={2.5} />
            </Dialog.Close>
            <p className="font-serif text-[18px] text-black tracking-tight mb-5">
              ThesisMaps<span className="text-accent">.</span>
            </p>
            {state ? (
              <AuthForm
                key={state.mode}
                initialMode={state.mode}
                onSuccess={() => {
                  const to = state.callbackUrl;
                  setState(null);
                  router.push(to);
                }}
              />
            ) : null}
          </Dialog.Content>
          </div>
        </Dialog.Portal>
      </Dialog.Root>
    </AuthModalContext.Provider>
  );
}

/**
 * A link to /signup or /login that opens the dialog instead on a plain click.
 * Cmd/Ctrl/middle-click still open the page in a new tab. Signed-in visitors get
 * a link to their workspace (`signedInLabel`), or nothing when that is null.
 */
export function AuthLink({
  mode = 'signup',
  className,
  children,
  signedInLabel,
}: {
  mode?: Exclude<AuthMode, 'reset'>;
  className?: string;
  children: React.ReactNode;
  signedInLabel?: React.ReactNode | null;
}) {
  const { user, loading } = useAuth();
  const { openAuth } = useAuthModal();
  // On /login and /signup the form is already the page: just navigate between them.
  const pathname = usePathname();
  const onAuthPage = pathname === '/login' || pathname === '/signup';

  if (!loading && user && signedInLabel !== undefined) {
    if (signedInLabel === null) return null;
    return (
      <Link href="/dashboard" className={className}>
        {signedInLabel}
      </Link>
    );
  }

  return (
    <Link
      href={mode === 'signup' ? '/signup' : '/login'}
      className={className}
      onClick={(e) => {
        if (onAuthPage || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        openAuth(mode);
      }}
    >
      {children}
    </Link>
  );
}
