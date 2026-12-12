'use client';

import React, { useEffect, useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { authErrorMessage } from '@/lib/authErrors';

/**
 * The one sign-in / create-account form, used by the homepage modal and by the
 * /login and /signup pages. Google comes first because it's one click; email is
 * the fallback. The three modes switch in place, so nobody loses what they typed.
 */

export type AuthMode = 'signin' | 'signup' | 'reset';

const COPY: Record<AuthMode, { title: string; sub: string; submit: string }> = {
  signin: { title: 'Welcome back.', sub: 'Sign in to pick up where you left off.', submit: 'Sign in' },
  signup: { title: 'Start your map.', sub: 'Free for students. No card needed.', submit: 'Create account' },
  reset: { title: 'Reset your password.', sub: 'We’ll email you a link to choose a new one.', submit: 'Send reset link' },
};

type Busy = null | 'google' | 'email';

export function AuthForm({
  initialMode = 'signin',
  onSuccess,
  titleId,
}: {
  initialMode?: AuthMode;
  /** Called once the person is signed in (not for a sent reset email). */
  onSuccess: () => void;
  /** Lets a surrounding dialog point aria-labelledby at the heading. */
  titleId?: string;
}) {
  const { signIn, signUp, signInWithGoogle, resetPassword, redirectError } = useAuth();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const uid = useId();
  const emailId = `${uid}-email`;
  const passwordId = `${uid}-password`;

  useEffect(() => {
    if (redirectError) setError(authErrorMessage(redirectError));
  }, [redirectError]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError('');
    setNotice('');
  }

  async function handleGoogle() {
    setBusy('google');
    setError('');
    setNotice('');
    try {
      const result = await signInWithGoogle();
      if (result === 'signed-in') onSuccess();
      // 'redirecting': the page is about to leave. 'cancelled': nothing to say.
      if (result !== 'redirecting') setBusy(null);
    } catch (err) {
      console.error('Google sign-in failed:', err);
      setError(authErrorMessage(err));
      setBusy(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim()) return setError('Enter your email address.');
    if (mode !== 'reset' && !password) return setError('Enter your password.');
    if (mode === 'signup' && password.length < 8) return setError('Use a password of at least 8 characters.');

    setBusy('email');
    try {
      if (mode === 'reset') {
        await resetPassword(email);
        setNotice(`If an account uses ${email.trim()}, a reset link is on its way. Check your inbox.`);
        setBusy(null);
        return;
      }
      if (mode === 'signin') await signIn(email, password);
      else await signUp(email, password);
      onSuccess();
    } catch (err) {
      // A reset for an unknown email must not reveal whether the account exists.
      if (mode === 'reset' && (err as { code?: string })?.code === 'auth/user-not-found') {
        setNotice(`If an account uses ${email.trim()}, a reset link is on its way. Check your inbox.`);
      } else {
        setError(authErrorMessage(err));
      }
      setBusy(null);
    }
  }

  const copy = COPY[mode];
  const disabled = busy !== null;

  return (
    <div>
      <h2 id={titleId} className="font-serif text-[34px] leading-[1.05] tracking-tight text-black">
        {copy.title}
      </h2>
      <p className="mt-2 text-sm font-sans text-black/60">{copy.sub}</p>

      {mode !== 'reset' ? (
        <>
          <button
            type="button"
            onClick={handleGoogle}
            disabled={disabled}
            className="mt-7 w-full h-12 flex items-center justify-center gap-3 bg-white border-2 border-black text-black text-[12px] font-sans font-black uppercase tracking-widest shadow-impact transition-[transform,box-shadow,background-color] duration-base ease-tm hover:-translate-y-0.5 hover:bg-black/[0.03] disabled:opacity-60 disabled:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            {busy === 'google' ? <Spinner /> : <GoogleMark />}
            {busy === 'google' ? 'Waiting for Google…' : 'Continue with Google'}
          </button>

          <div className="my-6 flex items-center gap-3" aria-hidden>
            <span className="h-[2px] flex-1 bg-black" />
            <span className="text-[10px] font-sans font-black uppercase tracking-[0.2em] text-black/50">or use email</span>
            <span className="h-[2px] flex-1 bg-black" />
          </div>
        </>
      ) : (
        <div className="h-7" />
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="flex flex-col gap-2">
          <label htmlFor={emailId} className="text-[10px] font-sans font-black uppercase tracking-widest text-black">
            Email
          </label>
          <input
            id={emailId}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={disabled}
            className="h-11 w-full border-2 border-black bg-white px-4 text-sm font-sans font-bold text-black placeholder:text-black/30 focus:outline-none focus:border-accent disabled:opacity-60"
            placeholder="you@university.ac.uk"
          />
        </div>

        {mode !== 'reset' ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <label htmlFor={passwordId} className="text-[10px] font-sans font-black uppercase tracking-widest text-black">
                Password
              </label>
              {mode === 'signin' ? (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="text-[10px] font-sans font-black uppercase tracking-widest text-black/45 hover:text-accent"
                >
                  Forgot it?
                </button>
              ) : (
                <span className="text-[10px] font-sans font-bold text-black/40">8+ characters</span>
              )}
            </div>
            <div className="relative">
              <input
                id={passwordId}
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={disabled}
                className="h-11 w-full border-2 border-black bg-white pl-4 pr-11 text-sm font-sans font-bold text-black focus:outline-none focus:border-accent disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-black/50 hover:text-black"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="border-l-4 border-danger bg-danger/5 px-3 py-2 text-[13px] font-sans text-black">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="border-l-4 border-accent bg-accent/5 px-3 py-2 text-[13px] font-sans text-black">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={disabled}
          className="w-full h-12 flex items-center justify-center gap-2 bg-black text-white text-[12px] font-sans font-black uppercase tracking-widest transition-colors duration-base ease-tm hover:bg-accent disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          {busy === 'email' ? <Spinner /> : null}
          {copy.submit}
        </button>
      </form>

      <p className="mt-6 text-[13px] font-sans text-black/60">
        {mode === 'signin' ? (
          <>
            New to ThesisMaps?{' '}
            <SwitchLink onClick={() => switchMode('signup')}>Create an account</SwitchLink>
          </>
        ) : mode === 'signup' ? (
          <>
            Already have an account? <SwitchLink onClick={() => switchMode('signin')}>Sign in</SwitchLink>
          </>
        ) : (
          <>
            Remembered it? <SwitchLink onClick={() => switchMode('signin')}>Back to sign in</SwitchLink>
          </>
        )}
      </p>

      {mode === 'signup' ? (
        <p className="mt-3 text-[11px] font-sans text-black/40 leading-relaxed">
          By creating an account you agree to the ThesisMaps Terms of Service and Privacy Policy.
        </p>
      ) : null}
    </div>
  );
}

function SwitchLink({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="font-bold text-black underline underline-offset-4 decoration-2 decoration-accent hover:text-accent">
      {children}
    </button>
  );
}

function Spinner() {
  return <span aria-hidden className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />;
}

/** Google's own four-colour mark, as their brand guidelines require for sign-in buttons. */
function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden focusable="false">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}
