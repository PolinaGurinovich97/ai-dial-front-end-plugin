/*
 * The DIAL Chat BFF (chat-api) session contract: an httpOnly host-only session
 * cookie, a CSRF token in the `X-CSRF-Token` response header, and the auth
 * endpoints under `/api/v1/auth`. The app reaches the BFF on its own origin
 * (the dev server or the ingress sends `/api` to chat-api), so every request
 * is same-origin and carries the cookie.
 */

export const AuthEndpoint = {
  Me: '/api/v1/auth/me',
  Providers: '/api/v1/auth/providers',
  Login: '/api/v1/auth/login',
  Logout: '/api/v1/auth/logout',
} as const;

/** `GET /api/v1/auth/me`. */
export interface UserProfile {
  sub: string;
  providerId: string;
  claims: Record<string, unknown>;
  bucket?: string;
  isAdmin?: boolean;
  pictureUrl?: string;
}

/** An entry of `GET /api/v1/auth/providers`. */
export interface AuthProvider {
  id: string;
  label: string;
}

export class UnauthorizedError extends Error {
  readonly status = 401;

  constructor(readonly url: string) {
    super(`Unauthorized: ${url}`);
    this.name = 'UnauthorizedError';
  }
}

export class ApiError extends Error {
  constructor(
    readonly url: string,
    readonly status: number,
  ) {
    super(`Request to ${url} failed with status ${status}.`);
    this.name = 'ApiError';
  }
}

const CSRF_HEADER = 'X-CSRF-Token';
const CSRF_INVALID_CODE = 'CSRF_INVALID';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

let csrfToken: string | null = null;
let csrfRefresh: Promise<void> | null = null;
const unauthorizedListeners = new Set<() => void>();

export const getCsrfToken = (): string | null => csrfToken;

export const clearCsrfToken = (): void => {
  csrfToken = null;
};

const rememberCsrfToken = (response: Response): void => {
  const token = response.headers.get(CSRF_HEADER);
  if (token) csrfToken = token;
};

/** Subscribes to 401 responses from `apiFetch`; returns the unsubscribe function. */
export const onUnauthorized = (listener: () => void): (() => void) => {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
};

const notifyUnauthorized = (): void => {
  clearCsrfToken();
  unauthorizedListeners.forEach((listener) => listener());
};

const isSafeMethod = (init: RequestInit): boolean =>
  SAFE_METHODS.has((init.method ?? 'GET').toUpperCase());

const send = (url: string, init: RequestInit): Promise<Response> => {
  const headers = new Headers(init.headers);
  if (!isSafeMethod(init) && csrfToken) headers.set(CSRF_HEADER, csrfToken);
  return fetch(url, { ...init, headers, credentials: 'include' });
};

const isCsrfRejection = async (response: Response): Promise<boolean> => {
  if (response.status !== 403) return false;
  try {
    const body: unknown = await response.clone().json();
    if (typeof body !== 'object' || body === null) return false;
    const { code, message } = body as { code?: unknown; message?: unknown };
    return (
      code === CSRF_INVALID_CODE ||
      (typeof message === 'string' && message.includes('Invalid CSRF token'))
    );
  } catch {
    return false;
  }
};

/* One /auth/me probe for every request that met a stale token at once. */
const refreshCsrfToken = (): Promise<void> => {
  csrfRefresh ??= fetch(AuthEndpoint.Me, {
    credentials: 'include',
    cache: 'no-store',
  })
    .then((response) => {
      if (response.ok) rememberCsrfToken(response);
    })
    .finally(() => {
      csrfRefresh = null;
    });
  return csrfRefresh;
};

/**
 * `fetch` for BFF endpoints: sends the session cookie, adds the CSRF token to
 * unsafe methods, keeps the token the BFF rotates, retries once after a CSRF
 * rejection, and turns a 401 into `UnauthorizedError` after telling the
 * `onUnauthorized` listeners. Other statuses come back as the `Response`.
 * A retried request is sent again with the same `init`, so its body must be
 * re-readable (a string, `FormData`, `Blob` or `URLSearchParams`, not a stream).
 */
export const apiFetch = async (
  url: string,
  init: RequestInit = {},
): Promise<Response> => {
  const tokenSent = csrfToken;
  let response = await send(url, init);
  rememberCsrfToken(response);

  if (!isSafeMethod(init) && (await isCsrfRejection(response))) {
    /* Another request may have refreshed the token already. */
    if (csrfToken === tokenSent) await refreshCsrfToken();
    response = await send(url, init);
    rememberCsrfToken(response);
  }

  if (response.status === 401) {
    notifyUnauthorized();
    throw new UnauthorizedError(url);
  }
  return response;
};

/** `apiFetch` for a JSON endpoint: throws `ApiError` for a non-OK status. */
export const apiJson = async <T>(
  url: string,
  init: RequestInit = {},
): Promise<T> => {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  const response = await apiFetch(url, { ...init, headers });
  if (!response.ok) throw new ApiError(url, response.status);
  return (await response.json()) as T;
};

/**
 * The signed-in user, or `null` when there is no session. Session bootstrap
 * only: a 401 here is an answer, not an expired session, so it does not reach
 * the `onUnauthorized` listeners.
 */
export const getCurrentUser = async (): Promise<UserProfile | null> => {
  const response = await fetch(AuthEndpoint.Me, {
    credentials: 'include',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (response.status === 401) {
    clearCsrfToken();
    return null;
  }
  if (!response.ok) throw new ApiError(AuthEndpoint.Me, response.status);
  rememberCsrfToken(response);
  return (await response.json()) as UserProfile;
};

export const getProviders = (): Promise<AuthProvider[]> =>
  apiJson<AuthProvider[]>(AuthEndpoint.Providers);

/** Where the BFF starts the provider's sign-in; it returns the browser to `callbackUrl`. */
export const buildLoginUrl = (
  providerId: string,
  callbackUrl: string,
): string =>
  `${AuthEndpoint.Login}/${encodeURIComponent(providerId)}?callbackUrl=${encodeURIComponent(callbackUrl)}`;

/**
 * Ends the BFF session. The BFF answers with a redirect to the identity
 * provider's logout page, which is not followed: the session cookie is
 * already cleared, and the provider session stays, as in DIAL Chat.
 */
export const logout = async (): Promise<void> => {
  const headers = new Headers();
  if (csrfToken) headers.set(CSRF_HEADER, csrfToken);
  try {
    const response = await fetch(AuthEndpoint.Logout, {
      method: 'POST',
      credentials: 'include',
      redirect: 'manual',
      headers,
    });
    if (response.type !== 'opaqueredirect' && !response.ok) {
      throw new ApiError(AuthEndpoint.Logout, response.status);
    }
  } finally {
    clearCsrfToken();
  }
};
