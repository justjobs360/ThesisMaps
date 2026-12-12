'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { authErrorCode, isAuthCancel } from '@/lib/authErrors';

/** What a Google attempt ended in. Only real failures throw. */
export type GoogleResult = 'signed-in' | 'cancelled' | 'redirecting';

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<GoogleResult>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
  /** A failure from a redirect sign-in that returned to this page, if any. */
  redirectError: unknown;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const googleProvider = new GoogleAuthProvider();
// Always show the account chooser, so someone signed in to several Google
// accounts picks one instead of being silently signed in with the last used.
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [redirectError, setRedirectError] = useState<unknown>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    // Finishes a redirect sign-in (the popup-blocked fallback below). The session
    // itself arrives through onAuthStateChanged; this only surfaces a failure.
    getRedirectResult(auth).catch((err) => {
      if (!isAuthCancel(err)) setRedirectError(err);
    });
    return unsubscribe;
  }, []);

  async function signIn(email: string, password: string) {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }

  async function signUp(email: string, password: string) {
    await createUserWithEmailAndPassword(auth, email.trim(), password);
  }

  async function signInWithGoogle(): Promise<GoogleResult> {
    try {
      await signInWithPopup(auth, googleProvider);
      return 'signed-in';
    } catch (err) {
      // Closing the Google window is a choice, not an error: stay put.
      if (isAuthCancel(err)) return 'cancelled';
      // Only a blocked popup falls back to a full-page redirect; the session is
      // picked up by onAuthStateChanged when the browser comes back.
      if (authErrorCode(err) === 'auth/popup-blocked') {
        await signInWithRedirect(auth, googleProvider);
        return 'redirecting';
      }
      throw err;
    }
  }

  async function resetPassword(email: string) {
    await sendPasswordResetEmail(auth, email.trim());
  }

  async function signOut() {
    await firebaseSignOut(auth);
  }

  async function getIdToken(): Promise<string | null> {
    if (!user) return null;
    return user.getIdToken();
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, signIn, signUp, signInWithGoogle, resetPassword, signOut, getIdToken, redirectError }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
