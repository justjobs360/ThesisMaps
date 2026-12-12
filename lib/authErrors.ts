/**
 * Plain-language messages for Firebase Auth error codes, shared by every sign-in
 * surface (the modal, /login, /signup) so the same failure always reads the same.
 * Unknown codes fall back to a generic line that still names the code, which is
 * what support needs to debug it.
 */

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'That email and password don’t match an account. Check them, or reset your password.',
  'auth/wrong-password': 'That email and password don’t match an account. Check them, or reset your password.',
  'auth/user-not-found': 'No account uses that email. Create one instead.',
  'auth/invalid-email': 'That doesn’t look like an email address.',
  'auth/missing-password': 'Enter your password.',
  'auth/email-already-in-use': 'An account already uses that email. Sign in instead.',
  'auth/weak-password': 'Use a password of at least 8 characters.',
  'auth/too-many-requests': 'Too many attempts. Wait a minute, or reset your password.',
  'auth/user-disabled': 'This account has been disabled. Contact support to restore it.',
  'auth/network-request-failed': 'Couldn’t reach the sign-in service. Check your connection and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site, or try again.',
  'auth/account-exists-with-different-credential':
    'This email already has an account with a different sign-in method. Sign in with your email and password.',
  'auth/unauthorized-domain': 'Google sign-in isn’t enabled for this web address yet.',
  'auth/operation-not-allowed': 'This sign-in method isn’t enabled yet.',
  'auth/internal-error': 'Google sign-in didn’t finish. Try again.',
};

export function authErrorCode(err: unknown): string {
  return (err as { code?: string } | null)?.code ?? 'unknown';
}

export function authErrorMessage(err: unknown): string {
  const code = authErrorCode(err);
  return MESSAGES[code] ?? `Sign-in didn’t work (${code}). Try again.`;
}

/** Codes that mean the person backed out, which is not an error worth showing. */
export function isAuthCancel(err: unknown): boolean {
  const code = authErrorCode(err);
  return code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || code === 'auth/user-cancelled';
}

/**
 * Only same-origin paths are allowed as a post-sign-in destination, so a crafted
 * `?callbackUrl=https://evil.example` link can't bounce someone off-site.
 */
export function safeCallback(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback;
  return raw;
}
