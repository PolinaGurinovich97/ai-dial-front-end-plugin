/*
 * Browser-side memory of the sign-in flow, in sessionStorage (per tab):
 * - an automatic redirect to the only provider, so a sign-in that comes back
 *   without a session shows the provider list instead of redirecting again;
 * - an explicit sign-out, so the provider session that outlives it does not
 *   sign the user straight back in.
 * Both are cleared once a session is established.
 */

export const REDIRECT_ATTEMPT_STORAGE_KEY = 'dial.auth.redirectAttempt';
export const SIGNED_OUT_STORAGE_KEY = 'dial.auth.signedOut';

const REDIRECT_ATTEMPT_TTL_MS = 60_000;

interface RedirectAttempt {
  callbackUrl: string;
  createdAt: number;
}

const readStorage = (key: string): string | null => {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeStorage = (key: string, value: string): void => {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    /* Storage can be unavailable (privacy mode); the flow still works without it. */
  }
};

const removeStorage = (key: string): void => {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    /* See writeStorage. */
  }
};

export const rememberRedirectAttempt = (callbackUrl: string): void => {
  const attempt: RedirectAttempt = { callbackUrl, createdAt: Date.now() };
  writeStorage(REDIRECT_ATTEMPT_STORAGE_KEY, JSON.stringify(attempt));
};

/** Whether an automatic redirect for this URL started less than a minute ago. */
export const hasRecentRedirectAttempt = (callbackUrl: string): boolean => {
  const raw = readStorage(REDIRECT_ATTEMPT_STORAGE_KEY);
  if (!raw) return false;
  try {
    const attempt = JSON.parse(raw) as Partial<RedirectAttempt>;
    return (
      attempt.callbackUrl === callbackUrl &&
      typeof attempt.createdAt === 'number' &&
      Date.now() - attempt.createdAt < REDIRECT_ATTEMPT_TTL_MS
    );
  } catch {
    return false;
  }
};

export const rememberSignedOut = (): void => {
  writeStorage(SIGNED_OUT_STORAGE_KEY, String(Date.now()));
};

export const hasSignedOut = (): boolean =>
  readStorage(SIGNED_OUT_STORAGE_KEY) !== null;

export const clearSignInState = (): void => {
  removeStorage(REDIRECT_ATTEMPT_STORAGE_KEY);
  removeStorage(SIGNED_OUT_STORAGE_KEY);
};

/* A seam for tests: jsdom does not implement navigation. */
export const navigateToUrl = (url: string): void => {
  window.location.assign(url);
};
